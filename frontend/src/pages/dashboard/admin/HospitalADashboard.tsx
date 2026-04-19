import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Building2, 
  User, 
  Heart, 
  Shield, 
  CheckCircle, 
  XCircle, 
  Clock,
  Lock,
  AlertCircle
} from 'lucide-react';
import axios from 'axios';

const API_BASE = 'http://localhost:5000/api/inter-hospital';

/**
 * Hospital A (Donor Hospital) Dashboard
 * Allows hospital staff to:
 * - Register donors with ZKP proofs
 * - View incoming requests from Hospital B
 * - Approve/reject requests with consent-based data sharing
 */
const HospitalADashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'register' | 'requests' | 'donors'>('register');
  const [loading, setLoading] = useState(false);
  const [hospitalId] = useState('HOSPITAL_A_001'); // In production, this would come from auth
  
  // Donor registration form
  const [donorForm, setDonorForm] = useState({
    donorName: '',
    donorContact: '',
    bloodGroup: 'A+',
    organType: 'KIDNEY',
    organFunctionScore: 85,
    infectionTestResults: 'NEGATIVE',
    legalConsent: false
  });
  
  // Requests state
  const [incomingRequests, setIncomingRequests] = useState<any[]>([]);
  const [registeredDonors, setRegisteredDonors] = useState<any[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  
  useEffect(() => {
    if (activeTab === 'requests') {
      fetchIncomingRequests();
    } else if (activeTab === 'donors') {
      fetchRegisteredDonors();
    }
  }, [activeTab]);
  
  const fetchIncomingRequests = async () => {
    try {
      const response = await axios.get(`${API_BASE}/hospital-a/requests?hospitalId=${hospitalId}`);
      setIncomingRequests(response.data.requests || []);
    } catch (error) {
      console.error('Error fetching requests:', error);
    }
  };
  
  const fetchRegisteredDonors = async () => {
    try {
      const response = await axios.get(`${API_BASE}/hospital-a/donors/available?hospitalId=${hospitalId}`);
      setRegisteredDonors(response.data.donors || []);
    } catch (error) {
      console.error('Error fetching donors:', error);
    }
  };
  
  const handleRegisterDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const response = await axios.post(`${API_BASE}/hospital-a/donors`, {
        hospitalId,
        donorData: {
          donorName: donorForm.donorName,
          donorContact: donorForm.donorContact,
          medicalHistory: 'Encrypted medical history data'
        },
        medicalInfo: {
          bloodGroup: donorForm.bloodGroup,
          tissueType: 'HLA-A2, HLA-B27', // Simplified
          organType: donorForm.organType,
          organFunctionScore: donorForm.organFunctionScore,
          infectionTestResults: donorForm.infectionTestResults,
          recentLabResults: {}
        },
        legalConsent: donorForm.legalConsent
      });
      
      alert(`Donor registered successfully!\nProof ID: ${response.data.proofId}\nEligible: ${response.data.eligible ? 'Yes' : 'No'}`);
      
      // Reset form
      setDonorForm({
        donorName: '',
        donorContact: '',
        bloodGroup: 'A+',
        organType: 'KIDNEY',
        organFunctionScore: 85,
        infectionTestResults: 'NEGATIVE',
        legalConsent: false
      });
      
      setActiveTab('donors');
    } catch (error: any) {
      console.error('Error registering donor:', error);
      alert(`Error: ${error.response?.data?.message || 'Failed to register donor'}`);
    } finally {
      setLoading(false);
    }
  };
  
  const handleReviewRequest = async (requestId: string, decision: 'APPROVED' | 'REJECTED') => {
    setLoading(true);
    
    try {
      const response = await axios.post(`${API_BASE}/hospital-a/requests/${requestId}/review`, {
        hospitalId,
        decision,
        reviewNotes,
        reviewedBy: 'Dr. Smith' // In production, from auth context
      });
      
      alert(`Request ${decision.toLowerCase()} successfully!`);
      setSelectedRequest(null);
      setReviewNotes('');
      fetchIncomingRequests();
    } catch (error: any) {
      console.error('Error reviewing request:', error);
      alert(`Error: ${error.response?.data?.message || 'Failed to review request'}`);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Building2 className="w-8 h-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Hospital A - Donor Management</h1>
          <p className="text-sm text-gray-600">Secure organ donation coordination using Zero-Knowledge Proofs</p>
        </div>
      </div>
      
      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('register')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'register'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Register Donor
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'requests'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Incoming Requests ({incomingRequests.length})
        </button>
        <button
          onClick={() => setActiveTab('donors')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'donors'
              ? 'text-blue-600 border-b-2 border-blue-600'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Registered Donors
        </button>
      </div>
      
      {/* Register Donor Tab */}
      {activeTab === 'register' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Register New Donor
            </CardTitle>
            <CardDescription>
              Securely register a donor and generate ZKP proof. Sensitive data is encrypted and never shared.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegisterDonor} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="donorName">Donor Name (Encrypted)</Label>
                  <Input
                    id="donorName"
                    value={donorForm.donorName}
                    onChange={(e) => setDonorForm({ ...donorForm, donorName: e.target.value })}
                    required
                    placeholder="John Doe"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    <Lock className="w-3 h-3 inline mr-1" />
                    This data is encrypted and NEVER shared
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="donorContact">Contact (Encrypted)</Label>
                  <Input
                    id="donorContact"
                    value={donorForm.donorContact}
                    onChange={(e) => setDonorForm({ ...donorForm, donorContact: e.target.value })}
                    required
                    placeholder="john@example.com"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    <Lock className="w-3 h-3 inline mr-1" />
                    Protected by encryption
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="bloodGroup">Blood Group</Label>
                  <Select
                    value={donorForm.bloodGroup}
                    onValueChange={(value) => setDonorForm({ ...donorForm, bloodGroup: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                        <SelectItem key={bg} value={bg}>{bg}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="organType">Organ Type</Label>
                  <Select
                    value={donorForm.organType}
                    onValueChange={(value) => setDonorForm({ ...donorForm, organType: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="KIDNEY">🫘 Kidney</SelectItem>
                      <SelectItem value="LIVER">🫀 Liver</SelectItem>
                      <SelectItem value="HEART">❤️ Heart</SelectItem>
                      <SelectItem value="LUNGS">🫁 Lungs</SelectItem>
                      <SelectItem value="PANCREAS">🥞 Pancreas</SelectItem>
                      <SelectItem value="INTESTINE">🍃 Intestine</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="organFunctionScore">Organ Function Score (0-100)</Label>
                  <Input
                    id="organFunctionScore"
                    type="number"
                    min="0"
                    max="100"
                    value={donorForm.organFunctionScore}
                    onChange={(e) => setDonorForm({ ...donorForm, organFunctionScore: parseInt(e.target.value) })}
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Minimum 70 required for eligibility
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="infectionTestResults">Infection Test Results</Label>
                  <Select
                    value={donorForm.infectionTestResults}
                    onValueChange={(value) => setDonorForm({ ...donorForm, infectionTestResults: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NEGATIVE">✅ Negative</SelectItem>
                      <SelectItem value="POSITIVE">❌ Positive</SelectItem>
                      <SelectItem value="PENDING">⏳ Pending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="legalConsent"
                  checked={donorForm.legalConsent}
                  onChange={(e) => setDonorForm({ ...donorForm, legalConsent: e.target.checked })}
                  className="w-4 h-4"
                />
                <Label htmlFor="legalConsent" className="cursor-pointer">
                  Donor has provided legal consent for organ donation
                </Label>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded p-4">
                <p className="text-sm text-blue-900">
                  <Shield className="w-4 h-4 inline mr-1" />
                  <strong>Privacy Guarantee:</strong> Only metadata (organ type, compatibility score) will be shared publicly via blockchain. 
                  Actual medical data, donor identity, and test results remain encrypted within Hospital A's secure database.
                </p>
              </div>
              
              <Button type="submit" disabled={loading || !donorForm.legalConsent} className="w-full">
                {loading ? 'Generating ZKP Proof...' : 'Register Donor & Generate Proof'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
      
      {/* Incoming Requests Tab */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {incomingRequests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-gray-500">
                <Clock className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p>No incoming requests at the moment</p>
              </CardContent>
            </Card>
          ) : (
            incomingRequests.map((request) => (
              <Card key={request.requestId}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        Request from {request.requestingHospital.name}
                      </CardTitle>
                      <CardDescription>
                        Request ID: {request.requestId}
                      </CardDescription>
                    </div>
                    <Badge variant={request.status === 'PENDING' ? 'secondary' : 'default'}>
                      {request.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Organ Type</p>
                      <p className="font-semibold">{request.organType}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Urgency</p>
                      <Badge variant={request.urgencyLevel === 'CRITICAL' ? 'destructive' : 'secondary'}>
                        {request.urgencyLevel}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-gray-600">Request Time</p>
                      <p className="font-semibold">{new Date(request.requestTimestamp).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Donor Proof ID</p>
                      <p className="font-semibold text-xs">{request.donorProofId.substring(0, 20)}...</p>
                    </div>
                  </div>
                  
                  <div>
                    <Label>Medical Justification</Label>
                    <p className="text-sm text-gray-700 bg-gray-50 rounded p-3 mt-1">
                      {request.medicalJustification}
                    </p>
                  </div>
                  
                  {request.status === 'PENDING' && (
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="reviewNotes">Review Notes</Label>
                        <Textarea
                          id="reviewNotes"
                          value={reviewNotes}
                          onChange={(e) => setReviewNotes(e.target.value)}
                          placeholder="Enter your review notes..."
                          rows={3}
                        />
                      </div>
                      
                      <div className="flex gap-3">
                        <Button
                          onClick={() => handleReviewRequest(request.requestId, 'APPROVED')}
                          disabled={loading}
                          className="flex-1 bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Approve Request
                        </Button>
                        <Button
                          onClick={() => handleReviewRequest(request.requestId, 'REJECTED')}
                          disabled={loading}
                          variant="destructive"
                          className="flex-1"
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Reject Request
                        </Button>
                      </div>
                      
                      <div className="bg-amber-50 border border-amber-200 rounded p-3">
                        <p className="text-xs text-amber-900">
                          <AlertCircle className="w-4 h-4 inline mr-1" />
                          <strong>Note:</strong> If approved, limited donor data (blood group, tissue type, lab results) will be 
                          encrypted and shared with the requesting hospital. Donor identity remains protected.
                        </p>
                      </div>
                    </div>
                  )}
                  
                  {request.status === 'APPROVED' && request.approval && (
                    <div className="bg-green-50 border border-green-200 rounded p-4">
                      <p className="text-green-900 font-semibold mb-2">
                        <CheckCircle className="w-5 h-5 inline mr-2" />
                        Request Approved
                      </p>
                      <div className="text-sm space-y-1">
                        <p><strong>Approved At:</strong> {new Date(request.approval.approvedAt).toLocaleString()}</p>
                        <p><strong>Validity:</strong> Until {new Date(request.approval.validityPeriod).toLocaleString()}</p>
                        <p><strong>Data Shared:</strong> {request.sharedData?.dataType.join(', ')}</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
      
      {/* Registered Donors Tab */}
      {activeTab === 'donors' && (
        <div className="space-y-4">
          {registeredDonors.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-gray-500">
                <User className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p>No registered donors yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {registeredDonors.map((donor) => (
                <Card key={donor.proofId}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Heart className="w-5 h-5 text-red-500" />
                        <span className="font-semibold">{donor.metadata.organType}</span>
                      </div>
                      <Badge className="bg-green-100 text-green-800">
                        Score: {donor.metadata.eligibilityScore}
                      </Badge>
                    </div>
                    
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Proof ID:</span>
                        <span className="font-mono text-xs">{donor.proofId.substring(0, 24)}...</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Available Since:</span>
                        <span>{new Date(donor.metadata.availabilityTimestamp).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Compatible:</span>
                        <span>{donor.metadata.bloodGroupCompatible ? '✅ Yes' : '❌ No'}</span>
                      </div>
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <p className="text-xs text-gray-500 flex items-start gap-1">
                        <Lock className="w-3 h-3 mt-0.5" />
                        <span>Donor identity and medical records are encrypted and secure</span>
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HospitalADashboard;
