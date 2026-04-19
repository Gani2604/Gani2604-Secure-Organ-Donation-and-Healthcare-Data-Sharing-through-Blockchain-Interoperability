/**
 * ZKP Transplant Eligibility Component
 * Comprehensive ZKP-based eligibility checker for ALL organ types
 * UPDATED: Now supports all 6 organ types with detailed medical criteria
 */

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Shield, CheckCircle, XCircle, AlertTriangle, FileText, Download, Share2, Info } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { ZKProof } from '@/types';

type ProofType = 'ELIGIBILITY' | 'COMPATIBILITY' | 'MEDICAL_HISTORY';

interface ZKProofGeneratorProps {
  proofs: ZKProof[];
  onGenerateProof: (type: ProofType) => void;
  onShareProof: (proof: ZKProof, doctorAddress: string) => void;
}

// Organ types with specific criteria
const ORGAN_TYPES = [
  { value: 'KIDNEY', label: 'Kidney', icon: '🫘', ageRange: [18, 75], bmiRange: [18, 35] },
  { value: 'LIVER', label: 'Liver', icon: '🫀', ageRange: [18, 70], bmiRange: [18, 40] },
  { value: 'HEART', label: 'Heart', icon: '❤️', ageRange: [18, 65], bmiRange: [18, 35] },
  { value: 'LUNGS', label: 'Lungs', icon: '🫁', ageRange: [18, 65], bmiRange: [18, 32] },
  { value: 'PANCREAS', label: 'Pancreas', icon: '🥞', ageRange: [18, 65], bmiRange: [18, 32] },
  { value: 'INTESTINE', label: 'Intestine', icon: '🍃', ageRange: [18, 70], bmiRange: [18, 38] }
];

const BLOOD_TYPES = [
  { value: 'O_NEG', label: 'O-' },
  { value: 'O_POS', label: 'O+' },
  { value: 'A_NEG', label: 'A-' },
  { value: 'A_POS', label: 'A+' },
  { value: 'B_NEG', label: 'B-' },
  { value: 'B_POS', label: 'B+' },
  { value: 'AB_NEG', label: 'AB-' },
  { value: 'AB_POS', label: 'AB+' }
];

const MEDICAL_CONDITIONS = [
  { id: 'diabetes', label: 'Diabetes' },
  { id: 'hypertension', label: 'Hypertension' },
  { id: 'heart_disease', label: 'Heart Disease' },
  { id: 'kidney_disease', label: 'Kidney Disease' },
  { id: 'liver_disease', label: 'Liver Disease' },
  { id: 'cancer', label: 'Cancer' },
  { id: 'hiv', label: 'HIV' },
  { id: 'hepatitis_b', label: 'Hepatitis B' },
  { id: 'hepatitis_c', label: 'Hepatitis C' },
  { id: 'copd', label: 'COPD' },
  { id: 'tuberculosis', label: 'Tuberculosis' },
  { id: 'autoimmune', label: 'Autoimmune Disease' }
];

interface EligibilityResult {
  eligible: boolean;
  proof?: any;
  publicInputs?: any;
  detailedReport?: {
    age: { passed: boolean; reason: string };
    bloodType: { passed: boolean; reason: string };
    bmi: { passed: boolean; value: number; reason: string };
    medicalConditions: { passed: boolean; reason: string };
    overall: { passed: boolean; score: number };
  };
  zkpProofId?: string;
}

export function ZKProofGenerator({ proofs, onGenerateProof, onShareProof }: ZKProofGeneratorProps) {
  // Form state
  const [organType, setOrganType] = useState<string>('KIDNEY');
  const [age, setAge] = useState<string>('');
  const [bloodType, setBloodType] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [height, setHeight] = useState<string>('');
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  
  // Result state
  const [isChecking, setIsChecking] = useState(false);
  const [eligibilityResult, setEligibilityResult] = useState<EligibilityResult | null>(null);
  const [showDetailedReport, setShowDetailedReport] = useState(false);
  
  // Saved proofs
  const [savedProofs, setSavedProofs] = useState<any[]>([]);

  // Load saved proofs from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('zkp_eligibility_proofs');
    if (saved) {
      try {
        setSavedProofs(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse saved proofs');
      }
    }
  }, []);

  // Handle condition toggle
  const toggleCondition = (conditionId: string) => {
    if (conditionId === 'none') {
      setSelectedConditions([]);
    } else {
      setSelectedConditions(prev => {
        if (prev.includes(conditionId)) {
          return prev.filter(c => c !== conditionId);
        } else {
          return [...prev, conditionId];
        }
      });
    }
  };

  // Calculate BMI
  const calculateBMI = () => {
    if (!weight || !height) return 0;
    const w = parseFloat(weight);
    const h = parseFloat(height) / 100; // convert cm to m
    return w / (h * h);
  };

  // Check eligibility
  const checkEligibility = async () => {
    // Validation
    if (!age || !bloodType || !weight || !height || !organType) {
      toast.error('Please fill in all required fields');
      return;
    }

    const ageNum = parseInt(age);
    const selectedOrgan = ORGAN_TYPES.find(o => o.value === organType);
    if (selectedOrgan) {
      const [minAge, maxAge] = selectedOrgan.ageRange;
      if (ageNum < minAge || ageNum > maxAge) {
        toast.error(`Age must be between ${minAge} and ${maxAge} for ${selectedOrgan.label} transplant`);
        return;
      }
    }

    setIsChecking(true);
    setEligibilityResult(null);

    try {
      const token = localStorage.getItem('token');
      const walletAddress = localStorage.getItem('walletAddress');

      // Call ZKP eligibility API
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/zkp/generate-eligibility-proof`,
        {
          age: ageNum,
          bloodType,
          weight: parseFloat(weight),
          height: parseFloat(height),
          medicalConditions: selectedConditions,
          organType,
          requiredBloodType: bloodType
        },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'x-patient-address': walletAddress || ''
          }
        }
      );

      if (response.data.success) {
        const result: EligibilityResult = {
          eligible: response.data.eligible,
          proof: response.data.proof,
          publicInputs: response.data.publicInputs,
          detailedReport: response.data.details,
          zkpProofId: response.data.zkpProofId || Date.now().toString()
        };

        setEligibilityResult(result);
        setShowDetailedReport(true);

        // Save to localStorage
        const newProof = {
          id: result.zkpProofId,
          organType,
          age: ageNum,
          bloodType,
          bmi: calculateBMI(),
          eligible: result.eligible,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          proof: result.proof
        };

        const updated = [newProof, ...savedProofs.slice(0, 9)];
        setSavedProofs(updated);
        localStorage.setItem('zkp_eligibility_proofs', JSON.stringify(updated));

        toast.success('✅ ZKP Generated & Sent to Doctor for Verification!');

        // Call parent handler for backward compatibility
        onGenerateProof('ELIGIBILITY');
      }
    } catch (error: any) {
      console.error('Eligibility check error:', error);
      toast.error(error.response?.data?.message || 'Failed to check eligibility');
    } finally {
      setIsChecking(false);
    }
  };

  // Download proof as JSON
  const downloadProof = (proof: any) => {
    const blob = new Blob([JSON.stringify(proof, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transplant-eligibility-${proof.organType}-${proof.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Proof downloaded');
  };

  return (
    <div className="space-y-6">
      {/* Main Eligibility Checker */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl text-cyan-600 flex items-center gap-2">
            <Shield className="w-6 h-6" />
            Generate ZKP for Doctor Verification
          </CardTitle>
          <p className="text-sm text-gray-600 mt-2">
            🔐 Generate a zero-knowledge proof of your transplant eligibility for ANY organ type.
            Your proof will be sent to your doctor for verification - your exact medical data remains private!
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Organ Type Selection */}
          <div>
            <Label>Select Organ Type *</Label>
            <div className="grid grid-cols-3 gap-3 mt-2">
              {ORGAN_TYPES.map(organ => (
                <button
                  key={organ.value}
                  onClick={() => setOrganType(organ.value)}
                  className={`p-4 border-2 rounded-lg transition-all ${
                    organType === organ.value
                      ? 'border-cyan-600 bg-cyan-50'
                      : 'border-gray-200 hover:border-cyan-300'
                  }`}
                >
                  <div className="text-3xl mb-1">{organ.icon}</div>
                  <div className="text-sm font-medium">{organ.icon} {organ.label}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    Age: {organ.ageRange[0]}-{organ.ageRange[1]}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Personal Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="age">Age *</Label>
              <Input
                id="age"
                type="number"
                min="18"
                max="75"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g., 45"
              />
            </div>
            <div>
              <Label htmlFor="bloodType">Blood Type *</Label>
              <Select value={bloodType} onValueChange={setBloodType}>
                <SelectTrigger id="bloodType">
                  <SelectValue placeholder="Select blood type" />
                </SelectTrigger>
                <SelectContent>
                  {BLOOD_TYPES.map(bt => (
                    <SelectItem key={bt.value} value={bt.value}>
                      {bt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Physical Measurements */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="weight">Weight (kg) *</Label>
              <Input
                id="weight"
                type="number"
                min="20"
                max="200"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="e.g., 70"
              />
            </div>
            <div>
              <Label htmlFor="height">Height (cm) *</Label>
              <Input
                id="height"
                type="number"
                min="100"
                max="250"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder="e.g., 175"
              />
            </div>
          </div>

          {/* BMI Display */}
          {weight && height && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="text-sm text-blue-900">
                <strong>BMI:</strong> {calculateBMI().toFixed(1)} kg/m²
                {(() => {
                  const bmi = calculateBMI();
                  const organ = ORGAN_TYPES.find(o => o.value === organType);
                  if (organ) {
                    const [minBMI, maxBMI] = organ.bmiRange;
                    if (bmi >= minBMI && bmi <= maxBMI) {
                      return <span className="ml-2 text-green-600">✓ Within acceptable range</span>;
                    }
                    return <span className="ml-2 text-red-600">⚠ Outside range ({minBMI}-{maxBMI})</span>;
                  }
                  return null;
                })()}
              </div>
            </div>
          )}

          {/* Medical Conditions */}
          <div>
            <Label>Medical Conditions</Label>
            <p className="text-xs text-gray-500 mb-2">Select all that apply (or none if no conditions)</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {MEDICAL_CONDITIONS.map(condition => (
                <div key={condition.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={condition.id}
                    checked={selectedConditions.includes(condition.id)}
                    onCheckedChange={() => toggleCondition(condition.id)}
                  />
                  <label
                    htmlFor={condition.id}
                    className="text-sm cursor-pointer"
                  >
                    {condition.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Action Button */}
          <Button
            onClick={checkEligibility}
            disabled={isChecking || !age || !bloodType || !weight || !height}
            className="w-full bg-cyan-600 hover:bg-cyan-700"
            size="lg"
          >
            {isChecking ? (
              <span className="flex items-center gap-2">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Generating ZKP & Sending to Doctor...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Generate ZKP & Send to Doctor for Verification
              </span>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Eligibility Result */}
      {eligibilityResult && (
        <Card className="border-blue-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-blue-600" />
              <span className="text-blue-600">ZKP Generated & Sent to Doctor</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* ZKP Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-600 mt-0.5" />
                <div className="text-sm text-blue-900">
                  <strong className="block mb-1">Zero-Knowledge Proof Sent for Verification</strong>
                  <p>A cryptographic proof has been generated and sent to your doctor for verification. Your proof will be verified by the doctor, and you'll be notified of the eligibility decision. Your exact medical data remains private throughout this process.</p>
                  <p className="mt-2 font-medium"><span role="img" aria-label="hourglass">⏳</span> Status: Awaiting Doctor Verification</p>
                </div>
              </div>
            </div>

            {/* Detailed Report */}
            {showDetailedReport && eligibilityResult.detailedReport && (
              <div className="space-y-3">
                <h3 className="font-medium text-gray-900">Initial Criteria Assessment (For Your Reference):</h3>
                <p className="text-sm text-gray-600">⚠️ This is a preliminary check. Final eligibility decision will be made by the doctor after verifying your ZKP.</p>
                
                {Object.entries(eligibilityResult.detailedReport).map(([key, value]: [string, any]) => {
                  if (key === 'overall') return null;
                  return (
                    <div key={key} className="flex items-start gap-2 p-3 bg-gray-50 rounded-lg">
                      {value.passed ? (
                        <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600 mt-0.5" />
                      )}
                      <div className="flex-1">
                        <div className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</div>
                        <div className="text-sm text-gray-600">{value.reason}</div>
                        {value.value !== undefined && (
                          <div className="text-xs text-gray-500 mt-1">Value: {value.value}</div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {eligibilityResult.detailedReport.overall && (
                  <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
                    <div className="font-medium">
                      Overall Score: {eligibilityResult.detailedReport.overall.score}/100
                    </div>
                    <div className="text-sm mt-1">
                      <strong>Note:</strong> This is a preliminary assessment. Your ZKP has been securely sent to the doctor who will verify and make the final eligibility decision. You will be notified once the verification is complete.
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => downloadProof(eligibilityResult)}
                className="flex-1"
              >
                <Download className="w-4 h-4 mr-2" />
                Download Proof
              </Button>
              <Button
                variant="outline"
                onClick={() => toast.info('Share with doctor via file upload in Doctor Dashboard')}
                className="flex-1"
              >
                <Share2 className="w-4 h-4 mr-2" />
                Share with Doctor
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Saved Proofs History */}
      {savedProofs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              My Eligibility Proofs ({savedProofs.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {savedProofs.map(proof => (
                <div
                  key={proof.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{proof.organType}</span>
                        {proof.eligible ? (
                          <Badge className="bg-green-100 text-green-800">Eligible</Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800">Not Eligible</Badge>
                        )}
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>Age: {proof.age} | Blood: {proof.bloodType} | BMI: {proof.bmi.toFixed(1)}</p>
                        <p>Generated: {new Date(proof.createdAt).toLocaleDateString()}</p>
                        <p>Expires: {new Date(proof.expiresAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => downloadProof(proof)}
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Old Proofs from Parent Component */}
      {proofs && proofs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Legacy ZK Proofs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {proofs.map(proof => (
                <div key={proof.id} className="border p-3 rounded-lg">
                  <div className="flex justify-between items-center">
                    <div>
                      <Badge>{proof.proofType}</Badge>
                      <p className="text-sm text-gray-600 mt-1">
                        {new Date(proof.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const proofData = {
                          id: proof.id,
                          type: proof.proofType,
                          publicSignals: proof.publicSignals,
                          proofData: proof.proofData,
                          generatedAt: proof.createdAt
                        };
                        const blob = new Blob([JSON.stringify(proofData, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `zk-proof-${proof.proofType.toLowerCase()}-${proof.id.slice(0, 8)}.json`;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                      }}
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info Box */}
      <Card className="bg-gradient-to-r from-cyan-50 to-blue-50 border-cyan-200">
        <CardContent className="pt-6">
          <h3 className="font-semibold text-cyan-900 mb-2">🔐 How This Process Works</h3>
          <ul className="text-sm text-cyan-800 space-y-1">
            <li>• 📝 <strong>Step 1:</strong> Fill in your details and click "Generate ZKP & Send to Doctor"</li>
            <li>• 🔐 <strong>Step 2:</strong> Zero-knowledge proof is created (your exact data stays private)</li>
            <li>• 📤 <strong>Step 3:</strong> Proof is automatically sent to doctor for verification</li>
            <li>• 👨‍⚕️ <strong>Step 4:</strong> Doctor verifies the proof and makes final eligibility decision</li>
            <li>• ✅ <strong>Step 5:</strong> You receive notification about eligibility status</li>
            <li>• 🛡️ <strong>Privacy:</strong> Doctor never sees your exact age, BMI, or medical history</li>
            <li>• ⏰ Proofs expire after 30 days for security</li>
            <li>• 🫀 Supports all 6 organ types with specific criteria for each</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
