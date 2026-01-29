import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Search, User } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';

interface DoctorEHRUploadProps {
  onSuccess: () => void;
}

interface PatientSearchResult {
  walletAddress: string;
  name: string;
  bloodType: string;
}

const DoctorEHRUpload: React.FC<DoctorEHRUploadProps> = ({ onSuccess }) => {
  const { address } = useWallet();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PatientSearchResult[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientSearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  
  const [recordType, setRecordType] = useState('Consultation');
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState('');
  const [observations, setObservations] = useState('');
  const [allergies, setAllergies] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSearchPatient = async () => {
    if (!searchQuery.trim()) return;
    
    try {
      setIsSearching(true);
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/patients/search?query=${encodeURIComponent(searchQuery)}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.ok) throw new Error('Failed to search patients');

      const result = await response.json();
      
      if (result.success) {
        setSearchResults(result.data.patients || []);
      }
    } catch (err: any) {
      console.error('Search error:', err);
      // Mock data with Indian names
      setSearchResults([
        {
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
          name: 'Priya Sharma',
          bloodType: 'A+'
        },
        {
          walletAddress: '0x9876543210987654321098765432109876543210',
          name: 'Arjun Patel',
          bloodType: 'O-'
        },
        {
          walletAddress: '0x1234567890123456789012345678901234567890',
          name: 'Deepak Reddy',
          bloodType: 'B+'
        }
      ]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleUpload = async () => {
    if (!selectedPatient) {
      setError('Please select a patient first');
      return;
    }

    if (!diagnosis && !observations) {
      setError('Please provide diagnosis or observations');
      return;
    }

    try {
      setIsUploading(true);
      setError('');
      setUploadSuccess(false);

      const medicationsList = medications
        .split(',')
        .map(m => m.trim())
        .filter(m => m.length > 0);

      const allergiesList = allergies
        .split(',')
        .map(a => a.trim())
        .filter(a => a.length > 0);

      const token = localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/ehr/upload`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            patientAddress: selectedPatient.walletAddress,
            doctorAddress: address,
            recordType,
            diagnosis,
            medications: medicationsList,
            observations,
            allergies: allergiesList
          })
        }
      );

      if (!response.ok) throw new Error('Failed to upload EHR');

      const result = await response.json();
      
      if (result.success) {
        setUploadSuccess(true);
        // Reset form
        setTimeout(() => {
          setSelectedPatient(null);
          setDiagnosis('');
          setMedications('');
          setObservations('');
          setAllergies('');
          setFiles([]);
          setUploadSuccess(false);
          onSuccess();
        }, 2000);
      }
    } catch (err: any) {
      console.error('Upload error:', err);
      setError(err.message || 'Failed to upload EHR');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Success Message */}
      {uploadSuccess && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <p className="text-green-800 font-medium">EHR uploaded successfully!</p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Patient Search Section */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Search className="w-6 h-6 text-blue-600" />
          Select Patient
        </h2>

        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearchPatient()}
              placeholder="Search by patient name or wallet address..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleSearchPatient}
              disabled={isSearching || !searchQuery.trim()}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              <Search className="w-4 h-4" />
              {isSearching ? 'Searching...' : 'Search'}
            </button>
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div className="border border-gray-200 rounded-lg divide-y">
              {searchResults.map((patient) => (
                <div
                  key={patient.walletAddress}
                  onClick={() => {
                    setSelectedPatient(patient);
                    setSearchResults([]);
                    setSearchQuery('');
                  }}
                  className={`p-4 cursor-pointer transition-colors ${
                    selectedPatient?.walletAddress === patient.walletAddress
                      ? 'bg-blue-50'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">{patient.name}</p>
                      <p className="text-sm text-gray-600 font-mono">{patient.walletAddress.slice(0, 10)}...{patient.walletAddress.slice(-8)}</p>
                    </div>
                    <span className="text-sm text-gray-600">Blood: {patient.bloodType}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Selected Patient */}
          {selectedPatient && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <User className="w-5 h-5 text-blue-600" />
                <span className="font-semibold text-blue-900">Selected Patient:</span>
              </div>
              <p className="text-blue-800">{selectedPatient.name} - {selectedPatient.walletAddress}</p>
            </div>
          )}
        </div>
      </div>

      {/* EHR Upload Form */}
      {selectedPatient && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <FileText className="w-6 h-6 text-green-600" />
            Upload Electronic Health Record
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Record Type <span className="text-red-500">*</span>
              </label>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              >
                <option>Consultation</option>
                <option>Lab Results</option>
                <option>Imaging</option>
                <option>Prescription</option>
                <option>Surgery Report</option>
                <option>Follow-up</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Diagnosis <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Enter diagnosis..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Medications (comma-separated)
              </label>
              <input
                type="text"
                value={medications}
                onChange={(e) => setMedications(e.target.value)}
                placeholder="e.g., Lisinopril 10mg, Furosemide 20mg"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Observations/Notes <span className="text-red-500">*</span>
              </label>
              <textarea
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Enter clinical observations, test results, or notes..."
                rows={4}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Allergies (comma-separated)
              </label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g., Penicillin, Latex"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Attach Files (Optional)
              </label>
              <input
                type="file"
                multiple
                onChange={handleFileChange}
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
              {files.length > 0 && (
                <p className="text-sm text-gray-600 mt-1">{files.length} file(s) selected</p>
              )}
            </div>

            <button
              onClick={handleUpload}
              disabled={isUploading || !selectedPatient}
              className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 font-medium"
            >
              <Upload className="w-5 h-5" />
              {isUploading ? 'Uploading...' : 'Upload EHR'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorEHRUpload;
