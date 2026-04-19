/**
 * Doctor Eligibility Verifier Component  
 * Verify patient transplant eligibility using ZKP
 * Doctor Dashboard Component
 * UPDATED: Now supports all organ types with comprehensive verification
 */

import { useState, useEffect } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Shield, Upload, CheckCircle, XCircle, Clock, RefreshCw, 
  AlertCircle, FileText, Search, User, Download, Eye 
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

interface PendingProof {
  id: string;
  patientAddress: string;
  patientName?: string;
  organType?: string;
  proofType: string;
  createdAt: string;
  expiresAt: string;
  publicSignals: any[];
  proofData?: {
    proof: any;
    publicSignals: any[];
  };
  verified?: boolean;
  verifiedAt?: string;
}

interface VerificationResult {
  valid: boolean;
  eligible: boolean;
  privacyNote: string;
}

export function DoctorEligibilityVerifier() {
  const [activeTab, setActiveTab] = useState<'pending' | 'verify-manual' | 'history'>('pending');
  
  // Pending proofs state
  const [pendingProofs, setPendingProofs] = useState<PendingProof[]>([]);
  const [isLoadingProofs, setIsLoadingProofs] = useState(false);
  const [selectedProof, setSelectedProof] = useState<PendingProof | null>(null);
  const [showProofDialog, setShowProofDialog] = useState(false);
  
  // Manual verification state
  const [proofInput, setProofInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isVerifyingManual, setIsVerifyingManual] = useState(false);
  const [verifyingById, setVerifyingById] = useState<Record<string, boolean>>({});
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  
  // History state
  const [verificationHistory, setVerificationHistory] = useState<any[]>([]);
  const [selectedHistoryEntry, setSelectedHistoryEntry] = useState<any | null>(null);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  
  // Patient search state
  const [searchPatientId, setSearchPatientId] = useState('');

  // Fetch pending proofs on mount
  useEffect(() => {
    fetchPendingProofs();
    
    // Load history from localStorage
    const savedHistory = localStorage.getItem('doctor_verification_history');
    if (savedHistory) {
      try {
        const parsed = JSON.parse(savedHistory);
        const migrated = Array.isArray(parsed)
          ? parsed.map((e: any) => {
              const patientAddress = String(e?.patientAddress || '');
              const patientName = String(e?.patientName || '');
              if (patientAddress && (!patientName || patientName.toLowerCase().includes('anonymous'))) {
                return { ...e, patientName: patientAddress };
              }
              return e;
            })
          : parsed;
        setVerificationHistory(migrated);
        localStorage.setItem('doctor_verification_history', JSON.stringify(migrated));
      } catch (e) {
        console.error('Failed to parse verification history');
      }
    }
  }, []);

  // Auto-refresh pending proofs every 30 seconds
  useEffect(() => {
    const interval = setInterval(fetchPendingProofs, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchPendingProofs = async () => {
    setIsLoadingProofs(true);
    try {
      // Try to fetch from API first
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/doctor/zkp/pending`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success) {
        setPendingProofs(response.data.data.proofs || response.data.proofs || []);
      }
    } catch (error: any) {
      console.error('Error fetching pending proofs:', error);
      setPendingProofs([]);
    } finally {
      setIsLoadingProofs(false);
    }
  };

  const verifyProof = async (proof: PendingProof) => {
    const proofKey = String(proof.id);
    setVerifyingById((prev) => ({ ...prev, [proofKey]: true }));
    try {
      // Otherwise, verify via API
      if (!proof.proofData?.proof || !proof.proofData?.publicSignals) {
        toast.error('Missing proof payload. Refresh pending proofs and try again.');
        return;
      }

      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp/verify-eligibility-proof`,
        {
          proofId: proof.id,
          // ZKPService.verifyEligibilityProof expects { proof, publicSignals }
          proof: {
            proof: proof.proofData.proof,
            publicSignals: proof.proofData.publicSignals
          },
          publicInputs: proof.proofData.publicSignals
        },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success && response.data.valid) {
        const eligibleSignal = String(proof.proofData.publicSignals?.[2] ?? '0');
        const result: VerificationResult = {
          valid: true,
          eligible: eligibleSignal === '1',
          privacyNote: 'Only the cryptographic proof validity and final eligibility outcome are revealed. No private patient attributes (age/weight/conditions) are shown.'
        };

        setVerificationResult(result);

        // Add to history
        const historyEntry = {
          id: Date.now().toString(),
          patientAddress: proof.patientAddress,
          patientName: proof.patientAddress,
          organType: proof.organType || 'UNKNOWN',
          proofType: proof.proofType,
          verifiedAt: new Date().toISOString(),
          result: result.eligible ? 'ELIGIBLE' : 'NOT_ELIGIBLE',
          valid: true
        };

        const updatedHistory = [historyEntry, ...verificationHistory.slice(0, 49)]; // Keep last 50
        setVerificationHistory(updatedHistory);
        localStorage.setItem('doctor_verification_history', JSON.stringify(updatedHistory));

        toast.success('Proof verified successfully!');
      } else {
        toast.error('Invalid proof');
        setVerificationResult({
          valid: false,
          eligible: false,
          privacyNote: 'Proof verification failed'
        });
      }
    } catch (error: any) {
      console.error('Verification error:', error);
      toast.error(error.response?.data?.message || 'Verification failed');
    } finally {
      setVerifyingById((prev) => {
        const next = { ...prev };
        delete next[String(proof.id)];
        return next;
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target?.result as string);
          setProofInput(JSON.stringify(json, null, 2));
          toast.success('Proof file loaded');
        } catch (error) {
          toast.error('Invalid JSON file');
        }
      };
      reader.readAsText(file);
    }
  };

  const verifyManualProof = async () => {
    if (!proofInput) {
      toast.error('Please paste or upload a proof');
      return;
    }

  setIsVerifyingManual(true);
    try {
      const proofData = JSON.parse(proofInput);

      // Accept either { proof: { proof, publicSignals } } or { proof, publicSignals }
      const normalizedProof = proofData?.proof?.publicSignals
        ? proofData.proof
        : {
            proof: proofData?.proof,
            publicSignals: proofData?.publicSignals || proofData?.publicInputs
          };

      if (!normalizedProof?.proof || !Array.isArray(normalizedProof?.publicSignals)) {
        toast.error('Invalid proof JSON. Expected fields: proof + publicSignals');
        return;
      }
      
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp/verify-eligibility-proof`,
        {
          proof: normalizedProof,
          publicInputs: normalizedProof.publicSignals
        },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success && response.data.valid) {
        const eligibleSignal = String(normalizedProof.publicSignals?.[2] ?? '0');
        const result: VerificationResult = {
          valid: true,
          eligible: eligibleSignal === '1',
          privacyNote: 'Manual verification completed. Only proof validity and final eligibility outcome are revealed.'
        };

        setVerificationResult(result);
        toast.success('Proof verified successfully!');
      } else {
        toast.error('Invalid proof');
      }
    } catch (error: any) {
      console.error('Manual verification error:', error);
      toast.error('Failed to verify proof. Check format and try again.');
    } finally {
      setIsVerifyingManual(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-cyan-600 flex items-center gap-2">
            <Shield className="w-6 h-6" />
            Patient Eligibility Verifier (ZKP)
          </CardTitle>
          <p className="text-sm text-gray-600 mt-2">
            Verify patient transplant eligibility using Zero-Knowledge Proofs.
            Patient medical data remains private during verification.
          </p>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="pending">
                Pending Proofs {pendingProofs.length > 0 && `(${pendingProofs.length})`}
              </TabsTrigger>
              <TabsTrigger value="verify-manual">Manual Verification</TabsTrigger>
              <TabsTrigger value="history">
                History {verificationHistory.length > 0 && `(${verificationHistory.length})`}
              </TabsTrigger>
            </TabsList>

            {/* Pending Proofs Tab */}
            <TabsContent value="pending" className="space-y-4 mt-6">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-600">
                  {pendingProofs.length} proof{pendingProofs.length !== 1 ? 's' : ''} awaiting verification
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchPendingProofs}
                  disabled={isLoadingProofs}
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${isLoadingProofs ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>

              {pendingProofs.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <Clock className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p>No pending proofs to verify</p>
                  <p className="text-sm mt-1">New proofs will appear here automatically</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingProofs.map(proof => (
                    <Card key={proof.id} className="border-l-4 border-l-orange-500">
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between mb-4">
                          <div>
                            <div className="flex items-center gap-2 mb-2">
                              <User className="w-4 h-4 text-gray-500" />
                              <span className="font-medium">
                                {proof.patientName || proof.patientAddress || 'Unknown Patient'}
                              </span>
                              <Badge variant="warning">Pending</Badge>
                            </div>
                            <div className="text-sm text-gray-600 space-y-1">
                              <p><strong>Proof Type:</strong> {proof.proofType}</p>
                              <p><strong>Submitted:</strong> {proof.createdAt ? new Date(proof.createdAt).toLocaleString() : '-'}</p>
                              <p><strong>Expires:</strong> {proof.expiresAt ? new Date(proof.expiresAt).toLocaleDateString() : '-'}</p>
                              <p><strong>Status:</strong> {proof.verified ? 'Verified' : 'Pending'}</p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              onClick={() => verifyProof(proof)}
                              disabled={Boolean(verifyingById[String(proof.id)])}
                              className="bg-cyan-600 hover:bg-cyan-700"
                            >
                              {verifyingById[String(proof.id)] ? (
                                <span className="flex items-center gap-2">
                                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  Verifying...
                                </span>
                              ) : (
                                <span className="flex items-center gap-2">
                                  <Shield className="w-4 h-4" />
                                  Verify Proof
                                </span>
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => { setSelectedProof(proof); setShowProofDialog(true); }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </div>
                              {/* Proof Details Dialog */}
                              <Dialog open={showProofDialog} onOpenChange={setShowProofDialog} contentClassName="max-w-xl">
                                <DialogContent>
                                  {selectedProof && (
                                    <div>
                                      <h2 className="text-lg font-bold mb-2">Proof Details</h2>
                                      <div className="space-y-2 text-sm">
                                        <p><strong>Patient:</strong> {selectedProof.patientName || selectedProof.patientAddress || 'Unknown'}</p>
                                        <p><strong>Proof Type:</strong> {selectedProof.proofType}</p>
                                        <p><strong>Submitted:</strong> {selectedProof.createdAt ? new Date(selectedProof.createdAt).toLocaleString() : '-'}</p>
                                        <p><strong>Expires:</strong> {selectedProof.expiresAt ? new Date(selectedProof.expiresAt).toLocaleDateString() : '-'}</p>
                                        <p><strong>Status:</strong> {selectedProof.verified ? 'Verified' : 'Pending'}</p>
                                        {selectedProof.publicSignals && selectedProof.publicSignals.length > 0 && (
                                          <div>
                                            <strong>Public Signals:</strong>
                                            <pre className="bg-gray-100 p-2 rounded text-xs max-h-40 overflow-auto">{JSON.stringify(selectedProof.publicSignals, null, 2)}</pre>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </DialogContent>
                              </Dialog>
                        </div>

                        {proof.publicSignals && proof.publicSignals.length > 0 && (
                          <div className="mt-3 p-3 bg-gray-50 rounded text-xs">
                            <div className="font-medium mb-1 text-gray-700">Public Signals (Privacy-Preserving):</div>
                            <div className="text-gray-600 space-y-1">
                              {proof.publicSignals.slice(0, 3).map((signal: any, idx: number) => (
                                <div key={idx}>Signal {idx + 1}: {JSON.stringify(signal)}</div>
                              ))}
                              {proof.publicSignals.length > 3 && (
                                <div>... and {proof.publicSignals.length - 3} more signals</div>
                              )}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Manual Verification Tab */}
            <TabsContent value="verify-manual" className="space-y-4 mt-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="proof-upload">Upload Proof File</Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      id="proof-upload"
                      type="file"
                      accept=".json"
                      onChange={handleFileUpload}
                      className="flex-1"
                    />
                    {selectedFile && (
                      <Button variant="outline" onClick={() => { setSelectedFile(null); setProofInput(''); }}>
                        Clear
                      </Button>
                    )}
                  </div>
                </div>

                <div className="text-center text-gray-500 text-sm">OR</div>

                <div>
                  <Label htmlFor="proof-input">Paste Proof JSON</Label>
                  <textarea
                    id="proof-input"
                    value={proofInput}
                    onChange={(e) => setProofInput(e.target.value)}
                    placeholder='{"proof": {...}, "publicInputs": {...}}'
                    className="w-full h-48 p-3 border border-gray-300 rounded-md font-mono text-xs mt-2"
                  />
                </div>

                <Button
                  onClick={verifyManualProof}
                  disabled={isVerifyingManual || !proofInput}
                  className="w-full bg-cyan-600 hover:bg-cyan-700"
                  size="lg"
                >
                  {isVerifyingManual ? (
                    <span className="flex items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Verifying Proof...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Shield className="w-5 h-5" />
                      Verify Proof
                    </span>
                  )}
                </Button>
              </div>
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history" className="space-y-4 mt-6">
              {verificationHistory.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p>No verification history yet</p>
                  <p className="text-sm mt-1">Verified proofs will appear here</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {verificationHistory.map(entry => (
                    <Card key={entry.id} className="border-l-4 border-l-green-500">
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <User className="w-4 h-4 text-gray-500" />
                              <span className="font-medium">{entry.patientName}</span>
                              {entry.result === 'VERIFIED' || entry.result === 'ELIGIBLE' ? (
                                <Badge className="bg-green-100 text-green-800">Eligible</Badge>
                              ) : (
                                <Badge className="bg-red-100 text-red-800">Not Eligible</Badge>
                              )}
                            </div>
                            <div className="text-sm text-gray-600 space-y-1">
                              <p><strong>Organ:</strong> {entry.organType}</p>
                              <p><strong>Verified:</strong> {new Date(entry.verifiedAt).toLocaleString()}</p>
                              <p><strong>Patient:</strong> {entry.patientAddress.slice(0, 10)}...</p>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => { setSelectedHistoryEntry(entry); setShowHistoryDialog(true); }}
                            title="View verification details"
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* History Details Dialog */}
              <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog} contentClassName="max-w-xl">
                <DialogContent>
                  <h2 className="text-lg font-bold mb-2">Verification Details</h2>
                  {selectedHistoryEntry ? (
                    <div className="space-y-2 text-sm">
                      <p><strong>Patient:</strong> {selectedHistoryEntry.patientName || selectedHistoryEntry.patientAddress || 'Unknown'}</p>
                      {selectedHistoryEntry.organType && <p><strong>Organ:</strong> {selectedHistoryEntry.organType}</p>}
                      {selectedHistoryEntry.proofType && <p><strong>Proof Type:</strong> {selectedHistoryEntry.proofType}</p>}
                      {selectedHistoryEntry.verifiedAt && <p><strong>Verified:</strong> {new Date(selectedHistoryEntry.verifiedAt).toLocaleString()}</p>}
                      {selectedHistoryEntry.result && <p><strong>Result:</strong> {selectedHistoryEntry.result}</p>}
                      {selectedHistoryEntry.patientAddress && (
                        <p className="text-xs font-mono text-gray-600">Wallet: {selectedHistoryEntry.patientAddress}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-600">No history entry selected.</p>
                  )}
                </DialogContent>
              </Dialog>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Verification Result */}
      {verificationResult && (
        <Card className={verificationResult.eligible ? 'border-green-500' : verificationResult.valid ? 'border-red-500' : 'border-gray-500'}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {verificationResult.valid ? (
                verificationResult.eligible ? (
                  <>
                    <CheckCircle className="w-6 h-6 text-green-600" />
                    <span className="text-green-600">Patient is Eligible</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-6 h-6 text-red-600" />
                    <span className="text-red-600">Patient is Not Eligible</span>
                  </>
                )
              ) : (
                <>
                  <AlertCircle className="w-6 h-6 text-gray-600" />
                  <span className="text-gray-600">Invalid Proof</span>
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Privacy Note */}
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Shield className="w-5 h-5 text-purple-600 mt-0.5" />
                <div className="text-sm text-purple-900">
                  <strong className="block mb-1">Privacy Protected by ZKP</strong>
                  <p>{verificationResult.privacyNote}</p>
                </div>
              </div>
            </div>

            {/* Recommendation */}
            {verificationResult.valid && (
              <div className={`p-4 rounded-lg ${
                verificationResult.eligible
                  ? 'bg-green-50 border border-green-200'
                  : 'bg-red-50 border border-red-200'
              }`}>
                <div className="font-medium">
                  Clinical Recommendation:
                </div>
                <div className="text-sm mt-1">
                  {verificationResult.eligible
                    ? 'Proof indicates the patient is eligible. Proceed with standard clinical workflow and any required off-chain evaluation.'
                    : 'Proof indicates the patient is not eligible. Consider alternative clinical actions or request additional evaluation.'}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Info Box */}
      <Card className="bg-gradient-to-r from-blue-50 to-cyan-50 border-blue-200">
        <CardContent className="pt-6">
          <h3 className="font-semibold text-blue-900 mb-2">🔐 ZKP Verification Benefits</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• Verify patient eligibility without accessing full medical records</li>
            <li>• HIPAA-compliant privacy-preserving verification</li>
            <li>• Cryptographically proven - cannot be forged</li>
            <li>• Instant verification (no need to request records from other hospitals)</li>
            <li>• Supports cross-hospital verification seamlessly</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export default DoctorEligibilityVerifier;
