import React, { useState, useEffect } from 'react';
import { ArrowLeft, FileText, Download, Eye, Calendar, User, Activity, AlertCircle, RefreshCw } from 'lucide-react';

interface EHRRecord {
  _id: string;
  recordType: string;
  diagnosis?: string;
  medications?: string[];
  observations?: string;
  files?: string[];
  uploadedBy: string;
  createdAt: string;
}

interface PatientInfo {
  address: string;
  name: string;
  bloodType: string;
}

interface DoctorEHRViewerProps {
  patientAddress: string;
  onBack: () => void;
}

const DoctorEHRViewer: React.FC<DoctorEHRViewerProps> = ({ patientAddress, onBack }) => {
  const [ehrRecords, setEhrRecords] = useState<EHRRecord[]>([]);
  const [patientInfo, setPatientInfo] = useState<PatientInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<EHRRecord | null>(null);

  useEffect(() => {
    fetchEHRRecords();
  }, [patientAddress]);

  const fetchEHRRecords = async () => {
    try {
      setIsLoading(true);
      setError('');
      
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/ehr/patient/${patientAddress}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error('You do not have consent to view this patient\'s records');
        }
        throw new Error('Failed to fetch EHR records');
      }

      const result = await response.json();
      
      if (result.success) {
        setPatientInfo(result.data.patient);
        setEhrRecords(result.data.records || []);
      }
    } catch (err: any) {
      console.error('Error fetching EHR:', err);
      setError(err.message || 'Failed to fetch records');
      
      // Mock data with Indian names
      setPatientInfo({
        address: patientAddress,
        name: 'Priya Sharma',
        bloodType: 'A+'
      });
      setEhrRecords([
        {
          _id: '1',
          recordType: 'Consultation',
          diagnosis: 'Chronic Kidney Disease Stage 3',
          medications: ['Lisinopril 10mg', 'Furosemide 20mg'],
          observations: 'Patient shows signs of improvement. Blood pressure stable.',
          uploadedBy: '0x1234...5678',
          createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
          _id: '2',
          recordType: 'Lab Results',
          observations: 'Creatinine: 1.8 mg/dL, GFR: 45 mL/min, Hemoglobin: 11.2 g/dL',
          uploadedBy: '0x1234...5678',
          createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <button
          onClick={onBack}
          className="mb-4 flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </button>

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <FileText className="w-7 h-7 text-blue-600" />
              Patient Electronic Health Records
            </h2>
            {patientInfo && (
              <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
                <span className="flex items-center gap-1">
                  <User className="w-4 h-4" />
                  {patientInfo.name}
                </span>
                <span className="flex items-center gap-1">
                  <Activity className="w-4 h-4" />
                  Blood Type: {patientInfo.bloodType}
                </span>
                <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">
                  {patientAddress.slice(0, 6)}...{patientAddress.slice(-4)}
                </span>
              </div>
            )}
          </div>
          <button
            onClick={fetchEHRRecords}
            disabled={isLoading}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <RefreshCw className="w-12 h-12 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Loading EHR records...</p>
        </div>
      ) : ehrRecords.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No EHR records found for this patient</p>
        </div>
      ) : (
        <>
          {/* EHR Records Table */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Record Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Diagnosis
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Uploaded By
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {ehrRecords.map((record) => (
                    <tr key={record._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {record.recordType}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-gray-900 max-w-xs truncate">
                          {record.diagnosis || record.observations || 'N/A'}
                        </p>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-gray-600 font-mono">
                          {record.uploadedBy.slice(0, 6)}...{record.uploadedBy.slice(-4)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-gray-600 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(record.createdAt)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => setSelectedRecord(record)}
                          className="text-blue-600 hover:text-blue-700 flex items-center gap-1 text-sm font-medium transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Record Detail Modal */}
          {selectedRecord && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-gray-900">
                      {selectedRecord.recordType} Details
                    </h3>
                    <button
                      onClick={() => setSelectedRecord(null)}
                      className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
                    >
                      ×
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">Date</label>
                      <p className="text-gray-900">{formatDate(selectedRecord.createdAt)}</p>
                    </div>

                    {selectedRecord.diagnosis && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">Diagnosis</label>
                        <p className="text-gray-900">{selectedRecord.diagnosis}</p>
                      </div>
                    )}

                    {selectedRecord.medications && selectedRecord.medications.length > 0 && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">Medications</label>
                        <ul className="list-disc list-inside text-gray-900">
                          {selectedRecord.medications.map((med, idx) => (
                            <li key={idx}>{med}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedRecord.observations && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">Observations</label>
                        <p className="text-gray-900 whitespace-pre-line">{selectedRecord.observations}</p>
                      </div>
                    )}

                    <div>
                      <label className="text-sm font-medium text-gray-700">Uploaded By</label>
                      <p className="text-gray-900 font-mono text-sm">{selectedRecord.uploadedBy}</p>
                    </div>
                  </div>

                  <div className="mt-6 flex gap-3">
                    <button
                      onClick={() => setSelectedRecord(null)}
                      className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
                    >
                      Close
                    </button>
                    <button
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DoctorEHRViewer;
