import React, { useState, useEffect } from 'react';
import { Shield, Check, X, AlertTriangle, Info, Lock, Upload } from 'lucide-react';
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
        setProof(data);
        setProofGenerated(true);
        setCheckResult(null); // Clear previous check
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
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <Shield className="w-8 h-8 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">
                Zero-Knowledge Proof - Eligibility Verification
              </h1>
            </div>
            <a
              href="/dashboard/patient/zkp-test-scenarios"
              className="text-sm bg-blue-100 text-blue-700 px-3 py-1 rounded hover:bg-blue-200 transition-colors flex items-center gap-1"
            >
              <Upload className="w-4 h-4" />
              Load Test Scenarios
            </a>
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

        {/* Info Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-blue-800">
              <p className="font-semibold mb-1">How Zero-Knowledge Proofs Work:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Your medical data is kept completely private</li>
                <li>The system generates a cryptographic proof of your eligibility</li>
                <li>Verifiers can confirm you're eligible without seeing your actual data</li>
                <li>Uses advanced cryptography (Groth16 + Poseidon hash)</li>
              </ul>
            </div>
          </div>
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
                  {organTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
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
              <div className="flex gap-3 pt-4">
                <button
                  onClick={handleCheckEligibility}
                  disabled={isLoading}
                  className="flex-1 bg-gray-600 text-white py-2 px-4 rounded-lg hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading ? 'Checking...' : 'Check Eligibility'}
                </button>
                <button
                  onClick={handleGenerateProof}
                  disabled={isLoading}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  <Shield className="w-4 h-4" />
                  {isLoading ? 'Generating...' : 'Generate ZK Proof'}
                </button>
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
              <div className="bg-white rounded-lg shadow-md p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Shield className="w-6 h-6 text-green-600" />
                  <h3 className="text-lg font-bold text-gray-900">
                    Zero-Knowledge Proof Generated
                  </h3>
                </div>

                <div className="space-y-4">
                  {/* Eligibility Status */}
                  <div className={`p-4 rounded-lg ${proof.eligible ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                    <div className="flex items-center gap-2">
                      {proof.eligible ? (
                        <Check className="w-6 h-6 text-green-600" />
                      ) : (
                        <X className="w-6 h-6 text-red-600" />
                      )}
                      <p className={`font-bold text-lg ${proof.eligible ? 'text-green-800' : 'text-red-800'}`}>
                        {proof.eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE'}
                      </p>
                    </div>
                  </div>

                  {/* Commitment */}
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-1">Commitment Hash:</p>
                    <code className="block text-xs bg-gray-100 p-2 rounded border border-gray-200 break-all">
                      {proof.commitment}
                    </code>
                  </div>

                  {/* Proof Details */}
                  <details className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <summary className="font-medium text-gray-900 cursor-pointer">
                      View Proof Details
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
            )}

            {/* Empty State */}
            {!checkResult && !proofGenerated && !error && (
              <div className="bg-white rounded-lg shadow-md p-12 text-center">
                <Shield className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">
                  Fill in your medical information and click "Check Eligibility" or "Generate ZK Proof"
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ZKPEligibilityPage;
