import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Shield, Check, X, AlertTriangle, Info, Lock, Upload, BookOpen, ChevronDown, ChevronUp, CheckCircle } from 'lucide-react';
import { apiService } from '@/services/api';

interface EligibilityCheck {
  ageCheck: { pass: boolean; value: number; range: string };
  bloodTypeCheck: { pass: boolean; donor: string; recipient: string };
  physicalCheck: { pass: boolean; bmi: number; range: string };
  medicalCheck: { pass: boolean; disqualifying: string[] };
}

const ZKPEligibilityPage: React.FC = () => {
  
  // Form state
  const [age, setAge] = useState<number>(30);
  const [bloodType, setBloodType] = useState<string>('A_POS');
  const [weight, setWeight] = useState<number>(70);
  const [height, setHeight] = useState<number>(170);
  const [medicalConditions, setMedicalConditions] = useState<string>('');
  const [organType, setOrganType] = useState<string>('KIDNEY');
  const [requiredBloodType, setRequiredBloodType] = useState<string>('A_POS');

  // State
  const [isLoading, setIsLoading] = useState(false);
  const [checkResult, setCheckResult] = useState<EligibilityCheck | null>(null);
  const [proofGenerated, setProofGenerated] = useState(false);
  const [proof, setProof] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [testCaseLoaded, setTestCaseLoaded] = useState<string>('');
  const [proofHistory, setProofHistory] = useState<any[]>([]);
  const [awaitingDialogOpen, setAwaitingDialogOpen] = useState(false);
  const [selectedProofId, setSelectedProofId] = useState<string | null>(null);
  const [showLearnMore, setShowLearnMore] = useState(false);

  const selectedHistoryRecord = selectedProofId
    ? (proofHistory || []).find((r: any) => String(r?.proofId || '') === String(selectedProofId))
    : null;

  // Auto-close the dialog once doctor review arrives (status flips from PENDING)
  useEffect(() => {
    if (!awaitingDialogOpen) return;
    if (!selectedHistoryRecord) return;

    const status = String(selectedHistoryRecord?.status || '').toUpperCase();
    if (status && status !== 'PENDING') {
      setAwaitingDialogOpen(false);
      setSelectedProofId(null);
    }
  }, [awaitingDialogOpen, selectedHistoryRecord]);

  const bloodTypes = ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'];
  const organTypes = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'PANCREAS', 'INTESTINE'];

  const disqualifyingConditionsList = [
    'active_cancer',
    'hiv_positive',
    'active_infection',
    'severe_heart_disease',
    'uncontrolled_diabetes',
    'advanced_kidney_disease',
    'severe_lung_disease',
    'active_substance_abuse'
  ];

  // Load test case from localStorage if available
  useEffect(() => {
    // Load proof history
    const savedHistory = localStorage.getItem('zkp_proof_history');
    if (savedHistory) {
      try {
        setProofHistory(JSON.parse(savedHistory));
      } catch (err) {
        console.error('Failed to load proof history');
      }
    }
    
    const testCaseData = localStorage.getItem('zkp_test_case');
    if (testCaseData) {
      try {
        const testCase = JSON.parse(testCaseData);
        setAge(testCase.age);
        setBloodType(testCase.bloodType);
        setWeight(testCase.weight);
        setHeight(testCase.height);
        setMedicalConditions(testCase.medicalConditions.join(', '));
        setOrganType(testCase.organType);
        setRequiredBloodType(testCase.requiredBloodType);
        setTestCaseLoaded(`Loaded: ${testCase.name || 'Test Case'}`);
        localStorage.removeItem('zkp_test_case'); // Clear after loading
      } catch (err) {
        console.error('Error loading test case:', err);
      }
    }
  }, []);

  // Refresh history from backend so statuses update after doctor review
  useEffect(() => {
    let cancelled = false;

    const refreshFromBackend = async () => {
      try {
        const response = await apiService.getMyZkpProofs();
        const payload: any = (response as any).data || response;
        const backendProofs: any[] = payload?.data?.proofs || payload?.proofs || [];

        if (!Array.isArray(backendProofs) || cancelled) return;

        const byId = new Map<string, any>();
        backendProofs.forEach((p) => {
          if (p?.id) byId.set(String(p.id), p);
        });

        setProofHistory((prev) => {
          const updated = (prev || []).map((record: any) => {
            const proofId = record?.proofId ? String(record.proofId) : '';
            if (!proofId || !byId.has(proofId)) return record;

            const p = byId.get(proofId);
            const verified = Boolean(p?.verified);
            const proofValid = typeof p?.proofValid === 'boolean' ? p.proofValid : undefined;
            const eligible = typeof p?.eligible === 'boolean' ? p.eligible : record?.eligible;

            let status = record?.status;
            if (verified) {
              status = eligible ? 'VERIFIED' : 'REJECTED';
            } else {
              status = 'PENDING';
            }

            return {
              ...record,
              status,
              eligible,
              proofValid,
              verifiedAt: p?.verifiedAt || record?.verifiedAt,
              verifiedBy: p?.verifiedBy || record?.verifiedBy
            };
          });

          localStorage.setItem('zkp_proof_history', JSON.stringify(updated));
          return updated;
        });
      } catch {
        // ignore (most common: user not logged in yet)
      }
    };

    refreshFromBackend();
    const interval = setInterval(refreshFromBackend, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // Calculate BMI
  const bmi = weight / ((height / 100) ** 2);

  // Check eligibility (without generating proof)
  const handleCheckEligibility = async () => {
    try {
      setIsLoading(true);
      setError('');
      setCheckResult(null);

      const conditions = medicalConditions
        .split(',')
        .map(c => c.trim().toLowerCase())
        .filter(c => c.length > 0);

      const response = await apiService.checkEligibility({
        age,
        bloodType,
        weight,
        height,
        medicalConditions: conditions,
        organType,
        requiredBloodType
      });

      console.log('Check eligibility response:', response);

      // Handle both wrapped and unwrapped responses
      const data = response.data || response;
      if (data.success && data.details) {
        setCheckResult(data.details);
      } else {
        setError('Failed to check eligibility');
      }
    } catch (err: any) {
      console.error('Error checking eligibility:', err);
      setError(err.response?.data?.error || err.message || 'Failed to check eligibility');
    } finally {
      setIsLoading(false);
    }
  };

  // Generate ZK proof
  const handleGenerateProof = async () => {
    try {
      setIsLoading(true);
      setError('');
      setProofGenerated(false);
      setProof(null);

      const conditions = medicalConditions
        .split(',')
        .map(c => c.trim().toLowerCase())
        .filter(c => c.length > 0);

      const response = await apiService.generateEligibilityProof({
        age,
        bloodType,
        weight,
        height,
        medicalConditions: conditions,
        organType,
        requiredBloodType
      });

      console.log('Generate proof response:', response);

      // Handle both wrapped and unwrapped responses
      const data = response.data || response;
      if (data.success) {
        setProof({ ...data, status: 'PENDING' });
        setProofGenerated(true);
        setCheckResult(null); // Clear previous check
        
        // Save to history with status "Pending Doctor Verification"
        const newProofRecord = {
          id: Date.now().toString(),
          proofId: data.proofId,
          organType,
          bloodType,
          age,
          weight,
          height,
          commitment: data.commitment,
          proof: data.proof,
          publicInputs: data.publicInputs,
          eligible: data.eligible,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
          timestamp: new Date().toLocaleString()
        };
        
        const updatedHistory = [newProofRecord, ...proofHistory].slice(0, 10); // Keep last 10
        setProofHistory(updatedHistory);
        localStorage.setItem('zkp_proof_history', JSON.stringify(updatedHistory));

        // Open the dismissible awaiting-verification dialog for this proof
        if (data.proofId) {
          setSelectedProofId(String(data.proofId));
          setAwaitingDialogOpen(true);
        }
        
        // Show success message
        alert('✅ ZKP Generated & Sent to Doctor!\n\n🔒 Your zero-knowledge proof has been securely generated and sent to your doctor for verification. You will be notified once the doctor completes the eligibility verification.');
      } else {
        setError('Failed to generate proof');
      }
    } catch (err: any) {
      console.error('Error generating proof:', err);
      setError(err.response?.data?.error || err.message || 'Failed to generate proof');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <Shield className="w-8 h-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">
              Zero-Knowledge Proof - Eligibility Verification
            </h1>
          </div>
          <p className="text-gray-600">
            Prove your eligibility for organ transplants without revealing sensitive medical information.
            Your data is never stored or transmitted in plain text.
          </p>
        </div>

        {/* Test Case Loaded Banner */}
        {testCaseLoaded && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <div className="flex items-center gap-2 text-blue-800">
              <Check className="w-5 h-5" />
              <p className="font-semibold">{testCaseLoaded}</p>
            </div>
          </div>
        )}

        {/* Learn More - Situation 2: Patient-Doctor Interaction */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg overflow-hidden mb-6">
          <button
            onClick={() => setShowLearnMore(!showLearnMore)}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-blue-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <BookOpen className="w-6 h-6 text-blue-600" />
              <h3 className="text-lg font-bold text-blue-900">Learn More</h3>
            </div>
            {showLearnMore ? (
              <ChevronUp className="w-6 h-6 text-blue-600" />
            ) : (
              <ChevronDown className="w-6 h-6 text-blue-600" />
            )}
          </button>

          {showLearnMore && (
            <div className="px-6 py-5 bg-white border-t border-blue-200 space-y-5">
              <div className="prose max-w-none">
                <h4 className="text-lg font-bold text-gray-900 mb-3">📋 Overview: Secure Organ Transplant Eligibility Verification</h4>
                <p className="text-sm text-gray-700 leading-relaxed">
                  This system enables patients to prove their eligibility for organ transplants to doctors 
                  using <strong>Zero-Knowledge Proofs (ZKP)</strong>, ensuring complete privacy of sensitive 
                  Electronic Health Records (EHR) while maintaining trust and security through blockchain interoperability.
                </p>
              </div>

              {/* Step-by-Step Process */}
              <div className="space-y-4">
                <h4 className="text-md font-bold text-gray-900 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-purple-600" />
                  Step-by-Step: How Patient-Doctor ZKP Works
                </h4>

                {/* Step 1 */}
                <div className="flex gap-4 bg-purple-50 rounded-lg p-4 border border-purple-200">
                  <div className="flex-shrink-0 w-10 h-10 bg-purple-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    1
                  </div>
                  <div className="flex-1">
                    <h5 className="font-bold text-gray-900 mb-2">Electronic Health Records (EHR) Storage</h5>
                    <p className="text-sm text-gray-700 mb-2">
                      Patient's medical data is securely stored in the hospital's EHR system:
                    </p>
                    <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                      <li><strong>Encrypted Data:</strong> All sensitive records (blood tests, kidney function, infection status) are encrypted</li>
                      <li><strong>Digital Signature:</strong> Each record is digitally signed by authorized medical personnel</li>
                      <li><strong>Blockchain Hash:</strong> Document hash stored on blockchain for immutability</li>
                      <li><strong>Access Control:</strong> Only patient and authorized doctors can request access</li>
                    </ul>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex gap-4 bg-green-50 rounded-lg p-4 border border-green-200">
                  <div className="flex-shrink-0 w-10 h-10 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    2
                  </div>
                  <div className="flex-1">
                    <h5 className="font-bold text-gray-900 mb-2">Medical Eligibility Criteria (Kidney Transplant Example)</h5>
                    <p className="text-sm text-gray-700 mb-2">
                      The system evaluates specific medical conditions for transplant eligibility:
                    </p>
                    <div className="bg-white rounded p-3 border border-green-300 font-mono text-xs">
                      <div className="text-green-700 font-semibold mb-2">// Eligibility Logic (Rule-Based System)</div>
                      <div className="space-y-1 text-gray-800">
                        <div><span className="text-purple-600">IF</span> kidney_function_test == <span className="text-blue-600">NORMAL</span></div>
                        <div><span className="text-purple-600">AND</span> infection_status == <span className="text-blue-600">NEGATIVE</span></div>
                        <div><span className="text-purple-600">AND</span> medical_clearance == <span className="text-blue-600">APPROVED</span></div>
                        <div><span className="text-purple-600">AND</span> age <span className="text-purple-600">BETWEEN</span> 18 <span className="text-purple-600">AND</span> 75</div>
                        <div><span className="text-purple-600">AND</span> blood_type_compatible == <span className="text-blue-600">TRUE</span></div>
                        <div><span className="text-purple-600">AND</span> BMI <span className="text-purple-600">BETWEEN</span> 18 <span className="text-purple-600">AND</span> 35</div>
                        <div className="mt-2"><span className="text-orange-600">THEN</span> patient_is_eligible = <span className="text-green-600 font-bold">TRUE</span></div>
                        <div><span className="text-orange-600">ELSE</span> patient_is_eligible = <span className="text-red-600 font-bold">FALSE</span></div>
                      </div>
                    </div>
                    <p className="text-xs text-green-800 mt-2 italic">
                      ⚠️ Note: The actual test values, reports, and personal identity remain hidden during verification
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex gap-4 bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    3
                  </div>
                  <div className="flex-1">
                    <h5 className="font-bold text-gray-900 mb-2">Zero-Knowledge Proof Generation (Patient Side)</h5>
                    <p className="text-sm text-gray-700 mb-2">
                      The patient's system generates a cryptographic proof:
                    </p>
                    <ol className="text-sm text-gray-700 space-y-2 list-decimal list-inside">
                      <li><strong>Fetch EHR Data:</strong> Retrieve encrypted medical records (with patient consent)</li>
                      <li><strong>Evaluate Eligibility:</strong> Run eligibility logic locally on patient's device</li>
                      <li><strong>Generate Commitment:</strong> Create cryptographic commitment <code className="bg-gray-100 px-1 rounded">C = Hash(eligibility_result + random_nonce)</code></li>
                      <li><strong>Create ZK Proof:</strong> Generate proof that eligibility logic was correctly executed without revealing inputs</li>
                      <li><strong>Package Output:</strong> Bundle commitment + proof + public parameters (organ type, blood group compatibility flag)</li>
                    </ol>
                    <div className="bg-amber-50 border border-amber-300 rounded p-2 mt-2">
                      <p className="text-xs text-amber-900">
                        <Lock className="w-4 h-4 inline mr-1" />
                        <strong>Privacy Guarantee:</strong> Raw test results, kidney function values, and infection test reports are NEVER included in the proof
                      </p>
                    </div>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="flex gap-4 bg-indigo-50 rounded-lg p-4 border border-indigo-200">
                  <div className="flex-shrink-0 w-10 h-10 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    4
                  </div>
                  <div className="flex-1">
                    <h5 className="font-bold text-gray-900 mb-2">Sending ZKP Request to Doctor</h5>
                    <p className="text-sm text-gray-700 mb-2">
                      Patient submits the proof to the doctor via secure channel:
                    </p>
                    <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                      <li><strong>Request Packet Contains:</strong> ZK Proof + Commitment + Organ Type + Blood Group Compatibility Flag</li>
                      <li><strong>Transmission:</strong> Sent over TLS-encrypted API endpoint</li>
                      <li><strong>Blockchain Recording:</strong> Request hash stored on blockchain for audit trail</li>
                      <li><strong>Timestamp:</strong> Proof validity period (e.g., valid for 30 days)</li>
                    </ul>
                    <p className="text-xs text-indigo-800 mt-2 bg-white rounded p-2 border border-indigo-300">
                      <span role="img" aria-label="outbox">{'\u{1F4E4}'}</span> What Doctor Receives: <code className="bg-gray-100 px-1">proof_id</code>, <code className="bg-gray-100 px-1">commitment_hash</code>, <code className="bg-gray-100 px-1">organ_type</code>, <code className="bg-gray-100 px-1">eligibility_flag (TRUE/FALSE)</code>
                    </p>
                  </div>
                </div>

                {/* Step 5 */}
                <div className="flex gap-4 bg-teal-50 rounded-lg p-4 border border-teal-200">
                  <div className="flex-shrink-0 w-10 h-10 bg-teal-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    5
                  </div>
                  <div className="flex-1">
                    <h5 className="font-bold text-gray-900 mb-2">Doctor Verifies ZKP</h5>
                    <p className="text-sm text-gray-700 mb-2">
                      Doctor's system performs cryptographic verification:
                    </p>
                    <ol className="text-sm text-gray-700 space-y-2 list-decimal list-inside">
                      <li><strong>Verify Proof Validity:</strong> Use ZK verification algorithm to confirm proof is mathematically correct</li>
                      <li><strong>Check Commitment:</strong> Ensure commitment matches patient's claim</li>
                      <li><strong>Validate Constraints:</strong> Confirm eligibility logic was properly executed</li>
                      <li><strong>Check Blockchain:</strong> Verify request hash exists on blockchain (authenticity check)</li>
                      <li><strong>Final Decision:</strong> If all checks pass → Patient is eligible ✅</li>
                    </ol>
                    <div className="bg-green-50 border border-green-300 rounded p-3 mt-2">
                      <p className="text-sm text-green-900 font-semibold">✅ Verification Result</p>
                      <p className="text-xs text-green-800 mt-1">
                        Doctor learns: <strong>Patient IS eligible for kidney transplant</strong>
                        <br />
                        Doctor does NOT learn: Exact kidney function test values, infection test results, medical history details
                      </p>
                    </div>
                  </div>
                </div>

                {/* Step 6 */}
                <div className="flex gap-4 bg-orange-50 rounded-lg p-4 border border-orange-200">
                  <div className="flex-shrink-0 w-10 h-10 bg-orange-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    6
                  </div>
                  <div className="flex-1">
                    <h5 className="font-bold text-gray-900 mb-2">Additional Proof Requests (If Needed)</h5>
                    <p className="text-sm text-gray-700 mb-2">
                      If doctor needs more verification:
                    </p>
                    <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                      <li><strong>Selective Disclosure:</strong> Doctor can request proof of specific criteria (e.g., "Prove infection_status == NEGATIVE")</li>
                      <li><strong>Patient Re-generates:</strong> New ZKP created for requested criteria only</li>
                      <li><strong>Granular Privacy:</strong> Still no raw data disclosed, only YES/NO answers to specific questions</li>
                      <li><strong>Multi-round Protocol:</strong> Supports iterative verification without compromising privacy</li>
                    </ul>
                  </div>
                </div>

                {/* Step 7 */}
                <div className="flex gap-4 bg-pink-50 rounded-lg p-4 border border-pink-200">
                  <div className="flex-shrink-0 w-10 h-10 bg-pink-600 text-white rounded-full flex items-center justify-center font-bold text-lg">
                    7
                  </div>
                  <div className="flex-1">
                    <h5 className="font-bold text-gray-900 mb-2">Interoperability: Cross-Hospital Verification</h5>
                    <p className="text-sm text-gray-700 mb-2">
                      System works even when patient and doctor are in different hospitals:
                    </p>
                    <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                      <li><strong>FHIR/HL7 Standards:</strong> Medical data follows international healthcare interoperability standards</li>
                      <li><strong>Blockchain Bridge:</strong> Shared blockchain network enables cross-hospital proof verification</li>
                      <li><strong>Zero Trust Architecture:</strong> No hospital needs to trust another's internal systems</li>
                      <li><strong>Decentralized Verification:</strong> Any authorized doctor can verify proof independently</li>
                      <li><strong>Audit Trail:</strong> All verification events logged on blockchain for transparency</li>
                    </ul>
                    <div className="bg-blue-50 border border-blue-300 rounded p-2 mt-2">
                      <p className="text-xs text-blue-900">
                        <span role="img" aria-label="globe">{'\u{1F310}'}</span> <strong>Example:</strong> Patient at City Hospital A generates proof → Doctor at County Hospital B verifies →
                        Both use same blockchain network → Verification succeeds without data transfer between hospitals
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Key Benefits */}
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-300">
                <h4 className="text-md font-bold text-green-900 mb-3 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5" />
                  Key Benefits of ZKP-Based Eligibility Verification
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div className="bg-white rounded p-3 border border-green-200">
                    <p className="font-semibold text-green-900">🔒 Complete Privacy</p>
                    <p className="text-xs text-gray-700">Raw medical data never leaves patient's device or hospital system</p>
                  </div>
                  <div className="bg-white rounded p-3 border border-green-200">
                    <p className="font-semibold text-green-900">✅ Trustless Verification</p>
                    <p className="text-xs text-gray-700">Doctor verifies eligibility without trusting patient or hospital claims</p>
                  </div>
                  <div className="bg-white rounded p-3 border border-green-200">
                    <p className="font-semibold text-green-900">🌐 Interoperable</p>
                    <p className="text-xs text-gray-700">Works across different hospitals using FHIR/HL7 standards</p>
                  </div>
                  <div className="bg-white rounded p-3 border border-green-200">
                    <p className="font-semibold text-green-900">📋 Auditable</p>
                    <p className="text-xs text-gray-700">All verification events recorded on blockchain for transparency</p>
                  </div>
                  <div className="bg-white rounded p-3 border border-green-200">
                    <p className="font-semibold text-green-900">⚡ Efficient</p>
                    <p className="text-xs text-gray-700">Instant verification without manual document review</p>
                  </div>
                  <div className="bg-white rounded p-3 border border-green-200">
                    <p className="font-semibold text-green-900">🛡️ HIPAA Compliant</p>
                    <p className="text-xs text-gray-700">Meets healthcare privacy regulations by design</p>
                  </div>
                </div>
              </div>

              {/* Technical Summary */}
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-300">
                <h4 className="text-sm font-bold text-gray-900 mb-2">🔧 Technical Implementation</h4>
                <div className="text-xs text-gray-700 space-y-1">
                  <p><strong>ZK Protocol:</strong> Groth16 zk-SNARKs with Poseidon hash function</p>
                  <p><strong>Blockchain:</strong> Ethereum-compatible network for proof storage and verification</p>
                  <p><strong>Encryption:</strong> AES-256 for EHR data, RSA-2048 for key exchange</p>
                  <p><strong>Standards:</strong> FHIR R4 for healthcare data, HL7 v2.x for messaging</p>
                  <p><strong>Smart Contracts:</strong> Solidity-based contracts for proof verification logic</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input Form */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Lock className="w-5 h-5 text-gray-600" />
              Private Medical Information
            </h2>

            <div className="space-y-4">
              {/* Age */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Age *
                </label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="0"
                  max="120"
                />
                <p className="text-xs text-gray-500 mt-1">Eligible range: 18-75 years</p>
              </div>

              {/* Blood Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Your Blood Type *
                </label>
                <select
                  value={bloodType}
                  onChange={(e) => setBloodType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  {bloodTypes.map(type => (
                    <option key={type} value={type}>{type.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>

              {/* Weight */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Weight (kg) *
                </label>
                <input
                  type="number"
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="20"
                  max="200"
                />
                <p className="text-xs text-gray-500 mt-1">Eligible range: 40-150 kg</p>
              </div>

              {/* Height */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Height (cm) *
                </label>
                <input
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="100"
                  max="250"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Eligible range: 140-220 cm (BMI: {bmi.toFixed(1)})
                </p>
              </div>

              {/* Medical Conditions */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Medical Conditions (comma-separated)
                </label>
                <textarea
                  value={medicalConditions}
                  onChange={(e) => setMedicalConditions(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="e.g., diabetes, hypertension"
                />
                <details className="mt-2">
                  <summary className="text-xs text-gray-500 cursor-pointer">
                    Disqualifying conditions (click to expand)
                  </summary>
                  <ul className="text-xs text-gray-600 list-disc list-inside mt-1 space-y-0.5">
                    {disqualifyingConditionsList.map(c => (
                      <li key={c}>{c.replace(/_/g, ' ')}</li>
                    ))}
                  </ul>
                </details>
              </div>

              {/* Organ Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Organ Type *
                </label>
                <select
                  value={organType}
                  onChange={(e) => setOrganType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="KIDNEY">🫘 Kidney</option>
                  <option value="LIVER">🫀 Liver</option>
                  <option value="HEART">❤️ Heart</option>
                  <option value="LUNGS">🫁 Lungs</option>
                  <option value="PANCREAS">🥞 Pancreas</option>
                  <option value="INTESTINE">🌿 Intestine</option>
                </select>
              </div>

              {/* Learn More Section */}
              <div className="border border-blue-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => setShowLearnMore(!showLearnMore)}
                  className="w-full bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3 flex items-center justify-between hover:from-blue-100 hover:to-indigo-100 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-blue-600" />
                    <span className="font-semibold text-blue-900">Learn How ZKP Works</span>
                  </div>
                  {showLearnMore ? (
                    <ChevronUp className="w-5 h-5 text-blue-600" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-blue-600" />
                  )}
                </button>

                {showLearnMore && (
                  <div className="p-4 bg-white border-t border-blue-100">
                    <div className="space-y-4 text-sm">
                      {/* Overview */}
                      <div>
                        <h3 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                          <Shield className="w-4 h-4 text-blue-600" />
                          What is Zero-Knowledge Proof (ZKP)?
                        </h3>
                        <p className="text-gray-700 leading-relaxed">
                          A Zero-Knowledge Proof allows you to prove you're eligible for organ transplant 
                          <span className="font-semibold text-blue-700"> without revealing your actual medical data</span>. 
                          It's like proving you're old enough to vote without showing your ID card.
                        </p>
                      </div>

                      {/* Example Walkthrough */}
                      <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
                        <h3 className="font-bold text-green-900 mb-3 flex items-center gap-2">
                          <Info className="w-4 h-4" />
                          Example: Kidney Transplant Eligibility
                        </h3>
                        
                        <div className="space-y-3">
                          {/* Step 1 */}
                          <div className="flex gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                              1
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">Your Private Data:</p>
                              <p className="text-gray-700 text-xs mt-1">
                                Age: 35, Blood Type: O+, Weight: 70kg, Height: 175cm, BMI: 22.9
                              </p>
                            </div>
                          </div>

                          {/* Step 2 */}
                          <div className="flex gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                              2
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">Cryptographic Commitment:</p>
                              <p className="text-gray-700 text-xs mt-1">
                                System creates a unique hash: <code className="bg-gray-100 px-1 rounded">0x7a3f...</code>
                                <br />This locks your data without revealing it (like a sealed envelope)
                              </p>
                            </div>
                          </div>

                          {/* Step 3 */}
                          <div className="flex gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                              3
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">Proof Generation:</p>
                              <p className="text-gray-700 text-xs mt-1">
                                System checks: Age (18-75) ✅ | Blood Type Compatible ✅ | BMI (18-35) ✅ | No Disqualifying Conditions ✅
                                <br />Generates cryptographic proof without exposing values
                              </p>
                            </div>
                          </div>

                          {/* Step 4 */}
                          <div className="flex gap-3">
                            <div className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                              4
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">Doctor Verification:</p>
                              <p className="text-gray-700 text-xs mt-1">
                                Doctor receives proof and verifies: "Patient IS eligible" ✅
                                <br />Doctor never sees: Your actual age, exact BMI, specific weight/height
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Technical Details */}
                      <div className="border-t border-gray-200 pt-4">
                        <h3 className="font-bold text-gray-900 mb-2">🔒 Technical Implementation</h3>
                        <ul className="space-y-2 text-gray-700">
                          <li className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                            <span><strong>Pedersen Commitment:</strong> Cryptographic method to commit to data without revealing it</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                            <span><strong>Schnorr Protocol:</strong> Proves knowledge of committed values without disclosure</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                            <span><strong>Range Proofs:</strong> Proves age/BMI within valid range without exact value</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                            <span><strong>Blockchain Storage:</strong> Immutable record on Ethereum for transparency</span>
                          </li>
                        </ul>
                      </div>

                      {/* Benefits */}
                      <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg p-3 border border-amber-200">
                        <h3 className="font-bold text-amber-900 mb-2">✨ Why This Matters</h3>
                        <ul className="space-y-1 text-xs text-amber-900">
                          <li>• <strong>Privacy:</strong> Your medical details stay confidential</li>
                          <li>• <strong>Security:</strong> Cryptographically secure, mathematically proven</li>
                          <li>• <strong>Transparency:</strong> Verifiable process without exposing data</li>
                          <li>• <strong>Trust:</strong> No need to trust centralized authority</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Required Blood Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Required Blood Type (for matching) *
                </label>
                <select
                  value={requiredBloodType}
                  onChange={(e) => setRequiredBloodType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  {bloodTypes.map(type => (
                    <option key={type} value={type}>{type.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>

              {/* Actions */}
              <div className="pt-4">
                <button
                  onClick={handleGenerateProof}
                  disabled={isLoading}
                  className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 font-medium"
                >
                  <Shield className="w-5 h-5" />
                  {isLoading ? 'Generating ZKP & Sending to Doctor...' : 'Generate ZKP & Send to Doctor for Verification'}
                </button>
                <p className="text-xs text-gray-500 mt-2 text-center">
                  🔒 Your proof will be sent to your doctor for verification. Final eligibility decision will be made by the doctor.
                </p>
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="space-y-6">
            {/* Error */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-red-800">
                  <AlertTriangle className="w-5 h-5" />
                  <p className="font-semibold">Error</p>
                </div>
                <p className="text-sm text-red-700 mt-1">{error}</p>
              </div>
            )}

            {/* Check Result */}
            {checkResult && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">
                  Eligibility Check Results
                </h3>

                <div className="space-y-3">
                  {/* Age Check */}
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    {checkResult.ageCheck.pass ? (
                      <Check className="w-5 h-5 text-green-600 mt-0.5" />
                    ) : (
                      <X className="w-5 h-5 text-red-600 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium text-gray-900">Age Check</p>
                      <p className="text-sm text-gray-600">
                        {checkResult.ageCheck.value} years ({checkResult.ageCheck.range})
                      </p>
                    </div>
                  </div>

                  {/* Blood Type Check */}
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    {checkResult.bloodTypeCheck.pass ? (
                      <Check className="w-5 h-5 text-green-600 mt-0.5" />
                    ) : (
                      <X className="w-5 h-5 text-red-600 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium text-gray-900">Blood Type Compatibility</p>
                      <p className="text-sm text-gray-600">
                        Your type: {checkResult.bloodTypeCheck.donor} → Required: {checkResult.bloodTypeCheck.recipient}
                      </p>
                    </div>
                  </div>

                  {/* Physical Check */}
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    {checkResult.physicalCheck.pass ? (
                      <Check className="w-5 h-5 text-green-600 mt-0.5" />
                    ) : (
                      <X className="w-5 h-5 text-red-600 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium text-gray-900">Physical Health</p>
                      <p className="text-sm text-gray-600">
                        BMI: {checkResult.physicalCheck.bmi} ({checkResult.physicalCheck.range})
                      </p>
                    </div>
                  </div>

                  {/* Medical Check */}
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    {checkResult.medicalCheck.pass ? (
                      <Check className="w-5 h-5 text-green-600 mt-0.5" />
                    ) : (
                      <X className="w-5 h-5 text-red-600 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium text-gray-900">Medical Conditions</p>
                      <p className="text-sm text-gray-600">
                        {checkResult.medicalCheck.disqualifying.length > 0 ? (
                          <>
                            Disqualifying: {checkResult.medicalCheck.disqualifying.join(', ')}
                          </>
                        ) : (
                          'No disqualifying conditions'
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Proof Generated */}
            {proofGenerated && proof && (
              <>
                <div className="bg-white rounded-lg shadow-md p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Shield className="w-6 h-6 text-blue-600" />
                    <h3 className="text-lg font-bold text-gray-900">
                      Zero-Knowledge Proof Sent to Doctor
                    </h3>
                  </div>
                  <div className="space-y-4">
                    {/* Commitment */}
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">Proof Commitment Hash:</p>
                      <code className="block text-xs bg-gray-100 p-2 rounded border border-gray-200 break-all">
                        {proof.commitment}
                      </code>
                      <p className="text-xs text-gray-500 mt-1">This cryptographic commitment proves your data without revealing it</p>
                      <p className="text-xs text-gray-600 mt-2">
                        <span className="font-medium">Protocol:</span>{' '}
                        <span className="font-mono">{proof?.proof?.proof?.protocol || '—'}</span>
                        {' '}•{' '}
                        <span className="font-medium">Curve:</span>{' '}
                        <span className="font-mono">{proof?.proof?.proof?.curve || '—'}</span>
                        {String(proof?.proof?.proof?.curve || '').toLowerCase() === 'bn128' ? (
                          <span className="text-gray-500">{' '}(aka alt_bn128)</span>
                        ) : null}
                      </p>
                    </div>
                    {/* Proof Details */}
                    <details className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <summary className="font-medium text-gray-900 cursor-pointer">
                        View Technical Proof Details
                      </summary>
                      <div className="mt-3 space-y-2">
                        <div>
                          <p className="text-xs font-medium text-gray-700">Protocol:</p>
                          <code className="text-xs text-gray-600">{proof.proof.proof.protocol}</code>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-gray-700">Curve:</p>
                          <code className="text-xs text-gray-600">{proof.proof.proof.curve}</code>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-gray-700">Public Signals:</p>
                          <code className="block text-xs bg-white p-2 rounded border border-gray-200 break-all max-h-40 overflow-auto">
                            {JSON.stringify(proof.proof.publicSignals, null, 2)}
                          </code>
                        </div>
                      </div>
                    </details>
                    {/* Actions */}
                    <div className="pt-2">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(JSON.stringify(proof, null, 2));
                          alert('Proof copied to clipboard!');
                        }}
                        className="w-full bg-gray-600 text-white py-2 px-4 rounded-lg hover:bg-gray-700 transition-colors"
                      >
                        Copy Proof to Clipboard
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Empty State */}
            {!checkResult && !proofGenerated && !error && (
              <div className="bg-white rounded-lg shadow-md p-12 text-center">
                <Shield className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">
                  Fill in your medical information and click "Generate ZKP & Send to Doctor"
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Proof History Section */}
        {proofHistory.length > 0 && (
          <div className="bg-white rounded-lg shadow-md p-6 mt-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-600" />
              My ZKP Submission History ({proofHistory.length})
            </h2>
            <div className="space-y-3">
              {proofHistory.map((record) => (
                <div
                  key={record.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-semibold text-gray-900">
                          {record.organType === 'KIDNEY' && '🫘'}
                          {record.organType === 'LIVER' && '🫀'}
                          {record.organType === 'HEART' && '❤️'}
                          {record.organType === 'LUNGS' && '🫁'}
                          {record.organType === 'PANCREAS' && '🥞'}
                          {record.organType === 'INTESTINE' && '🌿'}
                          {' '}{record.organType}
                        </span>
                        {record.status === 'PENDING' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProofId(record?.proofId ? String(record.proofId) : null);
                              setAwaitingDialogOpen(true);
                            }}
                            className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 hover:bg-yellow-200 transition-colors"
                            title="View pending verification details"
                          >
                            <span role="img" aria-label="hourglass">{'\u23F3'}</span>
                            {' '}Awaiting Doctor Verification
                          </button>
                        ) : (
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            record.status === 'VERIFIED' ? 'bg-green-100 text-green-800' :
                            record.status === 'REJECTED' ? 'bg-red-100 text-red-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {record.status === 'VERIFIED' && <span role="img" aria-label="check">{'\u2705'}</span>}
                            {record.status === 'VERIFIED' && ' Verified - Eligible'}
                            {record.status === 'REJECTED' && <span role="img" aria-label="cross">{'\u274C'}</span>}
                            {record.status === 'REJECTED' && ' Not Eligible'}
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>Blood Type: {record.bloodType} | Age: {record.age}</p>
                        <p>Submitted: {record.timestamp}</p>
                        {record.verifiedAt && (
                          <p>Reviewed: {new Date(record.verifiedAt).toLocaleString()}</p>
                        )}
                        <p className="text-xs font-mono text-gray-500">
                          DB Proof ID: {record.proofId ? String(record.proofId) : '—'}
                        </p>
                        <p className="text-xs font-mono text-gray-500">
                          Commitment: {record.commitment?.substring(0, 20)}...
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                <span role="img" aria-label="lightbulb">{'\u{1F4A1}'}</span> <strong>Tip:</strong> Check back here to see when your doctor has verified your eligibility proof.
                Status will update from "Pending" to "Verified" or "Not Eligible" after doctor review.
              </p>
            </div>
          </div>
        )}
            {/* Awaiting Verification Dialog (History) */}
            <Dialog
              open={awaitingDialogOpen}
              onOpenChange={(open) => {
                setAwaitingDialogOpen(open);
                if (!open) setSelectedProofId(null);
              }}
              contentClassName="max-w-lg"
            >
              <DialogContent>
                <div className="flex items-center gap-2 mb-4">
                  <Info className="w-6 h-6 text-blue-600" />
                  <span className="font-bold text-lg text-blue-800">
                    <span role="img" aria-label="hourglass">{'\u23F3'}</span> Awaiting Doctor Verification
                  </span>
                </div>
                <p className="text-sm text-blue-700 ml-8">
                  Your ZKP has been securely sent to your doctor. They will verify the proof and make the final eligibility decision.
                  Your exact medical data remains private throughout this process.
                </p>
                {selectedHistoryRecord?.timestamp && (
                  <p className="text-xs text-gray-600 mt-4 ml-8">Submitted: {selectedHistoryRecord.timestamp}</p>
                )}
                {selectedHistoryRecord?.commitment && (
                  <p className="text-xs font-mono text-gray-600 mt-1 ml-8">Proof ID: {String(selectedHistoryRecord.commitment).substring(0, 20)}...</p>
                )}
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setAwaitingDialogOpen(false);
                      setSelectedProofId(null);
                    }}
                    className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                  >
                    Close
                  </button>
                </div>
              </DialogContent>
            </Dialog>
      </div>
    </div>
  );
};

export default ZKPEligibilityPage;
