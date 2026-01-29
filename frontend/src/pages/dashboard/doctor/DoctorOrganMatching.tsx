import React, { useState, useEffect } from 'react';
import { Heart, Search, AlertCircle, CheckCircle, TrendingUp, RefreshCw, Send } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';

interface OrganRequest {
  _id: string;
  requestId: string;
  patientId: string;
  patientName?: string;
  organType: string;
  bloodType: string;
  urgency: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  requestDate: string;
  status: string;
}

interface DonorMatch {
  donorId: string;
  bloodType: string;
  compatibilityScore: number;
  ageMatch: string;
  organQuality?: string;
  matchExplanation: string;
  riskFactors: string[];
  location?: string;
}

const DoctorOrganMatching: React.FC = () => {
  const { address } = useWallet();
  
  const [requests, setRequests] = useState<OrganRequest[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<OrganRequest | null>(null);
  const [matches, setMatches] = useState<DonorMatch[]>([]);
  const [selectedDonor, setSelectedDonor] = useState<DonorMatch | null>(null);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchPendingRequests();
  }, []);

  const fetchPendingRequests = async () => {
    try {
      setIsLoadingRequests(true);
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/requests/pending`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.ok) throw new Error('Failed to fetch requests');

      const result = await response.json();
      setRequests(result.data || result);
    } catch (err: any) {
      console.error('Error fetching requests:', err);
      // Mock data
      setRequests([
        {
          _id: '1',
          requestId: 'REQ-001',
          patientId: 'PAT-123',
          patientName: 'Anonymous Patient',
          organType: 'KIDNEY',
          bloodType: 'O+',
          urgency: 'HIGH',
          requestDate: new Date().toISOString(),
          status: 'PENDING'
        },
        {
          _id: '2',
          requestId: 'REQ-002',
          patientId: 'PAT-456',
          patientName: 'Anonymous Patient',
          organType: 'LIVER',
          bloodType: 'A+',
          urgency: 'CRITICAL',
          requestDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'PENDING'
        }
      ]);
    } finally {
      setIsLoadingRequests(false);
    }
  };

  const findMatches = async (request: OrganRequest) => {
    try {
      setIsLoadingMatches(true);
      setError('');
      setMatches([]);
      
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/matching/find-donors`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            requestId: request.requestId,
            organType: request.organType,
            bloodType: request.bloodType
          })
        }
      );

      if (!response.ok) throw new Error('Failed to find matches');

      const result = await response.json();
      setMatches(result.data?.matches || result.matches || []);
    } catch (err: any) {
      console.error('Error finding matches:', err);
      // Mock matches
      setMatches([
        {
          donorId: 'DON-001',
          bloodType: request.bloodType,
          compatibilityScore: 95,
          ageMatch: 'Excellent (±3 years)',
          organQuality: 'Excellent',
          matchExplanation: 'Perfect blood type match, age range compatible, no contraindications found.',
          riskFactors: [],
          location: 'Same Region'
        },
        {
          donorId: 'DON-002',
          bloodType: 'O+',
          compatibilityScore: 85,
          ageMatch: 'Good (±7 years)',
          organQuality: 'Good',
          matchExplanation: 'Compatible blood type (universal donor), good age match.',
          riskFactors: ['Minor size mismatch'],
          location: 'Adjacent Region'
        }
      ]);
    } finally {
      setIsLoadingMatches(false);
    }
  };

  const handleSelectRequest = (request: OrganRequest) => {
    setSelectedRequest(request);
    setSelectedDonor(null);
    setRemarks('');
    setSuccess('');
    findMatches(request);
  };

  const handleSuggestMatch = async () => {
    if (!selectedRequest || !selectedDonor) {
      setError('Please select a donor to suggest');
      return;
    }

    try {
      setIsSuggesting(true);
      setError('');
      
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/matching/suggest-match`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            requestId: selectedRequest.requestId,
            donorId: selectedDonor.donorId,
            doctorAddress: address,
            remarks: remarks || 'No additional remarks',
            compatibilityScore: selectedDonor.compatibilityScore
          })
        }
      );

      if (!response.ok) throw new Error('Failed to suggest match');

      const result = await response.json();
      setSuccess(`Match suggestion sent successfully! Suggestion ID: ${result.suggestionId || 'PENDING'}`);
      setRemarks('');
      setSelectedDonor(null);
      
      // Refresh requests after 2 seconds
      setTimeout(() => {
        fetchPendingRequests();
        setSuccess('');
      }, 3000);
    } catch (err: any) {
      console.error('Error suggesting match:', err);
      setError(err.message || 'Failed to suggest match');
    } finally {
      setIsSuggesting(false);
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'CRITICAL': return 'bg-red-100 text-red-800 border-red-200';
      case 'HIGH': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default: return 'bg-green-100 text-green-800 border-green-200';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 75) return 'text-blue-600';
    if (score >= 60) return 'text-orange-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6">
      {/* Success Message */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <p className="text-green-800 font-medium">{success}</p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Heart className="w-7 h-7 text-red-600" />
              Organ Matching Tool
            </h2>
            <p className="text-gray-600 mt-1">Find compatible donors for organ transplant requests</p>
          </div>
          <button
            onClick={fetchPendingRequests}
            disabled={isLoadingRequests}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingRequests ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Organ Requests List */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Pending Organ Requests ({requests.length})</h3>
        
        {isLoadingRequests ? (
          <div className="text-center py-8">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-600" />
            <p className="text-gray-600">Loading requests...</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <AlertCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No pending organ requests</p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((request) => (
              <div
                key={request._id}
                onClick={() => handleSelectRequest(request)}
                className={`p-4 border rounded-lg cursor-pointer transition-all ${
                  selectedRequest?._id === request._id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-semibold text-gray-900">{request.requestId}</span>
                      <span className="text-sm text-gray-600">Patient: {request.patientName || request.patientId}</span>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getUrgencyColor(request.urgency)}`}>
                        {request.urgency}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <span>Organ: <strong>{request.organType}</strong></span>
                      <span>Blood: <strong>{request.bloodType}</strong></span>
                      <span>Requested: {new Date(request.requestDate).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium">
                    Find Matches
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Matching Results */}
      {selectedRequest && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Compatible Donors for {selectedRequest.requestId}
          </h3>

          {isLoadingMatches ? (
            <div className="text-center py-8">
              <Search className="w-8 h-8 animate-pulse mx-auto mb-2 text-blue-600" />
              <p className="text-gray-600">Searching for compatible donors...</p>
            </div>
          ) : matches.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <AlertCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p>No compatible donors found</p>
              <p className="text-sm mt-1">Try adjusting search criteria</p>
            </div>
          ) : (
            <div className="space-y-4">
              {matches.map((donor, index) => (
                <div
                  key={index}
                  onClick={() => setSelectedDonor(donor)}
                  className={`p-4 border rounded-lg cursor-pointer transition-all ${
                    selectedDonor?.donorId === donor.donorId
                      ? 'border-green-500 bg-green-50'
                      : 'border-gray-200 hover:border-green-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="font-semibold text-gray-900">{donor.donorId}</span>
                        <span className="text-sm text-gray-600">Blood: {donor.bloodType}</span>
                        {donor.location && (
                          <span className="text-sm text-gray-600">📍 {donor.location}</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-700 mb-2">{donor.matchExplanation}</p>
                      {donor.riskFactors.length > 0 && (
                        <div className="flex items-center gap-2 text-sm text-orange-600">
                          <AlertCircle className="w-4 h-4" />
                          Risk Factors: {donor.riskFactors.join(', ')}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 mb-1">
                        <TrendingUp className={`w-5 h-5 ${getScoreColor(donor.compatibilityScore)}`} />
                        <span className={`text-2xl font-bold ${getScoreColor(donor.compatibilityScore)}`}>
                          {donor.compatibilityScore}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-600">{donor.ageMatch}</p>
                      {donor.organQuality && (
                        <p className="text-xs text-gray-600 mt-1">Quality: {donor.organQuality}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Suggest Match Form */}
          {selectedDonor && (
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <h4 className="font-semibold text-green-900 mb-3">Suggest This Match</h4>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Doctor Remarks (Optional)
                  </label>
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Add any additional notes or recommendations..."
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
                <button
                  onClick={handleSuggestMatch}
                  disabled={isSuggesting}
                  className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 font-medium"
                >
                  <Send className="w-5 h-5" />
                  {isSuggesting ? 'Sending Suggestion...' : 'Send Match Suggestion to Admin'}
                </button>
                <p className="text-xs text-gray-600 text-center">
                  Admin will review and approve this match suggestion
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DoctorOrganMatching;
