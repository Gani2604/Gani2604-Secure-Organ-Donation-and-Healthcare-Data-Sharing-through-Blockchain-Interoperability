/**
 * Test script for Situation 2: Patient-to-Doctor Medical Record Sharing
 * Tests ZKP medical proof creation, sharing, and verification
 */

const axios = require('axios');
const API_URL = 'http://localhost:5000';

let patientToken = '';
let doctorToken = '';
let proofId = '';

async function login(email, password, role) {
  console.log(`\n🔐 Logging in as ${role}: ${email}`);
  try {
    const response = await axios.post(`${API_URL}/api/auth/login`, {
      email,
      password
    });
    console.log(`✅ ${role} login successful`);
    return response.data.token;
  } catch (error) {
    console.error(`❌ ${role} login failed:`, error.response?.data || error.message);
    throw error;
  }
}

async function createMedicalProof(token) {
  console.log('\n📋 Step 1: Patient creates medical record proof');
  try {
    const response = await axios.post(
      `${API_URL}/api/zkp-patient-doctor/patient/create-medical-proof`,
      {
        medicalData: {
          bloodPressure: '120/80',
          heartRate: 75,
          bloodSugar: 95,
          medications: ['Aspirin 100mg', 'Metformin 500mg'],
          allergies: ['Penicillin'],
          diagnoses: ['Type 2 Diabetes', 'Hypertension']
        },
        recordType: 'FULL_RECORD',
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        description: 'Pre-surgery medical records for review'
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    console.log('✅ Medical proof created successfully');
    console.log('  Proof ID:', response.data.proofId);
    console.log('  Commitment:', response.data.commitment);
    console.log('  Merkle Root:', response.data.merkleRoot);
    return response.data.proofId;
  } catch (error) {
    console.error('❌ Failed to create proof:', error.response?.data || error.message);
    throw error;
  }
}

async function getDoctorId(patientToken) {
  console.log('\n👨‍⚕️ Step 2: Getting list of doctors');
  try {
    const response = await axios.get(
      `${API_URL}/api/admin/users`,
      { headers: { Authorization: `Bearer ${patientToken}` } }
    );
    
    const doctors = response.data.users.filter(u => u.role === 'doctor');
    if (doctors.length === 0) {
      throw new Error('No doctors found in the system');
    }
    
    console.log(`✅ Found ${doctors.length} doctor(s)`);
    console.log('  Doctor:', doctors[0].name, '-', doctors[0].email);
    return doctors[0]._id;
  } catch (error) {
    console.error('❌ Failed to get doctors:', error.response?.data || error.message);
    throw error;
  }
}

async function shareProofWithDoctor(token, proofId, doctorId) {
  console.log('\n📤 Step 3: Patient shares proof with doctor');
  try {
    const response = await axios.post(
      `${API_URL}/api/zkp-patient-doctor/patient/share-with-doctor`,
      {
        proofId,
        doctorId,
        accessLevel: 'READ',
        message: 'Please review my medical records for upcoming surgery'
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    console.log('✅ Proof shared successfully');
    console.log('  Message:', response.data.message);
    console.log('  Shared at:', response.data.sharedAt);
  } catch (error) {
    console.error('❌ Failed to share proof:', error.response?.data || error.message);
    throw error;
  }
}

async function getPatientSharedProofs(token) {
  console.log('\n📊 Step 4: Patient views shared proofs');
  try {
    const response = await axios.get(
      `${API_URL}/api/zkp-patient-doctor/patient/shared-proofs`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    console.log(`✅ Found ${response.data.proofs.length} shared proof(s)`);
    response.data.proofs.forEach((proof, idx) => {
      console.log(`\n  Proof ${idx + 1}:`);
      console.log('    Status:', proof.status);
      console.log('    Record Type:', proof.recordType);
      console.log('    Shared with:', proof.sharedWithCount, 'doctor(s)');
      proof.sharedWith.forEach(share => {
        console.log(`    - ${share.doctorName} (${share.status})`);
      });
    });
    
    return response.data.proofs;
  } catch (error) {
    console.error('❌ Failed to get shared proofs:', error.response?.data || error.message);
    throw error;
  }
}

async function getDoctorReceivedProofs(token) {
  console.log('\n📥 Step 5: Doctor views received proofs');
  try {
    const response = await axios.get(
      `${API_URL}/api/zkp-patient-doctor/doctor/received-proofs`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    console.log(`✅ Doctor received ${response.data.count} proof(s)`);
    response.data.proofs.forEach((proof, idx) => {
      console.log(`\n  Proof ${idx + 1}:`);
      console.log('    Patient:', proof.patientName);
      console.log('    Record Type:', proof.recordType);
      console.log('    Status:', proof.status);
      console.log('    Shared At:', new Date(proof.sharedAt).toLocaleString());
      console.log('    Fields:', proof.fieldsIncluded.join(', '));
    });
    
    return response.data.proofs;
  } catch (error) {
    console.error('❌ Failed to get received proofs:', error.response?.data || error.message);
    throw error;
  }
}

async function acknowledgeProof(token, proofId) {
  console.log('\n👁️ Step 6: Doctor acknowledges receipt');
  try {
    await axios.post(
      `${API_URL}/api/zkp-patient-doctor/doctor/acknowledge-proof/${proofId}`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log('✅ Proof acknowledged successfully');
  } catch (error) {
    console.error('❌ Failed to acknowledge:', error.response?.data || error.message);
    throw error;
  }
}

async function verifyMedicalProof(token, proofId) {
  console.log('\n🔍 Step 7: Doctor verifies medical proof (ZKP)');
  try {
    const response = await axios.post(
      `${API_URL}/api/zkp-patient-doctor/doctor/verify-medical-proof`,
      {
        proofId,
        verificationNotes: 'Medical records verified - patient is eligible for surgery'
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    console.log('✅ Medical proof verified successfully');
    console.log('  Valid:', response.data.valid);
    console.log('  Patient:', response.data.patientName);
    console.log('  Record Type:', response.data.recordType);
    console.log('  Confidence:', response.data.details.confidence + '%');
    console.log('  Fields Verified:', response.data.details.fieldsIncluded.join(', '));
    console.log('  Privacy Note:', response.data.details.privacyNote);
  } catch (error) {
    console.error('❌ Failed to verify proof:', error.response?.data || error.message);
    throw error;
  }
}

async function revokeProof(token, proofId) {
  console.log('\n🚫 Step 8: Patient revokes proof access');
  try {
    await axios.delete(
      `${API_URL}/api/zkp-patient-doctor/patient/revoke-proof/${proofId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log('✅ Proof revoked successfully');
  } catch (error) {
    console.error('❌ Failed to revoke proof:', error.response?.data || error.message);
    throw error;
  }
}

async function runTests() {
  console.log('==========================================');
  console.log('🧪 Testing Situation 2: Patient-to-Doctor ZKP');
  console.log('==========================================');

  try {
    // Login
    patientToken = await login('patient@example.com', 'patient123', 'Patient');
    doctorToken = await login('doctor@example.com', 'doctor123', 'Doctor');

    // Create proof
    proofId = await createMedicalProof(patientToken);

    // Get doctor ID
    const doctorId = await getDoctorId(patientToken);

    // Share with doctor
    await shareProofWithDoctor(patientToken, proofId, doctorId);

    // Patient views shared proofs
    await getPatientSharedProofs(patientToken);

    // Doctor views received proofs
    const receivedProofs = await getDoctorReceivedProofs(doctorToken);

    if (receivedProofs.length > 0) {
      // Doctor acknowledges
      await acknowledgeProof(doctorToken, receivedProofs[0].id);

      // Doctor verifies
      await verifyMedicalProof(doctorToken, receivedProofs[0].id);

      // Patient views updated status
      await getPatientSharedProofs(patientToken);

      // Optional: Revoke access
      // await revokeProof(patientToken, proofId);
    }

    console.log('\n==========================================');
    console.log('✅ All tests passed successfully!');
    console.log('==========================================\n');

  } catch (error) {
    console.log('\n==========================================');
    console.log('❌ Tests failed');
    console.log('==========================================\n');
    process.exit(1);
  }
}

// Run tests
runTests();
