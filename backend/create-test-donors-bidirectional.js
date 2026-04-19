/**
 * Create Test Donors for Both Hospitals (Bidirectional Testing)
 * 
 * This script creates donor records in both HOSP001 and HOSP002
 * so we can test bidirectional requests:
 * - HOSP002 can request from HOSP001's donors
 * - HOSP001 can request from HOSP002's donors
 */

const mongoose = require('mongoose');

// Define DonorRecord schema inline
const DonorRecordSchema = new mongoose.Schema({
  hospitalId: String,
  donorId: String,
  encryptedData: String,
  medicalInfo: {
    bloodGroup: String,
    organType: String,
    tissueType: String,
    viralScreening: mongoose.Schema.Types.Mixed,
    organFunctionScore: Number,
    infectionTestResults: mongoose.Schema.Types.Mixed,
    eligibilityScore: Number,
    lastExaminationDate: Date
  },
  legalConsent: mongoose.Schema.Types.Mixed,
  status: String,
  publicMetadata: mongoose.Schema.Types.Mixed
}, { timestamps: true });

const DonorRecord = mongoose.model('DonorRecord', DonorRecordSchema);

const MONGODB_URI = 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';

async function createTestDonors() {
  try {
    console.log('🔗 Connecting to MongoDB Atlas...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    // ==========================================
    // DONORS FOR HOSP001 (Main Hospital)
    // ==========================================
    const hosp001Donors = [
      {
        hospitalId: 'HOSP001',
        donorId: `DONOR_HOSP001_${Date.now()}_1`,
        encryptedData: 'encrypted-patient-data-hosp001-donor1',
        medicalInfo: {
          bloodGroup: 'O+',
          organType: 'KIDNEY',
          tissueType: 'HLA-A2, HLA-B27',
          viralScreening: {
            hiv: 'NEGATIVE',
            hepatitisB: 'NEGATIVE',
            hepatitisC: 'NEGATIVE'
          },
          organFunctionScore: 85,
          infectionTestResults: {
            hiv: false,
            hepatitisB: false,
            hepatitisC: false
          },
          eligibilityScore: 90,
          lastExaminationDate: new Date()
        },
        legalConsent: {
          consentGiven: true,
          consentDate: new Date().toISOString(),
          witnessName: 'Dr. Smith',
          documentHash: '0xabcdef123456'
        },
        status: 'AVAILABLE',
        publicMetadata: {
          organType: 'KIDNEY',
          bloodGroupCompatible: true,
          eligibilityScore: 85,
          availabilityTimestamp: new Date(),
          hospitalId: 'HOSP001'
        },
        zkpProof: {
          proofId: `ZKP_HOSP001_DONOR_${Date.now()}_1`,
          commitment: 'proof-commitment-1',
          proof: 'proof-data-1',
          generatedAt: new Date()
        }
      },
      {
        hospitalId: 'HOSP001',
        donorId: `DONOR_HOSP001_${Date.now()}_2`,
        encryptedData: 'encrypted-patient-data-hosp001-donor2',
        medicalInfo: {
          bloodGroup: 'A+',
          organType: 'LIVER',
          tissueType: 'HLA-A1, HLA-B8',
          viralScreening: {
            hiv: 'NEGATIVE',
            hepatitisB: 'NEGATIVE',
            hepatitisC: 'NEGATIVE'
          },
          organFunctionScore: 92,
          infectionTestResults: {
            hiv: false,
            hepatitisB: false,
            hepatitisC: false
          },
          eligibilityScore: 95,
          lastExaminationDate: new Date()
        },
        legalConsent: {
          consentGiven: true,
          consentDate: new Date().toISOString(),
          witnessName: 'Dr. Johnson',
          documentHash: '0x123456abcdef'
        },
        status: 'AVAILABLE',
        publicMetadata: {
          organType: 'LIVER',
          bloodGroupCompatible: true,
          eligibilityScore: 92,
          availabilityTimestamp: new Date(),
          hospitalId: 'HOSP001'
        },
        zkpProof: {
          proofId: `ZKP_HOSP001_DONOR_${Date.now()}_2`,
          commitment: 'proof-commitment-2',
          proof: 'proof-data-2',
          generatedAt: new Date()
        }
      }
    ];
    
    // ==========================================
    // DONORS FOR HOSP002 (City Medical Center)
    // ==========================================
    const hosp002Donors = [
      {
        hospitalId: 'HOSP002',
        donorId: `DONOR_HOSP002_${Date.now()}_1`,
        encryptedData: 'encrypted-patient-data-hosp002-donor1',
        medicalInfo: {
          bloodGroup: 'B+',
          organType: 'KIDNEY',
          tissueType: 'HLA-A3, HLA-B7',
          viralScreening: {
            hiv: 'NEGATIVE',
            hepatitisB: 'NEGATIVE',
            hepatitisC: 'NEGATIVE'
          },
          organFunctionScore: 78,
          infectionTestResults: {
            hiv: false,
            hepatitisB: false,
            hepatitisC: false
          },
          eligibilityScore: 82,
          lastExaminationDate: new Date()
        },
        legalConsent: {
          consentGiven: true,
          consentDate: new Date().toISOString(),
          witnessName: 'Dr. Patel',
          documentHash: '0x789abc456def'
        },
        status: 'AVAILABLE',
        publicMetadata: {
          organType: 'KIDNEY',
          bloodGroupCompatible: true,
          eligibilityScore: 78,
          availabilityTimestamp: new Date(),
          hospitalId: 'HOSP002'
        },
        zkpProof: {
          proofId: `ZKP_HOSP002_DONOR_${Date.now()}_1`,
          commitment: 'proof-commitment-3',
          proof: 'proof-data-3',
          generatedAt: new Date()
        }
      },
      {
        hospitalId: 'HOSP002',
        donorId: `DONOR_HOSP002_${Date.now()}_2`,
        encryptedData: 'encrypted-patient-data-hosp002-donor2',
        medicalInfo: {
          bloodGroup: 'AB+',
          organType: 'HEART',
          tissueType: 'HLA-A24, HLA-B35',
          viralScreening: {
            hiv: 'NEGATIVE',
            hepatitisB: 'NEGATIVE',
            hepatitisC: 'NEGATIVE'
          },
          organFunctionScore: 88,
          infectionTestResults: {
            hiv: false,
            hepatitisB: false,
            hepatitisC: false
          },
          eligibilityScore: 90,
          lastExaminationDate: new Date()
        },
        legalConsent: {
          consentGiven: true,
          consentDate: new Date().toISOString(),
          witnessName: 'Dr. Kumar',
          documentHash: '0xfedcba987654'
        },
        status: 'AVAILABLE',
        publicMetadata: {
          organType: 'HEART',
          bloodGroupCompatible: true,
          eligibilityScore: 88,
          availabilityTimestamp: new Date(),
          hospitalId: 'HOSP002'
        },
        zkpProof: {
          proofId: `ZKP_HOSP002_DONOR_${Date.now()}_2`,
          commitment: 'proof-commitment-4',
          proof: 'proof-data-4',
          generatedAt: new Date()
        }
      }
    ];
    
    // Delete ALL existing donors (including those with null proofId)
    console.log('🗑️  Removing ALL existing donors...');
    const deleteResult = await DonorRecord.deleteMany({});
    console.log(`✅ Removed ${deleteResult.deletedCount} existing donor records\n`);
    
    // Create HOSP001 donors
    console.log('📝 Creating donors for HOSP001...');
    for (let i = 0; i < hosp001Donors.length; i++) {
      const donor = hosp001Donors[i];
      // Add unique timestamp to proofId
      donor.zkpProof.proofId = `ZKP_HOSP001_DONOR_${Date.now()}_${i}`;
      await new Promise(resolve => setTimeout(resolve, 10)); // Small delay for unique timestamp
      const created = await DonorRecord.create(donor);
      console.log(`   ✅ Created: ${created.donorId} (${donor.medicalInfo.organType}, ${donor.medicalInfo.bloodGroup})`);
    }
    
    // Create HOSP002 donors
    console.log('\n📝 Creating donors for HOSP002...');
    for (let i = 0; i < hosp002Donors.length; i++) {
      const donor = hosp002Donors[i];
      // Add unique timestamp to proofId
      donor.zkpProof.proofId = `ZKP_HOSP002_DONOR_${Date.now()}_${i}`;
      await new Promise(resolve => setTimeout(resolve, 10)); // Small delay for unique timestamp
      const created = await DonorRecord.create(donor);
      console.log(`   ✅ Created: ${created.donorId} (${donor.medicalInfo.organType}, ${donor.medicalInfo.bloodGroup})`);
    }
    
    console.log('\n✅ All test donors created successfully!');
    console.log('\n📊 Summary:');
    console.log(`   HOSP001: ${hosp001Donors.length} donors (O+ KIDNEY, A+ LIVER)`);
    console.log(`   HOSP002: ${hosp002Donors.length} donors (B+ KIDNEY, AB+ HEART)`);
    console.log('\n🔄 Bidirectional Testing Ready:');
    console.log('   ✅ HOSP002 can request organs from HOSP001');
    console.log('   ✅ HOSP001 can request organs from HOSP002');
    
  } catch (error) {
    console.error('❌ Error creating test donors:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

createTestDonors();
