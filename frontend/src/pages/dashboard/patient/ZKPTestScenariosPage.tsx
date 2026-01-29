import React, { useState } from 'react';
import { FileText, User, CheckCircle, XCircle, AlertTriangle, Copy, Play } from 'lucide-react';

interface TestCase {
  id: string;
  name: string;
  description: string;
  patientProfile: {
    name: string;
    age: number;
    bloodType: string;
    weight: number;
    height: number;
    medicalConditions: string[];
    organType: string;
    requiredBloodType: string;
  };
  expectedResult: 'eligible' | 'ineligible';
  reason?: string;
}

const ZKPTestScenariosPage: React.FC = () => {
  const [selectedCase, setSelectedCase] = useState<TestCase | null>(null);

  const testCases: TestCase[] = [
    // ========== ELIGIBLE CASES ==========
    {
      id: 'TC001',
      name: 'Ideal Kidney Transplant Candidate',
      description: 'Healthy 35-year-old with perfect eligibility for kidney transplant',
      patientProfile: {
        name: 'John Smith',
        age: 35,
        bloodType: 'A_POS',
        weight: 75,
        height: 175,
        medicalConditions: ['controlled_hypertension'],
        organType: 'KIDNEY',
        requiredBloodType: 'A_POS'
      },
      expectedResult: 'eligible',
      reason: 'All criteria met: age in range, blood type compatible, healthy BMI (24.5), no disqualifying conditions'
    },
    {
      id: 'TC002',
      name: 'Heart Transplant - Young Patient',
      description: 'Young patient with congenital heart defect, otherwise healthy',
      patientProfile: {
        name: 'Sarah Johnson',
        age: 28,
        bloodType: 'O_POS',
        weight: 62,
        height: 165,
        medicalConditions: ['congenital_heart_defect', 'mild_anxiety'],
        organType: 'HEART',
        requiredBloodType: 'O_POS'
      },
      expectedResult: 'eligible',
      reason: 'Young, stable condition, no disqualifying diseases'
    },
    {
      id: 'TC003',
      name: 'Liver Transplant - Universal Donor',
      description: 'O negative blood type patient needing liver transplant',
      patientProfile: {
        name: 'Michael Chen',
        age: 42,
        bloodType: 'O_NEG',
        weight: 80,
        height: 178,
        medicalConditions: ['cirrhosis', 'type2_diabetes'],
        organType: 'LIVER',
        requiredBloodType: 'O_NEG'
      },
      expectedResult: 'eligible',
      reason: 'O- can receive from O-, controlled diabetes is not disqualifying'
    },
    {
      id: 'TC004',
      name: 'Lung Transplant - Senior Patient',
      description: 'Elderly patient still within age range for lung transplant',
      patientProfile: {
        name: 'Robert Williams',
        age: 68,
        bloodType: 'AB_POS',
        weight: 72,
        height: 170,
        medicalConditions: ['copd', 'emphysema'],
        organType: 'LUNGS',
        requiredBloodType: 'AB_POS'
      },
      expectedResult: 'eligible',
      reason: 'Within age limit (68 < 75), AB+ universal recipient, COPD justifies lung transplant'
    },
    {
      id: 'TC005',
      name: 'Pancreas Transplant - Diabetic',
      description: 'Type 1 diabetic needing pancreas transplant',
      patientProfile: {
        name: 'Emily Davis',
        age: 31,
        bloodType: 'B_POS',
        weight: 58,
        height: 160,
        medicalConditions: ['type1_diabetes', 'diabetic_retinopathy'],
        organType: 'PANCREAS',
        requiredBloodType: 'B_POS'
      },
      expectedResult: 'eligible',
      reason: 'Type 1 diabetes with complications justifies pancreas transplant, controlled condition'
    },
    {
      id: 'TC006',
      name: 'Emergency Heart - Critical Patient',
      description: 'Critical patient with heart failure, no time to lose',
      patientProfile: {
        name: 'David Martinez',
        age: 55,
        bloodType: 'A_NEG',
        weight: 85,
        height: 182,
        medicalConditions: ['heart_failure', 'atrial_fibrillation'],
        organType: 'HEART',
        requiredBloodType: 'A_NEG'
      },
      expectedResult: 'eligible',
      reason: 'Heart failure is the reason for transplant, not a disqualifying condition'
    },

    // ========== INELIGIBLE CASES - AGE ==========
    {
      id: 'TC101',
      name: 'Too Young - Pediatric Case',
      description: 'Minor patient below minimum age requirement',
      patientProfile: {
        name: 'Tommy Brown',
        age: 16,
        bloodType: 'O_POS',
        weight: 55,
        height: 165,
        medicalConditions: [],
        organType: 'KIDNEY',
        requiredBloodType: 'O_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ AGE FAIL: 16 < 18 (minimum age requirement)'
    },
    {
      id: 'TC102',
      name: 'Too Old - Elderly Patient',
      description: 'Senior patient exceeding maximum age limit',
      patientProfile: {
        name: 'Margaret Wilson',
        age: 78,
        bloodType: 'A_POS',
        weight: 68,
        height: 162,
        medicalConditions: ['arthritis'],
        organType: 'LIVER',
        requiredBloodType: 'A_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ AGE FAIL: 78 > 75 (maximum age limit for transplants)'
    },

    // ========== INELIGIBLE CASES - BLOOD TYPE ==========
    {
      id: 'TC103',
      name: 'Blood Type Incompatibility',
      description: 'Patient blood type incompatible with available organ',
      patientProfile: {
        name: 'James Anderson',
        age: 45,
        bloodType: 'A_POS',
        weight: 78,
        height: 175,
        medicalConditions: [],
        organType: 'KIDNEY',
        requiredBloodType: 'B_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ BLOOD TYPE FAIL: A+ cannot receive from B+ donor'
    },
    {
      id: 'TC104',
      name: 'Rh Factor Incompatibility',
      description: 'Rh positive cannot receive from Rh negative in some cases',
      patientProfile: {
        name: 'Lisa Taylor',
        age: 38,
        bloodType: 'O_POS',
        weight: 65,
        height: 168,
        medicalConditions: [],
        organType: 'LIVER',
        requiredBloodType: 'O_NEG'
      },
      expectedResult: 'ineligible',
      reason: '❌ BLOOD TYPE FAIL: O+ cannot receive from O- donor (Rh incompatibility)'
    },

    // ========== INELIGIBLE CASES - PHYSICAL HEALTH ==========
    {
      id: 'TC105',
      name: 'Severe Obesity - High BMI',
      description: 'Patient with BMI above acceptable range',
      patientProfile: {
        name: 'Christopher Moore',
        age: 50,
        bloodType: 'AB_POS',
        weight: 140,
        height: 170,
        medicalConditions: ['obesity', 'sleep_apnea'],
        organType: 'HEART',
        requiredBloodType: 'AB_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ PHYSICAL FAIL: BMI 48.4 > 40 (severe obesity increases surgical risk)'
    },
    {
      id: 'TC106',
      name: 'Severe Underweight',
      description: 'Patient with critically low body weight',
      patientProfile: {
        name: 'Jessica White',
        age: 29,
        bloodType: 'B_NEG',
        weight: 38,
        height: 168,
        medicalConditions: ['malnutrition'],
        organType: 'INTESTINE',
        requiredBloodType: 'B_NEG'
      },
      expectedResult: 'ineligible',
      reason: '❌ PHYSICAL FAIL: Weight 38kg < 40kg minimum (severe malnutrition)'
    },

    // ========== INELIGIBLE CASES - MEDICAL CONDITIONS ==========
    {
      id: 'TC107',
      name: 'Active Cancer Patient',
      description: 'Patient with ongoing cancer treatment',
      patientProfile: {
        name: 'Richard Harris',
        age: 58,
        bloodType: 'A_POS',
        weight: 70,
        height: 172,
        medicalConditions: ['active_cancer', 'chemotherapy'],
        organType: 'KIDNEY',
        requiredBloodType: 'A_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: Active cancer is absolute contraindication (immunosuppression risk)'
    },
    {
      id: 'TC108',
      name: 'HIV Positive Patient',
      description: 'Patient with HIV infection',
      patientProfile: {
        name: 'Thomas Clark',
        age: 42,
        bloodType: 'O_POS',
        weight: 75,
        height: 175,
        medicalConditions: ['hiv_positive', 'on_art_therapy'],
        organType: 'LIVER',
        requiredBloodType: 'O_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: HIV+ status (immunosuppression contraindicated)'
    },
    {
      id: 'TC109',
      name: 'Active Systemic Infection',
      description: 'Patient with ongoing severe infection',
      patientProfile: {
        name: 'Patricia Lopez',
        age: 51,
        bloodType: 'B_POS',
        weight: 68,
        height: 165,
        medicalConditions: ['active_infection', 'sepsis', 'pneumonia'],
        organType: 'HEART',
        requiredBloodType: 'B_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: Active infection must be cleared before surgery'
    },
    {
      id: 'TC110',
      name: 'Uncontrolled Diabetes',
      description: 'Patient with poorly managed diabetes',
      patientProfile: {
        name: 'Steven Lee',
        age: 47,
        bloodType: 'A_NEG',
        weight: 82,
        height: 173,
        medicalConditions: ['uncontrolled_diabetes', 'diabetic_neuropathy', 'poor_wound_healing'],
        organType: 'KIDNEY',
        requiredBloodType: 'A_NEG'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: Uncontrolled diabetes (HbA1c > 9%, high surgical risk)'
    },
    {
      id: 'TC111',
      name: 'Active Substance Abuse',
      description: 'Patient with ongoing substance abuse',
      patientProfile: {
        name: 'Daniel Scott',
        age: 36,
        bloodType: 'AB_NEG',
        weight: 67,
        height: 170,
        medicalConditions: ['active_substance_abuse', 'alcohol_dependence', 'liver_damage'],
        organType: 'LIVER',
        requiredBloodType: 'AB_NEG'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: Active substance abuse (must be sober 6+ months)'
    },
    {
      id: 'TC112',
      name: 'Advanced Kidney Disease',
      description: 'Patient with multi-organ failure',
      patientProfile: {
        name: 'Nancy King',
        age: 62,
        bloodType: 'O_NEG',
        weight: 58,
        height: 158,
        medicalConditions: ['advanced_kidney_disease', 'stage_5_ckd', 'dialysis'],
        organType: 'HEART',
        requiredBloodType: 'O_NEG'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: Advanced kidney disease contraindicates heart transplant (multi-organ failure)'
    },
    {
      id: 'TC113',
      name: 'Severe Heart Disease',
      description: 'Patient with severe cardiovascular disease needing kidney',
      patientProfile: {
        name: 'Kevin Wright',
        age: 59,
        bloodType: 'B_NEG',
        weight: 88,
        height: 178,
        medicalConditions: ['severe_heart_disease', 'myocardial_infarction', 'heart_failure'],
        organType: 'KIDNEY',
        requiredBloodType: 'B_NEG'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: Severe heart disease (cannot survive kidney transplant surgery)'
    },
    {
      id: 'TC114',
      name: 'Severe Lung Disease',
      description: 'Patient with end-stage lung disease needing liver',
      patientProfile: {
        name: 'Barbara Allen',
        age: 54,
        bloodType: 'A_POS',
        weight: 61,
        height: 161,
        medicalConditions: ['severe_lung_disease', 'pulmonary_fibrosis', 'oxygen_dependent'],
        organType: 'LIVER',
        requiredBloodType: 'A_POS'
      },
      expectedResult: 'ineligible',
      reason: '❌ MEDICAL FAIL: Severe lung disease (cannot tolerate anesthesia)'
    },

    // ========== EDGE CASES ==========
    {
      id: 'TC115',
      name: 'Borderline Age - Just Eligible',
      description: 'Patient exactly at minimum age',
      patientProfile: {
        name: 'Alex Turner',
        age: 18,
        bloodType: 'O_POS',
        weight: 65,
        height: 170,
        medicalConditions: [],
        organType: 'KIDNEY',
        requiredBloodType: 'O_POS'
      },
      expectedResult: 'eligible',
      reason: 'Age exactly 18 (minimum) - PASSES'
    },
    {
      id: 'TC116',
      name: 'Borderline Age - Maximum',
      description: 'Patient exactly at maximum age',
      patientProfile: {
        name: 'Dorothy Green',
        age: 75,
        bloodType: 'AB_POS',
        weight: 70,
        height: 165,
        medicalConditions: [],
        organType: 'KIDNEY',
        requiredBloodType: 'AB_POS'
      },
      expectedResult: 'eligible',
      reason: 'Age exactly 75 (maximum) - PASSES'
    },
    {
      id: 'TC117',
      name: 'Universal Recipient - AB+',
      description: 'AB+ can receive from any blood type',
      patientProfile: {
        name: 'George Baker',
        age: 44,
        bloodType: 'AB_POS',
        weight: 77,
        height: 176,
        medicalConditions: [],
        organType: 'KIDNEY',
        requiredBloodType: 'O_NEG'
      },
      expectedResult: 'eligible',
      reason: 'AB+ is universal recipient, can accept O- organ'
    }
  ];

  const copyToClipboard = (testCase: TestCase) => {
    const text = `Test Case: ${testCase.name}
Age: ${testCase.patientProfile.age}
Blood Type: ${testCase.patientProfile.bloodType}
Weight: ${testCase.patientProfile.weight} kg
Height: ${testCase.patientProfile.height} cm
Medical Conditions: ${testCase.patientProfile.medicalConditions.join(', ')}
Organ Type: ${testCase.patientProfile.organType}
Required Blood Type: ${testCase.patientProfile.requiredBloodType}
Expected: ${testCase.expectedResult.toUpperCase()}
Reason: ${testCase.reason}`;
    
    navigator.clipboard.writeText(text);
    alert('Test case copied to clipboard!');
  };

  const applyTestCase = (testCase: TestCase) => {
    // Store in localStorage for the ZKP page to read
    localStorage.setItem('zkp_test_case', JSON.stringify(testCase.patientProfile));
    alert(`Test case "${testCase.name}" applied! Navigate to ZKP Eligibility page to test.`);
  };

  const eligibleCases = testCases.filter(tc => tc.expectedResult === 'eligible');
  const ineligibleCases = testCases.filter(tc => tc.expectedResult === 'ineligible');

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex items-center gap-3 mb-2">
            <FileText className="w-8 h-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">
              ZKP Test Scenarios - Realistic Medical Cases
            </h1>
          </div>
          <p className="text-gray-600">
            Comprehensive test cases covering eligible, ineligible, and edge case scenarios for organ transplant eligibility verification.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-4">
            <div className="bg-green-50 p-3 rounded-lg border border-green-200">
              <p className="text-sm text-green-700 font-semibold">✅ Eligible Cases</p>
              <p className="text-2xl font-bold text-green-800">{eligibleCases.length}</p>
            </div>
            <div className="bg-red-50 p-3 rounded-lg border border-red-200">
              <p className="text-sm text-red-700 font-semibold">❌ Ineligible Cases</p>
              <p className="text-2xl font-bold text-red-800">{ineligibleCases.length}</p>
            </div>
            <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-700 font-semibold">📊 Total Cases</p>
              <p className="text-2xl font-bold text-blue-800">{testCases.length}</p>
            </div>
          </div>
        </div>

        {/* Eligible Cases */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <CheckCircle className="w-6 h-6 text-green-600" />
            Eligible Cases ({eligibleCases.length})
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {eligibleCases.map(testCase => (
              <div key={testCase.id} className="bg-white rounded-lg shadow-md p-5 border-l-4 border-green-500">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="text-xs font-mono text-gray-500">{testCase.id}</span>
                    <h3 className="font-bold text-gray-900">{testCase.name}</h3>
                    <p className="text-sm text-gray-600">{testCase.description}</p>
                  </div>
                  <User className="w-8 h-8 text-green-600 flex-shrink-0" />
                </div>
                
                <div className="space-y-2 mb-3">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="font-medium">Patient:</span> {testCase.patientProfile.name}</div>
                    <div><span className="font-medium">Age:</span> {testCase.patientProfile.age} years</div>
                    <div><span className="font-medium">Blood:</span> {testCase.patientProfile.bloodType.replace('_', ' ')}</div>
                    <div><span className="font-medium">Organ:</span> {testCase.patientProfile.organType}</div>
                    <div><span className="font-medium">Weight:</span> {testCase.patientProfile.weight} kg</div>
                    <div><span className="font-medium">Height:</span> {testCase.patientProfile.height} cm</div>
                  </div>
                  {testCase.patientProfile.medicalConditions.length > 0 && (
                    <div className="text-sm">
                      <span className="font-medium">Conditions:</span> {testCase.patientProfile.medicalConditions.join(', ')}
                    </div>
                  )}
                </div>

                <div className="bg-green-50 p-2 rounded text-sm text-green-800 mb-3">
                  <span className="font-semibold">✅ Expected: ELIGIBLE</span>
                  <p className="text-xs mt-1">{testCase.reason}</p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => applyTestCase(testCase)}
                    className="flex-1 bg-green-600 text-white py-2 px-3 rounded hover:bg-green-700 transition-colors text-sm flex items-center justify-center gap-1"
                  >
                    <Play className="w-4 h-4" />
                    Apply & Test
                  </button>
                  <button
                    onClick={() => copyToClipboard(testCase)}
                    className="bg-gray-200 text-gray-700 py-2 px-3 rounded hover:bg-gray-300 transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ineligible Cases */}
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <XCircle className="w-6 h-6 text-red-600" />
            Ineligible Cases ({ineligibleCases.length})
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {ineligibleCases.map(testCase => (
              <div key={testCase.id} className="bg-white rounded-lg shadow-md p-5 border-l-4 border-red-500">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="text-xs font-mono text-gray-500">{testCase.id}</span>
                    <h3 className="font-bold text-gray-900">{testCase.name}</h3>
                    <p className="text-sm text-gray-600">{testCase.description}</p>
                  </div>
                  <AlertTriangle className="w-8 h-8 text-red-600 flex-shrink-0" />
                </div>
                
                <div className="space-y-2 mb-3">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="font-medium">Patient:</span> {testCase.patientProfile.name}</div>
                    <div><span className="font-medium">Age:</span> {testCase.patientProfile.age} years</div>
                    <div><span className="font-medium">Blood:</span> {testCase.patientProfile.bloodType.replace('_', ' ')}</div>
                    <div><span className="font-medium">Organ:</span> {testCase.patientProfile.organType}</div>
                    <div><span className="font-medium">Weight:</span> {testCase.patientProfile.weight} kg</div>
                    <div><span className="font-medium">Height:</span> {testCase.patientProfile.height} cm</div>
                  </div>
                  {testCase.patientProfile.medicalConditions.length > 0 && (
                    <div className="text-sm">
                      <span className="font-medium">Conditions:</span> {testCase.patientProfile.medicalConditions.join(', ')}
                    </div>
                  )}
                </div>

                <div className="bg-red-50 p-2 rounded text-sm text-red-800 mb-3">
                  <span className="font-semibold">❌ Expected: INELIGIBLE</span>
                  <p className="text-xs mt-1">{testCase.reason}</p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => applyTestCase(testCase)}
                    className="flex-1 bg-red-600 text-white py-2 px-3 rounded hover:bg-red-700 transition-colors text-sm flex items-center justify-center gap-1"
                  >
                    <Play className="w-4 h-4" />
                    Apply & Test
                  </button>
                  <button
                    onClick={() => copyToClipboard(testCase)}
                    className="bg-gray-200 text-gray-700 py-2 px-3 rounded hover:bg-gray-300 transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ZKPTestScenariosPage;
