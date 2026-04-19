/**
 * Create Comprehensive Test Donors for Both Hospitals
 * 
 * This creates multiple donors with various organ types and blood types
 * to test different matching scenarios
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
  publicMetadata: mongoose.Schema.Types.Mixed,
  zkpProof: mongoose.Schema.Types.Mixed
}, { timestamps: true });

const DonorRecord = mongoose.model('DonorRecord', DonorRecordSchema);

const MONGODB_URI = 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';

// Comprehensive donor configurations
const donorConfigs = {
  HOSP001: [
    { bloodGroup: 'O+', organType: 'KIDNEY', score: 85 },
    { bloodGroup: 'A+', organType: 'LIVER', score: 92 },
    { bloodGroup: 'B+', organType: 'HEART', score: 88 },
    { bloodGroup: 'O+', organType: 'LUNG', score: 90 },
    { bloodGroup: 'AB+', organType: 'PANCREAS', score: 87 },
    { bloodGroup: 'A-', organType: 'KIDNEY', score: 82 }
  ],
  HOSP002: [
    { bloodGroup: 'O+', organType: 'KIDNEY', score: 78 },
    { bloodGroup: 'AB+', organType: 'HEART', score: 88 },
    { bloodGroup: 'O+', organType: 'LUNG', score: 85 },
    { bloodGroup: 'B+', organType: 'LIVER', score: 91 },
    { bloodGroup: 'A+', organType: 'PANCREAS', score: 83 },
    { bloodGroup: 'O-', organType: 'KIDNEY', score: 95 }
  ]
};

async function createComprehensiveDonors() {
  try {
    console.log('🔗 Connecting to MongoDB Atlas...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    // Clear existing donors
    console.log('🗑️  Clearing existing donors...');
    await DonorRecord.deleteMany({ 
      hospitalId: { $in: ['HOSP001', 'HOSP002'] } 
    });
    console.log('✅ Cleared existing donors\n');
    
    let totalCreated = 0;
    
    for (const [hospitalId, configs] of Object.entries(donorConfigs)) {
      console.log(`\n📋 Creating donors for ${hospitalId}...`);
      
      for (let i = 0; i < configs.length; i++) {
        const config = configs[i];
        const timestamp = Date.now() + i;
        
        const donor = {
          hospitalId,
          donorId: `DONOR_${hospitalId}_${timestamp}`,
          encryptedData: `encrypted-patient-data-${hospitalId}-${i}`,
          medicalInfo: {
            bloodGroup: config.bloodGroup,
            organType: config.organType,
            tissueType: 'HLA-A2, HLA-B27',
            viralScreening: {
              hiv: 'NEGATIVE',
              hepatitisB: 'NEGATIVE',
              hepatitisC: 'NEGATIVE'
            },
            organFunctionScore: config.score,
            infectionTestResults: {
              hiv: false,
              hepatitisB: false,
              hepatitisC: false
            },
            eligibilityScore: config.score,
            lastExaminationDate: new Date()
          },
          legalConsent: {
            consentGiven: true,
            consentDate: new Date().toISOString(),
            witnessName: 'Dr. Smith',
            documentHash: `0x${timestamp}`
          },
          status: 'AVAILABLE',
          publicMetadata: {
            organType: config.organType,
            bloodGroupCompatible: true,
            eligibilityScore: config.score,
            availabilityTimestamp: new Date(),
            hospitalId
          },
          zkpProof: {
            proofId: `ZKP_${hospitalId}_${timestamp}`,
            commitment: `commitment-${timestamp}`,
            proof: `proof-${timestamp}`,
            generatedAt: new Date()
          }
        };
        
        await DonorRecord.create(donor);
        console.log(`  ✅ Created: ${config.bloodGroup} ${config.organType} (Score: ${config.score})`);
        totalCreated++;
      }
    }
    
    console.log(`\n\n🎉 SUCCESS! Created ${totalCreated} comprehensive test donors`);
    console.log('\n📊 Summary:');
    console.log(`   HOSP001: ${donorConfigs.HOSP001.length} donors`);
    console.log(`   HOSP002: ${donorConfigs.HOSP002.length} donors`);
    
    console.log('\n📋 Available organ types:');
    const organTypes = new Set();
    Object.values(donorConfigs).forEach(configs => {
      configs.forEach(c => organTypes.add(c.organType));
    });
    console.log(`   ${Array.from(organTypes).join(', ')}`);
    
    console.log('\n🩸 Available blood types:');
    const bloodTypes = new Set();
    Object.values(donorConfigs).forEach(configs => {
      configs.forEach(c => bloodTypes.add(c.bloodGroup));
    });
    console.log(`   ${Array.from(bloodTypes).join(', ')}`);
    
    console.log('\n✅ You can now test various request scenarios!\n');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Disconnected from MongoDB');
  }
}

createComprehensiveDonors();
