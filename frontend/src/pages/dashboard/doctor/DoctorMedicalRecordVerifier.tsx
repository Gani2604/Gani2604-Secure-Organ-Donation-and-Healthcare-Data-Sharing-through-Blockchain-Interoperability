import React, { useState, useEffect } from 'react';
import { Eye, CheckCircle, XCircle, Clock, FileText, User, Lock, Shield, AlertCircle } from 'lucide-react';
import axios from 'axios';
import { toast } from 'react-hot-toast';

/**
 * Situation 2: Doctor receives and verifies patient medical records (ZKP)
 * Doctor views shared proofs and verifies without seeing raw data
 */

interface ReceivedProof {
  id: string;
  patientName: string;
  patientEmail: string;
  recordType: string;
  description: string;
  sharedAt: string;
  status: string;
  message: string;
  commitment: string;
  merkleRoot: string;
  validUntil: string;
  fieldsIncluded: string[];
  hasVerified: boolean;
}

interface VerificationResult {
  valid: boolean;
  patientName: string;
  recordType: string;
  verifiedAt: string;
  details: {
    commitment: string;
    merkleRoot: string;
    fieldsIncluded: string[];
    confidence: number;
    privacyNote: string;
  };
}

const DoctorMedicalRecordVerifier: React.FC = () => {
  const [receivedProofs, setReceivedProofs] = useState<ReceivedProof[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [verifyingProofId, setVerifyingProofId] = useState<string>('');
  const [verificationNotes, setVerificationNotes] = useState<string>('');

  useEffect(() => {
    fetchReceivedProofs();
  }, []);

  const fetchReceivedProofs = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp-patient-doctor/doctor/received-proofs`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReceivedProofs(response.data.proofs || []);
    } catch (error: any) {
      console.error('Error fetching proofs:', error);
      toast.error('Failed to fetch received proofs');
    }
  };

  const handleAcknowledge = async (proofId: string) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp-patient-doctor/doctor/acknowledge-proof/${proofId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Proof acknowledged');
      fetchReceivedProofs();
    } catch (error: any) {
      console.error('Error acknowledging:', error);
      toast.error('Failed to acknowledge proof');
    }
  };

  const handleVerify = async (proof: ReceivedProof) => {
    setIsLoading(true);
    setVerifyingProofId(proof.id);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp-patient-doctor/doctor/verify-medical-proof`,
        {
          proofId: proof.id,
          verificationNotes
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setVerificationResult(response.data);
        toast.success('Medical proof verified successfully!');
        fetchReceivedProofs();
      }
    } catch (error: any) {
      console.error('Error verifying:', error);
      toast.error(error.response?.data?.error || 'Failed to verify proof');
    } finally {
      setIsLoading(false);
      setVerifyingProofId('');
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string; icon: any }> = {
      PENDING: { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: Clock },
      ACKNOWLEDGED: { bg: 'bg-blue-100', text: 'text-blue-700', icon: Eye },
      VERIFIED: { bg: 'bg-green-100', text: 'text-green-700', icon: CheckCircle },
      REVOKED: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle }
    };

    const badge = badges[status] || badges.PENDING;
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
          <Shield className="w-8 h-8 text-indigo-600" />
          <h1 className="text-2xl font-bold text-gray-900">
            Patient Medical Records - ZKP Verification
          </h1>
        </div>
        <p className="text-gray-600">
          Review and verify patient medical records shared with you using zero-knowledge proofs. 
          Verify authenticity without accessing raw sensitive data.
        </p>
      </div>

      {/* Received Proofs */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-gray-600" />
          Received Medical Proofs ({receivedProofs.length})
        </h2>

        {receivedProofs.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg font-medium">No medical proofs received yet</p>
            <p className="text-gray-500 text-sm">Patients can share their medical records with you securely</p>
          </div>
        ) : (
          <div className="space-y-4">
            {receivedProofs.map(proof => (
              <div key={proof.id} className="border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow">
                {/* Patient Info */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="bg-indigo-100 rounded-full p-2">
                      <User className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-gray-900">{proof.patientName}</h3>
                      <p className="text-sm text-gray-600">{proof.patientEmail}</p>
                    </div>
                  </div>
                  {getStatusBadge(proof.status)}
                </div>

                {/* Proof Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                  <div className="bg-purple-50 rounded p-3">
                    <p className="text-xs text-purple-700 font-medium mb-1">Record Type</p>
                    <p className="text-sm font-semibold text-gray-900">
                      {proof.recordType.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <div className="bg-blue-50 rounded p-3">
                    <p className="text-xs text-blue-700 font-medium mb-1">Shared On</p>
                    <p className="text-sm font-semibold text-gray-900">
                      {new Date(proof.sharedAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Description & Message */}
                <div className="bg-gray-50 rounded p-3 mb-3">
                  <p className="text-sm text-gray-700 mb-2">
                    <span className="font-medium">Description:</span> {proof.description}
                  </p>
                  {proof.message && (
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">Patient's Message:</span> {proof.message}
                    </p>
                  )}
                </div>

                {/* ZKP Details */}
                <div className="border-t border-gray-200 pt-3 mb-3">
                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <p className="text-xs text-gray-600 mb-1">Cryptographic Commitment:</p>
                      <code className="text-xs text-gray-800 font-mono bg-gray-100 p-2 rounded block break-all">
                        {proof.commitment}
                      </code>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600 mb-1">Merkle Root:</p>
                      <code className="text-xs text-gray-800 font-mono bg-gray-100 p-2 rounded block break-all">
                        {proof.merkleRoot}
                      </code>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600 mb-1">Fields Included:</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {proof.fieldsIncluded.map((field, idx) => (
                          <span key={idx} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                            {field}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">
                        Valid Until: <span className="font-medium">{new Date(proof.validUntil).toLocaleDateString()}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Verification Notes Input */}
                {proof.status === 'PENDING' || proof.status === 'ACKNOWLEDGED' ? (
                  <div className="border-t border-gray-200 pt-3">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Verification Notes (Optional)
                    </label>
                    <textarea
                      value={verifyingProofId === proof.id ? verificationNotes : ''}
                      onChange={(e) => {
                        setVerifyingProofId(proof.id);
                        setVerificationNotes(e.target.value);
                      }}
                      placeholder="Add notes about this verification..."
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
                    />
                  </div>
                ) : null}

                {/* Actions */}
                <div className="flex gap-2 mt-3">
                  {proof.status === 'PENDING' && (
                    <button
                      onClick={() => handleAcknowledge(proof.id)}
                      className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      Acknowledge Receipt
                    </button>
                  )}
                  
                  {(proof.status === 'PENDING' || proof.status === 'ACKNOWLEDGED') && !proof.hasVerified && (
                    <button
                      onClick={() => handleVerify(proof)}
                      disabled={isLoading && verifyingProofId === proof.id}
                      className="flex-1 bg-green-600 text-white py-2 rounded-lg font-medium hover:bg-green-700 disabled:bg-gray-400 transition-colors flex items-center justify-center gap-2"
                    >
                      {isLoading && verifyingProofId === proof.id ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          Verify Proof
                        </>
                      )}
                    </button>
                  )}

                  {proof.hasVerified && (
                    <div className="flex-1 bg-green-100 text-green-700 py-2 rounded-lg font-medium flex items-center justify-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      Already Verified
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verification Result Modal */}
      {verificationResult && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                {verificationResult.valid ? (
                  <CheckCircle className="w-7 h-7 text-green-600" />
                ) : (
                  <XCircle className="w-7 h-7 text-red-600" />
                )}
                Verification Result
              </h2>
              <button
                onClick={() => setVerificationResult(null)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              {/* Status */}
              <div className={`rounded-lg p-4 ${verificationResult.valid ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <p className={`text-lg font-bold ${verificationResult.valid ? 'text-green-900' : 'text-red-900'}`}>
                  {verificationResult.valid ? '✓ Proof is Valid' : '✗ Proof is Invalid'}
                </p>
                <p className={`text-sm ${verificationResult.valid ? 'text-green-700' : 'text-red-700'}`}>
                  Patient: {verificationResult.patientName} | Record Type: {verificationResult.recordType}
                </p>
              </div>

              {/* Details */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div>
                  <p className="text-sm font-medium text-gray-700">Confidence Score</p>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full"
                        style={{ width: `${verificationResult.details.confidence}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold text-gray-900">
                      {verificationResult.details.confidence}%
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">Fields Verified:</p>
                  <div className="flex flex-wrap gap-1">
                    {verificationResult.details.fieldsIncluded.map((field, idx) => (
                      <span key={idx} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                        {field}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded p-3 mt-3">
                  <div className="flex items-start gap-2">
                    <Lock className="w-4 h-4 text-amber-600 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-amber-900">Privacy Protected</p>
                      <p className="text-xs text-amber-800 mt-1">
                        {verificationResult.details.privacyNote}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Close Button */}
              <button
                onClick={() => setVerificationResult(null)}
                className="w-full bg-indigo-600 text-white py-2 rounded-lg font-medium hover:bg-indigo-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorMedicalRecordVerifier;
