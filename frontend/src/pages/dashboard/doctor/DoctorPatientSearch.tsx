import React, { useState } from 'react';
import { Search, Eye, AlertCircle, CheckCircle, XCircle, Send } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { apiService } from '@/services/api';

interface PatientSearchResult {
  patientAddress: string;
  name: string;
  bloodType: string;
  consentStatus: 'granted' | 'not_granted' | 'revoked';
  lastUpdated: string;
  recordCount?: number;
}

interface DoctorPatientSearchProps {
  onViewEHR: (patientAddress: string) => void;
}

const DoctorPatientSearch: React.FC<DoctorPatientSearchProps> = ({ onViewEHR }) => {
  const { address } = useWallet();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PatientSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setError('Please enter a search term');
      return;
    }

    try {
      setIsSearching(true);
      setError('');

      // Fetch real-time data from backend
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

      if (!response.ok) {
        throw new Error('Failed to search patients');
      }

      const result = await response.json();
      
      if (result.success) {
        const formattedResults: PatientSearchResult[] = result.data.patients.map((patient: any) => ({
          patientAddress: patient.walletAddress,
          name: patient.name,
          bloodType: patient.bloodType,
          consentStatus: patient.consentStatus,
          lastUpdated: patient.lastUpdated,
          recordCount: patient.ehrRecordCount || 0
        }));

        setSearchResults(formattedResults);
      }
    } catch (err: any) {
      console.error('Search error:', err);
      setError(err.message || 'Failed to search patients');
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleRequestConsent = async (patientAddress: string) => {
    try {
      // Mock consent request - replace with actual API call
      alert(`Consent request sent to patient ${patientAddress}`);
    } catch (err) {
      console.error('Error requesting consent:', err);
      alert('Failed to send consent request');
    }
  };

  const getConsentBadge = (status: string) => {
    switch (status) {
      case 'granted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
            <CheckCircle className="w-3 h-3" />
            Granted
          </span>
        );
      case 'revoked':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
            <XCircle className="w-3 h-3" />
            Revoked
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
            <AlertCircle className="w-3 h-3" />
            Not Granted
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Section */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Search className="w-6 h-6 text-blue-600" />
          Search Patients
        </h2>

        <div className="flex gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Enter patient wallet address or name..."
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <button
            onClick={handleSearch}
            disabled={isSearching}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            <Search className="w-4 h-4" />
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </div>

        {error && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
            {error}
          </div>
        )}
      </div>

      {/* Results Section */}
      {searchResults.length > 0 && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">
            Search Results ({searchResults.length})
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Patient Name</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Wallet Address</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Blood Type</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Consent Status</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Last Updated</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {searchResults.map((patient) => (
                  <tr key={patient.patientAddress} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm text-gray-900 font-medium">{patient.name}</td>
                    <td className="py-3 px-4 text-sm text-gray-600 font-mono">
                      {patient.patientAddress.slice(0, 6)}...{patient.patientAddress.slice(-4)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900">{patient.bloodType.replace('_', ' ')}</td>
                    <td className="py-3 px-4">{getConsentBadge(patient.consentStatus)}</td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {new Date(patient.lastUpdated).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        {patient.consentStatus === 'granted' ? (
                          <button
                            onClick={() => onViewEHR(patient.patientAddress)}
                            className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors flex items-center gap-1"
                          >
                            <Eye className="w-4 h-4" />
                            View EHR
                          </button>
                        ) : (
                          <button
                            onClick={() => handleRequestConsent(patient.patientAddress)}
                            className="px-3 py-1 bg-gray-600 text-white text-sm rounded hover:bg-gray-700 transition-colors flex items-center gap-1"
                          >
                            <Send className="w-4 h-4" />
                            Request Consent
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {searchResults.length === 0 && !isSearching && searchQuery && (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No patients found matching "{searchQuery}"</p>
        </div>
      )}
    </div>
  );
};

export default DoctorPatientSearch;
