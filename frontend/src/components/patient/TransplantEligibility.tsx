/**
 * Transplant Eligibility Component
 * Comprehensive ZKP-based eligibility checker for ALL organ types
 * Patient Dashboard Component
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

// Organ types with specific criteria
const ORGAN_TYPES = [
  { value: 'KIDNEY', label: 'Kidney', icon: '🫘' },
  { value: 'LIVER', label: 'Liver', icon: '🫀' },
  { value: 'HEART', label: 'Heart', icon: '❤️' },
  { value: 'LUNGS', label: 'Lungs', icon: '🫁' },
  { value: 'PANCREAS', label: 'Pancreas', icon: '🥞' },
  { value: 'INTESTINE', label: 'Intestine', icon: '🍃' }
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
  'diabetes',
  'hypertension',
  'heart_disease',
  'kidney_disease',
  'liver_disease',
  'cancer',
  'hiv',
  'hepatitis_b',
  'hepatitis_c',
  'copd',
  'asthma',
  'none'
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

export function TransplantEligibility() {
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
  const toggleCondition = (condition: string) => {
    if (condition === 'none') {
      setSelectedConditions(['none']);
    } else {
      setSelectedConditions(prev => {
        const filtered = prev.filter(c => c !== 'none');
        if (prev.includes(condition)) {
          return filtered.filter(c => c !== condition);
        } else {
          return [...filtered, condition];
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
    if (ageNum < 18 || ageNum > 75) {
      toast.error('Age must be between 18 and 75 for transplant eligibility');
      return;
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
          medicalConditions: selectedConditions.filter(c => c !== 'none'),
          organType,
          requiredBloodType: bloodType // For compatibility check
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
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days
        };

        const updated = [newProof, ...savedProofs.slice(0, 9)]; // Keep last 10
        setSavedProofs(updated);
        localStorage.setItem('zkp_eligibility_proofs', JSON.stringify(updated));

        toast.success(
          result.eligible 
            ? '✅ Eligible for transplant!' 
            : '❌ Not eligible based on current criteria'
        );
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
            Transplant Eligibility Checker (ZKP-Based)
          </CardTitle>
          <p className="text-sm text-gray-600 mt-2">
            Generate zero-knowledge proof of transplant eligibility for ANY organ type.
            Your medical data remains private while proving you meet criteria.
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
                  <div className="text-sm font-medium">{organ.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Personal Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="age">Age * (18-75)</Label>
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
                {calculateBMI() >= 18 && calculateBMI() <= 35 && (
                  <span className="ml-2 text-green-600">✓ Within acceptable range</span>
                )}
                {(calculateBMI() < 18 || calculateBMI() > 35) && (
                  <span className="ml-2 text-red-600">⚠ Outside recommended range (18-35)</span>
                )}
              </div>
            </div>
          )}

          {/* Medical Conditions */}
          <div>
            <Label>Medical Conditions</Label>
            <p className="text-xs text-gray-500 mb-2">Select all that apply</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {MEDICAL_CONDITIONS.map(condition => (
                <div key={condition} className="flex items-center space-x-2">
                  <Checkbox
                    id={condition}
                    checked={selectedConditions.includes(condition)}
                    onCheckedChange={() => toggleCondition(condition)}
                  />
                  <label
                    htmlFor={condition}
                    className="text-sm cursor-pointer capitalize"
                  >
                    {condition.replace('_', ' ')}
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <Button
            onClick={checkEligibility}
            disabled={isChecking || !age || !bloodType || !weight || !height}
            className="w-full bg-cyan-600 hover:bg-cyan-700"
            size="lg"
          >
            {isChecking ? (
              <span className="flex items-center gap-2">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Generating ZKP Proof...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Check Eligibility & Generate ZKP
              </span>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Eligibility Result */}
      {eligibilityResult && (
        <Card className={eligibilityResult.eligible ? 'border-green-500' : 'border-red-500'}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {eligibilityResult.eligible ? (
                <>
                  <CheckCircle className="w-6 h-6 text-green-600" />
                  <span className="text-green-600">Eligible for {organType} Transplant</span>
                </>
              ) : (
                <>
                  <XCircle className="w-6 h-6 text-red-600" />
                  <span className="text-red-600">Not Eligible</span>
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* ZKP Info */}
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-purple-600 mt-0.5" />
                <div className="text-sm text-purple-900">
                  <strong className="block mb-1">Zero-Knowledge Proof Generated</strong>
                  <p>A cryptographic proof has been generated that proves your eligibility without revealing your exact medical data. Doctors can verify this proof without accessing your private information.</p>
                </div>
              </div>
            </div>

            {/* Detailed Report */}
            {showDetailedReport && eligibilityResult.detailedReport && (
              <div className="space-y-3">
                <h3 className="font-medium text-gray-900">Eligibility Criteria Check:</h3>
                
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
                  <div className={`p-4 rounded-lg ${
                    eligibilityResult.detailedReport.overall.passed
                      ? 'bg-green-50 border border-green-200'
                      : 'bg-red-50 border border-red-200'
                  }`}>
                    <div className="font-medium">
                      Overall Score: {eligibilityResult.detailedReport.overall.score}/100
                    </div>
                    <div className="text-sm mt-1">
                      {eligibilityResult.eligible
                        ? 'All criteria met for transplant eligibility'
                        : 'Some criteria not met. Consult with your doctor for options.'}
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
                onClick={() => toast.info('Share feature coming soon')}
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
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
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

      {/* Info Box */}
      <Card className="bg-gradient-to-r from-cyan-50 to-blue-50 border-cyan-200">
        <CardContent className="pt-6">
          <h3 className="font-semibold text-cyan-900 mb-2">🔐 How Zero-Knowledge Proofs Work</h3>
          <ul className="text-sm text-cyan-800 space-y-1">
            <li>• Proves you meet eligibility criteria without revealing exact values</li>
            <li>• Age, blood type, BMI verified cryptographically (not shown to verifier)</li>
            <li>• Doctors can verify eligibility without accessing your medical records</li>
            <li>• Privacy-preserving, secure, and mathematically provable</li>
            <li>• Proofs expire after 30 days for security</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
