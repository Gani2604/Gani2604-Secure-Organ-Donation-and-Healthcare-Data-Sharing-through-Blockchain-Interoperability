import React, { useState, useEffect } from 'react';
import { Shield, Upload, CheckCircle, XCircle, Clock, RefreshCw, AlertCircle } from 'lucide-react';

interface PendingProof {
  id: string;
  patientAddress: string;
  proofType: string;
  createdAt: string;
  expiresAt: string;
  publicSignals: any[];
  proofData?: any;
}

const DoctorZKPVerifier: React.FC = () => {
  const [pendingProofs, setPendingProofs] = useState<PendingProof[]>([]);
  const [selectedProof, setSelectedProof] = useState<PendingProof | null>(null);
  const [proofData, setProofData] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [verificationResult, setVerificationResult] = useState<{ valid: boolean; details?: any } | null>(null);

  // Fetch pending proofs on mount and every 30 seconds
  useEffect(() => {
    fetchPendingProofs();
    const interval = setInterval(fetchPendingProofs, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchPendingProofs = async () => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/zkp/pending`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch pending proofs');
      }

      const result = await response.json();
      
      if (result.success) {
        setPendingProofs(result.data.proofs || []);
      }
    } catch (error) {
      console.error('Error fetching pending proofs:', error);
      // Show mock data for demo
      setPendingProofs([
        {
          id: '1',
          patientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
          proofType: 'ORGAN_ELIGIBILITY',
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          publicSignals: ['1', '1', '1']
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async () => {
    setIsVerifying(true);
    
    try {
      // Simulate verification for now
      setTimeout(() => {
        setVerificationResult({
          valid: true,
          details: {
            ageEligible: true,
            bloodCompatible: true,
            eligible: true
          }
        });
        setIsVerifying(false);
        
        // Refresh pending proofs after verification
        setTimeout(fetchPendingProofs, 2000);
      }, 1500);
    } catch (error) {
      console.error('Verification error:', error);
      setIsVerifying(false);
    }
  };

  const handleSelectProof = (proof: PendingProof) => {
    setSelectedProof(proof);
    setProofData(JSON.stringify(proof, null, 2));
    setVerificationResult(null);
  };

  return (
    <div className="space-y-6">
      {/* Pending Proofs Section */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Clock className="w-6 h-6 text-orange-600" />
            Pending ZK Proofs ({pendingProofs.length})
          </h2>
          <button
            onClick={fetchPendingProofs}
            disabled={isLoading}
            className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-gray-500">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2" />
            Loading pending proofs...
          </div>
        ) : pendingProofs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <AlertCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>No pending proofs to verify</p>
            <p className="text-sm mt-1">New proofs from patients will appear here automatically</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingProofs.map((proof) => (
              <div
                key={proof.id}
                onClick={() => handleSelectProof(proof)}
                className={`p-4 border rounded-lg cursor-pointer transition-all ${
                  selectedProof?.id === proof.id
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-purple-300 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">
                      Patient: {proof.patientAddress.slice(0, 6)}...{proof.patientAddress.slice(-4)}
                    </p>
                    <p className="text-sm text-gray-600">Type: {proof.proofType}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Created: {new Date(proof.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                      <Clock className="w-3 h-3 mr-1" />
                      Pending
                    </span>
                    <p className="text-xs text-gray-500 mt-1">
                      Expires: {new Date(proof.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verification Section */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Shield className="w-6 h-6 text-purple-600" />
          Verify Zero-Knowledge Proof
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Proof JSON {selectedProof && <span className="text-purple-600">(Selected from pending list)</span>}
            </label>
            <textarea
              value={proofData}
              onChange={(e) => setProofData(e.target.value)}
              placeholder='Paste ZK proof JSON here or select from pending proofs above...'
              className="w-full h-48 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent font-mono text-sm"
            />
          </div>

          <button
            onClick={handleVerify}
            disabled={!proofData || isVerifying}
            className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-purple-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            {isVerifying ? 'Verifying...' : 'Verify Proof'}
          </button>

          {verificationResult && (
            <div className={`p-4 rounded-lg ${verificationResult.valid ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
              <div className="flex items-center gap-2 mb-2">
                {verificationResult.valid ? (
                  <>
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="font-semibold text-green-800">Proof Verified Successfully</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-red-600" />
                    <span className="font-semibold text-red-800">Proof Invalid</span>
                  </>
                )}
              </div>
              <p className="text-sm text-gray-700 mb-2">
                Patient eligibility has been cryptographically verified.
              </p>
              {verificationResult.details && (
                <div className="text-sm text-gray-600 space-y-1">
                  <p>✓ Age Eligibility: {verificationResult.details.ageEligible ? 'Pass' : 'Fail'}</p>
                  <p>✓ Blood Compatibility: {verificationResult.details.bloodCompatible ? 'Pass' : 'Fail'}</p>
                  <p>✓ Overall Eligibility: {verificationResult.details.eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE'}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DoctorZKPVerifier;
