import React, { useState, useEffect } from 'react';
import { Upload, Lock, Share2, Eye, CheckCircle, XCircle, Clock, AlertTriangle, FileText, User } from 'lucide-react';
import axios from 'axios';
import { toast } from 'react-hot-toast';

/**
 * Situation 2: Patient shares medical records with doctor using ZKP
 * Patient creates encrypted proof and shares with selected doctor
 */

interface Doctor {
  _id: string;
  name: string;
  email: string;
  specialization: string;
}

interface SharedProof {
  id: string;
  recordType: string;
  description: string;
  createdAt: string;
  validUntil: string;
  status: string;
  commitment: string;
  sharedWithCount: number;
  sharedWith: Array<{
    doctorName: string;
    doctorEmail: string;
    specialization: string;
    sharedAt: string;
    status: string;
    acknowledged: boolean;
  }>;
  verifications: number;
}

const PatientMedicalRecordSharing: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'create' | 'shared'>('create');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [sharedProofs, setSharedProofs] = useState<SharedProof[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Form state
  const [recordType, setRecordType] = useState<string>('FULL_RECORD');
  const [description, setDescription] = useState<string>('');
  const [validDays, setValidDays] = useState<number>(30);
  
  // Medical data state
  const [bloodPressure, setBloodPressure] = useState<string>('120/80');
  const [heartRate, setHeartRate] = useState<number>(75);
  const [bloodSugar, setBloodSugar] = useState<number>(95);
  const [medications, setMedications] = useState<string>('');
  const [allergies, setAllergies] = useState<string>('');
  const [diagnoses, setDiagnoses] = useState<string>('');

  // Share state
  const [selectedDoctor, setSelectedDoctor] = useState<string>('');
  const [shareMessage, setShareMessage] = useState<string>('');
  const [createdProofId, setCreatedProofId] = useState<string>('');

  useEffect(() => {
    fetchDoctors();
    fetchSharedProofs();
  }, []);

  const fetchDoctors = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/admin/users`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // Filter only doctors
      const doctorUsers = response.data.users.filter((u: any) => u.role === 'doctor');
      setDoctors(doctorUsers);
    } catch (error: any) {
      console.error('Error fetching doctors:', error);
    }
  };

  const fetchSharedProofs = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp-patient-doctor/patient/shared-proofs`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSharedProofs(response.data.proofs || []);
    } catch (error: any) {
      console.error('Error fetching proofs:', error);
    }
  };

  const handleCreateProof = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      
      const medicalData: any = {};
      
      if (recordType === 'FULL_RECORD' || recordType === 'VITALS_ONLY') {
        medicalData.bloodPressure = bloodPressure;
        medicalData.heartRate = heartRate;
        medicalData.bloodSugar = bloodSugar;
      }
      
      if (recordType === 'FULL_RECORD' || recordType === 'MEDICATIONS_ONLY') {
        medicalData.medications = medications.split(',').map(m => m.trim()).filter(Boolean);
        medicalData.allergies = allergies.split(',').map(a => a.trim()).filter(Boolean);
      }
      
      if (recordType === 'FULL_RECORD' || recordType === 'DIAGNOSES_ONLY') {
        medicalData.diagnoses = diagnoses.split(',').map(d => d.trim()).filter(Boolean);
      }

      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp-patient-doctor/patient/create-medical-proof`,
        {
          medicalData,
          recordType,
          validUntil: new Date(Date.now() + validDays * 24 * 60 * 60 * 1000).toISOString(),
          description: description || 'Medical record proof for doctor review'
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        toast.success('Medical proof created successfully!');
        setCreatedProofId(response.data.proofId);
        // Switch to share tab
        setActiveTab('shared');
        fetchSharedProofs();
      }
    } catch (error: any) {
      console.error('Error creating proof:', error);
      toast.error(error.response?.data?.error || 'Failed to create proof');
    } finally {
      setIsLoading(false);
    }
  };

  const handleShareProof = async (proofId: string) => {
    if (!selectedDoctor) {
      toast.error('Please select a doctor');
      return;
    }

    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp-patient-doctor/patient/share-with-doctor`,
        {
          proofId,
          doctorId: selectedDoctor,
          accessLevel: 'READ',
          message: shareMessage || 'Please review my medical records'
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        toast.success('Proof shared with doctor successfully!');
        setSelectedDoctor('');
        setShareMessage('');
        fetchSharedProofs();
      }
    } catch (error: any) {
      console.error('Error sharing proof:', error);
      toast.error(error.response?.data?.error || 'Failed to share proof');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevokeProof = async (proofId: string) => {
    if (!confirm('Are you sure you want to revoke this proof? Doctors will no longer have access.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp-patient-doctor/patient/revoke-proof/${proofId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Proof revoked successfully');
      fetchSharedProofs();
    } catch (error: any) {
      console.error('Error revoking proof:', error);
      toast.error('Failed to revoke proof');
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string; icon: any }> = {
      CREATED: { bg: 'bg-gray-100', text: 'text-gray-700', icon: Clock },
      SHARED: { bg: 'bg-blue-100', text: 'text-blue-700', icon: Share2 },
      VERIFIED: { bg: 'bg-green-100', text: 'text-green-700', icon: CheckCircle },
      REVOKED: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle },
      PENDING: { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: Clock },
      ACKNOWLEDGED: { bg: 'bg-indigo-100', text: 'text-indigo-700', icon: Eye }
    };

    const badge = badges[status] || badges.CREATED;
    const Icon = badge.icon;

    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${badge.bg} ${badge.text}`}>
        <Icon className="w-3 h-3" />
        {status}
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="flex items-center gap-3 mb-2">
          <Lock className="w-8 h-8 text-purple-600" />
          <h1 className="text-2xl font-bold text-gray-900">
            Share Medical Records with Doctor (ZKP)
          </h1>
        </div>
        <p className="text-gray-600">
          Create zero-knowledge proofs of your medical data and securely share with your doctor. 
          Your sensitive information remains encrypted and private.
        </p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-md mb-6">
        <div className="border-b border-gray-200">
          <div className="flex gap-2 p-2">
            <button
              onClick={() => setActiveTab('create')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'create'
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Upload className="w-4 h-4 inline mr-2" />
              Create Proof
            </button>
            <button
              onClick={() => setActiveTab('shared')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'shared'
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Share2 className="w-4 h-4 inline mr-2" />
              Shared Proofs ({sharedProofs.length})
            </button>
          </div>
        </div>

        <div className="p-6">
          {activeTab === 'create' && (
            <div className="space-y-6">
              {/* Record Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Record Type *
                </label>
                <select
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                >
                  <option value="FULL_RECORD">📋 Full Medical Record</option>
                  <option value="VITALS_ONLY">💓 Vitals Only (BP, Heart Rate, Blood Sugar)</option>
                  <option value="MEDICATIONS_ONLY">💊 Medications & Allergies Only</option>
                  <option value="DIAGNOSES_ONLY">🩺 Diagnoses Only</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Pre-surgery medical records"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Valid Days */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Valid for (days)
                </label>
                <input
                  type="number"
                  value={validDays}
                  onChange={(e) => setValidDays(Number(e.target.value))}
                  min="1"
                  max="365"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Medical Data Inputs */}
              {(recordType === 'FULL_RECORD' || recordType === 'VITALS_ONLY') && (
                <div className="border border-purple-200 rounded-lg p-4 bg-purple-50">
                  <h3 className="font-semibold text-purple-900 mb-3">Vitals</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Blood Pressure
                      </label>
                      <input
                        type="text"
                        value={bloodPressure}
                        onChange={(e) => setBloodPressure(e.target.value)}
                        placeholder="120/80"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Heart Rate (bpm)
                      </label>
                      <input
                        type="number"
                        value={heartRate}
                        onChange={(e) => setHeartRate(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Blood Sugar (mg/dL)
                      </label>
                      <input
                        type="number"
                        value={bloodSugar}
                        onChange={(e) => setBloodSugar(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              {(recordType === 'FULL_RECORD' || recordType === 'MEDICATIONS_ONLY') && (
                <div className="border border-blue-200 rounded-lg p-4 bg-blue-50">
                  <h3 className="font-semibold text-blue-900 mb-3">Medications & Allergies</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Current Medications (comma-separated)
                      </label>
                      <textarea
                        value={medications}
                        onChange={(e) => setMedications(e.target.value)}
                        placeholder="e.g., Aspirin 100mg, Metformin 500mg"
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Allergies (comma-separated)
                      </label>
                      <textarea
                        value={allergies}
                        onChange={(e) => setAllergies(e.target.value)}
                        placeholder="e.g., Penicillin, Peanuts"
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              {(recordType === 'FULL_RECORD' || recordType === 'DIAGNOSES_ONLY') && (
                <div className="border border-green-200 rounded-lg p-4 bg-green-50">
                  <h3 className="font-semibold text-green-900 mb-3">Diagnoses</h3>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Current Diagnoses (comma-separated)
                    </label>
                    <textarea
                      value={diagnoses}
                      onChange={(e) => setDiagnoses(e.target.value)}
                      placeholder="e.g., Type 2 Diabetes, Hypertension"
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {/* Info Banner */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
                  <div className="text-sm text-amber-800">
                    <p className="font-semibold mb-1">Privacy Guarantee</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>Your medical data is encrypted before leaving your device</li>
                      <li>Only cryptographic commitment and zero-knowledge proof are stored</li>
                      <li>Doctor can verify authenticity without seeing raw data</li>
                      <li>You can revoke access at any time</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Create Button */}
              <button
                onClick={handleCreateProof}
                disabled={isLoading}
                className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                    Creating Proof...
                  </>
                ) : (
                  <>
                    <Lock className="w-5 h-5" />
                    Create Zero-Knowledge Proof
                  </>
                )}
              </button>
            </div>
          )}

          {activeTab === 'shared' && (
            <div className="space-y-6">
              {sharedProofs.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 text-lg font-medium">No shared proofs yet</p>
                  <p className="text-gray-500 text-sm">Create a medical proof to get started</p>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="mt-4 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
                  >
                    Create Proof
                  </button>
                </div>
              ) : (
                sharedProofs.map(proof => (
                  <div key={proof.id} className="border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-bold text-lg text-gray-900">{proof.description}</h3>
                          {getStatusBadge(proof.status)}
                        </div>
                        <p className="text-sm text-gray-600">
                          Type: <span className="font-medium">{proof.recordType.replace(/_/g, ' ')}</span>
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Created: {new Date(proof.createdAt).toLocaleString()} | 
                          Valid until: {new Date(proof.validUntil).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    {/* Commitment */}
                    <div className="bg-gray-50 rounded p-3 mb-3">
                      <p className="text-xs text-gray-600 mb-1">Cryptographic Commitment:</p>
                      <code className="text-xs text-gray-800 font-mono break-all">{proof.commitment}</code>
                    </div>

                    {/* Shared with doctors */}
                    {proof.sharedWith.length > 0 ? (
                      <div className="border-t border-gray-200 pt-3 mt-3">
                        <p className="text-sm font-semibold text-gray-700 mb-2">
                          Shared with {proof.sharedWith.length} doctor(s):
                        </p>
                        <div className="space-y-2">
                          {proof.sharedWith.map((share, idx) => (
                            <div key={idx} className="flex items-center justify-between bg-blue-50 rounded p-2">
                              <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-blue-600" />
                                <div>
                                  <p className="text-sm font-medium text-gray-900">{share.doctorName}</p>
                                  <p className="text-xs text-gray-600">
                                    {share.specialization} | Shared: {new Date(share.sharedAt).toLocaleDateString()}
                                  </p>
                                </div>
                              </div>
                              {getStatusBadge(share.status)}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="border-t border-gray-200 pt-3 mt-3">
                        <p className="text-sm text-gray-600 mb-3">Not shared with any doctor yet</p>
                        
                        {/* Share form */}
                        <div className="space-y-3">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Select Doctor
                            </label>
                            <select
                              value={selectedDoctor}
                              onChange={(e) => setSelectedDoctor(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                            >
                              <option value="">-- Choose a doctor --</option>
                              {doctors.map(doc => (
                                <option key={doc._id} value={doc._id}>
                                  {doc.name} - {doc.specialization}
                                </option>
                              ))}
                            </select>
                          </div>
                          
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Message to Doctor
                            </label>
                            <textarea
                              value={shareMessage}
                              onChange={(e) => setShareMessage(e.target.value)}
                              placeholder="Please review my medical records..."
                              rows={2}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
                            />
                          </div>
                          
                          <button
                            onClick={() => handleShareProof(proof.id)}
                            disabled={!selectedDoctor || isLoading}
                            className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-400 transition-colors flex items-center justify-center gap-2"
                          >
                            <Share2 className="w-4 h-4" />
                            Share with Doctor
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Actions */}
                    {proof.status !== 'REVOKED' && (
                      <div className="border-t border-gray-200 pt-3 mt-3">
                        <button
                          onClick={() => handleRevokeProof(proof.id)}
                          className="text-red-600 hover:text-red-700 text-sm font-medium flex items-center gap-1"
                        >
                          <XCircle className="w-4 h-4" />
                          Revoke Access
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PatientMedicalRecordSharing;
