import express, { Request, Response } from 'express';
import Hospital from '../../models/Hospital';
import DataExchange from '../../models/DataExchange';
import { authenticate } from '../../middleware/auth';
import { auditLog } from '../../middleware/auditLog';
import axios from 'axios';

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);
// Authorization is handled in parent admin.ts router

// GET /api/admin/hospitals - Get all hospitals
router.get(
  '/',
  auditLog({ action: 'VIEW', resource: 'Hospital' }),
  async (req: Request, res: Response) => {
    try {
      const { status, connectionStatus, search, page = 1, limit = 20 } = req.query;

      const query: any = {};
      
      if (status) {
        query.status = status;
      }
      
      if (connectionStatus) {
        query.connectionStatus = connectionStatus;
      }
      
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { hospitalId: { $regex: search, $options: 'i' } },
          { 'location.city': { $regex: search, $options: 'i' } }
        ];
      }

      const skip = (Number(page) - 1) * Number(limit);
      
      const [hospitals, total] = await Promise.all([
        Hospital.find(query)
          .select('-credentials.clientSecret -credentials.apiKey')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(Number(limit)),
        Hospital.countDocuments(query)
      ]);

      res.json({
        success: true,
        data: hospitals,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error: any) {
      console.error('Error fetching hospitals:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch hospitals',
        error: error.message
      });
    }
  }
);

// POST /api/admin/hospitals/add - Add new hospital
router.post(
  '/add',
  auditLog({ action: 'CREATE', resource: 'Hospital' }),
  async (req: Request, res: Response) => {
    try {
      const {
        name,
        location,
        contactInfo,
        fhirEndpoint,
        hl7Endpoint,
        credentials,
        capabilities,
        dataSharing
      } = req.body;

      // Generate unique hospital ID
      const hospitalCount = await Hospital.countDocuments();
      const hospitalId = `HOSP-${String(hospitalCount + 1).padStart(6, '0')}`;

      const hospital = new Hospital({
        hospitalId,
        name,
        location,
        contactInfo,
        fhirEndpoint,
        hl7Endpoint,
        credentials,
        capabilities: capabilities || [],
        dataSharing: {
          enabled: dataSharing?.enabled || false,
          permissions: dataSharing?.permissions || []
        },
        status: 'pending',
        connectionStatus: 'disconnected'
      });

      await hospital.save();

      // Remove sensitive credentials from response
      const hospitalData = hospital.toObject();
      if (hospitalData.credentials) {
        delete hospitalData.credentials.apiKey;
        delete hospitalData.credentials.clientSecret;
      }

      res.status(201).json({
        success: true,
        message: 'Hospital added successfully',
        data: hospitalData
      });
    } catch (error: any) {
      console.error('Error adding hospital:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to add hospital',
        error: error.message
      });
    }
  }
);

// POST /api/admin/hospitals/test-connection/:id - Test hospital connection
router.post(
  '/test-connection/:id',
  auditLog({ action: 'CALL_FUNCTION', resource: 'Hospital' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      
      const hospital = await Hospital.findOne({ hospitalId: id });
      
      if (!hospital) {
        return res.status(404).json({
          success: false,
          message: 'Hospital not found'
        });
      }

      let connectionResult = {
        success: false,
        message: '',
        responseTime: 0,
        capabilities: [] as string[]
      };

      const startTime = Date.now();

      try {
        // Test FHIR endpoint if available
        if (hospital.fhirEndpoint) {
          const headers: any = {
            'Accept': 'application/fhir+json'
          };

          // Add authentication if credentials exist
          if (hospital.credentials?.apiKey) {
            headers['Authorization'] = `Bearer ${hospital.credentials.apiKey}`;
          }

          const response = await axios.get(
            `${hospital.fhirEndpoint}/metadata`,
            {
              headers,
              timeout: 10000,
              validateStatus: (status) => status < 500
            }
          );

          const responseTime = Date.now() - startTime;

          if (response.status === 200) {
            // Parse FHIR CapabilityStatement
            const capability = response.data;
            const supportedResources = capability.rest?.[0]?.resource?.map((r: any) => r.type) || [];

            connectionResult = {
              success: true,
              message: 'FHIR endpoint is accessible and responding',
              responseTime,
              capabilities: supportedResources
            };

            hospital.connectionStatus = 'connected';
            hospital.capabilities = supportedResources;
          } else {
            connectionResult = {
              success: false,
              message: `FHIR endpoint returned status ${response.status}`,
              responseTime,
              capabilities: []
            };
            hospital.connectionStatus = 'error';
          }
        } else if (hospital.hl7Endpoint) {
          // Basic HL7 endpoint connectivity test
          const response = await axios.get(hospital.hl7Endpoint, {
            timeout: 10000,
            validateStatus: () => true
          });

          const responseTime = Date.now() - startTime;

          connectionResult = {
            success: response.status < 500,
            message: response.status < 500 
              ? 'HL7 endpoint is accessible'
              : `HL7 endpoint returned status ${response.status}`,
            responseTime,
            capabilities: ['HL7']
          };

          hospital.connectionStatus = response.status < 500 ? 'connected' : 'error';
        } else {
          connectionResult = {
            success: false,
            message: 'No endpoint configured',
            responseTime: 0,
            capabilities: []
          };
          hospital.connectionStatus = 'error';
        }
      } catch (error: any) {
        const responseTime = Date.now() - startTime;
        connectionResult = {
          success: false,
          message: error.message || 'Connection failed',
          responseTime,
          capabilities: []
        };
        hospital.connectionStatus = 'error';
      }

      hospital.lastConnectionTest = new Date();
      await hospital.save();

      // Log the connection test in data exchange
      const exchangeId = `EX-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      await DataExchange.create({
        exchangeId,
        hospitalId: hospital.hospitalId,
        type: hospital.fhirEndpoint ? 'FHIR' : 'HL7',
        direction: 'outbound',
        resourceType: 'Other',
        payload: { test: 'connection', endpoint: hospital.fhirEndpoint || hospital.hl7Endpoint },
        status: connectionResult.success ? 'success' : 'failed',
        errorMessage: connectionResult.success ? undefined : connectionResult.message,
        metadata: {
          sourceSystem: 'Organ Donation Platform',
          targetSystem: hospital.name,
          messageId: exchangeId
        },
        size: 0,
        duration: connectionResult.responseTime,
        initiatedBy: {
          userId: (req as any).user?.userId || 'system'
        },
        completedAt: new Date()
      });

      res.json({
        success: true,
        data: connectionResult
      });
    } catch (error: any) {
      console.error('Error testing hospital connection:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to test connection',
        error: error.message
      });
    }
  }
);

// GET /api/admin/hospitals/exchange-log/:id - Get exchange log for hospital
router.get(
  '/exchange-log/:id',
  auditLog({ action: 'VIEW', resource: 'DataExchange' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { page = 1, limit = 50, status, type, startDate, endDate } = req.query;

      const query: any = { hospitalId: id };

      if (status) {
        query.status = status;
      }

      if (type) {
        query.type = type;
      }

      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) {
          query.createdAt.$gte = new Date(startDate as string);
        }
        if (endDate) {
          query.createdAt.$lte = new Date(endDate as string);
        }
      }

      const skip = (Number(page) - 1) * Number(limit);

      const [exchanges, total, statistics] = await Promise.all([
        DataExchange.find(query)
          .select('-payload') // Exclude large payload from list
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(Number(limit)),
        DataExchange.countDocuments(query),
        DataExchange.aggregate([
          { $match: { hospitalId: id } },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
              avgDuration: { $avg: '$duration' },
              totalSize: { $sum: '$size' }
            }
          }
        ])
      ]);

      res.json({
        success: true,
        data: exchanges,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        },
        statistics: statistics.reduce((acc: any, stat: any) => {
          acc[stat._id] = {
            count: stat.count,
            avgDuration: Math.round(stat.avgDuration),
            totalSize: stat.totalSize
          };
          return acc;
        }, {})
      });
    } catch (error: any) {
      console.error('Error fetching exchange log:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch exchange log',
        error: error.message
      });
    }
  }
);

// PUT /api/admin/hospitals/edit/:id - Edit hospital
router.put(
  '/edit/:id',
  auditLog({ action: 'UPDATE', resource: 'Hospital' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const updateData = req.body;

      // Don't allow updating hospitalId
      delete updateData.hospitalId;
      delete updateData.statistics;

      const hospital = await Hospital.findOneAndUpdate(
        { hospitalId: id },
        { $set: updateData },
        { new: true, runValidators: true }
      ).select('-credentials.clientSecret -credentials.apiKey');

      if (!hospital) {
        return res.status(404).json({
          success: false,
          message: 'Hospital not found'
        });
      }

      res.json({
        success: true,
        message: 'Hospital updated successfully',
        data: hospital
      });
    } catch (error: any) {
      console.error('Error updating hospital:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update hospital',
        error: error.message
      });
    }
  }
);

// DELETE /api/admin/hospitals/remove/:id - Archive/remove hospital
router.delete(
  '/remove/:id',
  auditLog({ action: 'DELETE', resource: 'Hospital' }),
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Soft delete: Set status to inactive instead of deleting
      const hospital = await Hospital.findOneAndUpdate(
        { hospitalId: id },
        { 
          $set: { 
            status: 'inactive',
            connectionStatus: 'disconnected',
            'dataSharing.enabled': false
          } 
        },
        { new: true }
      ).select('-credentials.clientSecret -credentials.apiKey');

      if (!hospital) {
        return res.status(404).json({
          success: false,
          message: 'Hospital not found'
        });
      }

      res.json({
        success: true,
        message: 'Hospital archived successfully',
        data: hospital
      });
    } catch (error: any) {
      console.error('Error archiving hospital:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to archive hospital',
        error: error.message
      });
    }
  }
);

// GET /api/admin/hospitals/stats - Get hospital statistics
router.get(
  '/stats',
  auditLog({ action: 'VIEW', resource: 'Hospital' }),
  async (req: Request, res: Response) => {
    try {
      const [statusStats, connectionStats, totalExchanges] = await Promise.all([
        Hospital.aggregate([
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 }
            }
          }
        ]),
        Hospital.aggregate([
          {
            $group: {
              _id: '$connectionStatus',
              count: { $sum: 1 }
            }
          }
        ]),
        DataExchange.countDocuments()
      ]);

      const totalHospitals = await Hospital.countDocuments();

      res.json({
        success: true,
        data: {
          totalHospitals,
          statusBreakdown: statusStats.reduce((acc: any, stat: any) => {
            acc[stat._id] = stat.count;
            return acc;
          }, {}),
          connectionBreakdown: connectionStats.reduce((acc: any, stat: any) => {
            acc[stat._id] = stat.count;
            return acc;
          }, {}),
          totalExchanges
        }
      });
    } catch (error: any) {
      console.error('Error fetching hospital stats:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch statistics',
        error: error.message
      });
    }
  }
);

export { router as hospitalsRouter };
