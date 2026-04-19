import React, { useState, useEffect } from 'react';
import { ArrowLeft, FileText, Download, Eye, Calendar, User, Activity, AlertCircle, RefreshCw } from 'lucide-react';

interface EHRRecord {
  id: string;
  recordId: string;
  recordType: string;
  description?: string;
  hospitalName?: string;
  dateOfRecord?: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  fileHash: string;
  txHash?: string;
  doctorAddress: string;
  uploadedAt: string;
  isVerified?: boolean;
}

interface PatientInfo {
  address: string;
  name: string;
  bloodType?: string;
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
  const [access, setAccess] = useState<'full' | 'limited' | ''>('');

  useEffect(() => {
    fetchEHRRecords();
  }, [patientAddress]);

  const fetchEHRRecords = async () => {
    try {
      setIsLoading(true);
      setError('');
      setAccess('');
      
      const token = localStorage.getItem('medlink_auth_token') || localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/ehr/patient/${patientAddress}`,
        {
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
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
        setAccess(result.data.access || '');
      }
    } catch (err: any) {
      console.error('Error fetching EHR:', err);
      setError(err.message || 'Failed to fetch records');
      setPatientInfo(null);
      setEhrRecords([]);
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

  const handleDownload = async (record: EHRRecord) => {
    try {
      const token = localStorage.getItem('medlink_auth_token') || localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ehr/record/${encodeURIComponent(record.recordId)}?includeFile=true`,
        {
          headers: {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        }
      );

      if (!response.ok) throw new Error('Failed to download file');
      const blob = await response.blob();

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = record.fileName || `ehr-${record.recordId}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Download error:', err);
      setError(err.message || 'Failed to download file');
    }
  }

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
                {patientInfo.bloodType && (
                  <span className="flex items-center gap-1">
                    <Activity className="w-4 h-4" />
                    Blood Type: {patientInfo.bloodType}
                  </span>
                )}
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
        <div className={`border rounded-lg p-4 flex items-center gap-2 ${error.includes('Consent request') ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200'}`}>
          <AlertCircle className={`w-5 h-5 ${error.includes('Consent request') ? 'text-blue-600' : 'text-red-600'}`} />
          <p className={`${error.includes('Consent request') ? 'text-blue-900' : 'text-red-800'}`}>{error}</p>
        </div>
      )}

      {/* Limited access is enforced server-side; keep UI clean for demos. */}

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
                    <tr key={record.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {record.recordType}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-gray-900 max-w-xs truncate">
                          {record.fileName || record.description || 'N/A'}
                        </p>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-gray-600 font-mono">
                          {record.doctorAddress.slice(0, 6)}...{record.doctorAddress.slice(-4)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-gray-600 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(record.uploadedAt || record.dateOfRecord || new Date().toISOString())}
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
                      <label className="text-sm font-medium text-gray-700">Patient ID</label>
                      <p className="text-gray-900 font-mono text-sm">{patientAddress}</p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">Date</label>
                      <p className="text-gray-900">{formatDate(selectedRecord.uploadedAt || selectedRecord.dateOfRecord || new Date().toISOString())}</p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700">File</label>
                      <p className="text-gray-900">{selectedRecord.fileName}</p>
                      <p className="text-xs text-gray-500">{selectedRecord.mimeType} • {Math.round((selectedRecord.fileSize || 0) / 1024)} KB</p>
                    </div>

                    {selectedRecord.hospitalName && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">Hospital</label>
                        <p className="text-gray-900">{selectedRecord.hospitalName}</p>
                      </div>
                    )}

                    {selectedRecord.description && (
                      <div>
                        <label className="text-sm font-medium text-gray-700">Notes</label>
                        <p className="text-gray-900 whitespace-pre-line">{selectedRecord.description}</p>
                      </div>
                    )}

                    <div>
                      <label className="text-sm font-medium text-gray-700">Uploaded By</label>
                      <p className="text-gray-900 font-mono text-sm">{selectedRecord.doctorAddress}</p>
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
                      onClick={() => handleDownload(selectedRecord)}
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
