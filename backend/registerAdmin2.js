/**
 * Register Admin2 User for Hospital Interoperability
 * This script creates a second admin account representing another hospital
 */

const mongoose = require('mongoose');

// MongoDB connection
const MONGODB_URI = 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';

// Admin2 details
const admin2Data = {
  walletAddress: '0xd06BdFdfe11e5C7f09e5deBd109d1B5810190997',
  name: 'Admin2',
  email: 'd.gani2604@gmail.com',
  role: 'admin',
  hospitalId: 'HOSP002',
  verified: true
};

// Hospital2 details
const hospital2Data = {
  hospitalId: 'HOSP002',
  name: 'City Medical Center',
  location: {
    address: '456 Healthcare Boulevard',
    city: 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
    zipCode: '400001'
  },
  contactInfo: {
    email: 'contact@citymedical.com',
    phone: '+91-22-12345678',
    emergencyContact: '+91-22-87654321'
  },
  fhirEndpoint: 'https://citymedical.com/fhir',
  hl7Endpoint: 'https://citymedical.com/hl7',
  status: 'active',
  connectionStatus: 'connected',
  capabilities: ['FHIR', 'HL7', 'ZKP', 'Emergency Transfer'],
  dataSharing: {
    enabled: true,
    permissions: ['read:donors', 'read:organs', 'read:ehr', 'request:emergency']
  },
  statistics: {
    totalExchanges: 0,
    successfulExchanges: 0,
    failedExchanges: 0
  }
};

async function registerAdmin2() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Define User Schema (inline for this script)
    const UserSchema = new mongoose.Schema({
      walletAddress: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      email: { type: String, required: true },
      role: { type: String, enum: ['admin', 'doctor', 'patient'], required: true },
      hospitalId: { type: String },
      verified: { type: Boolean, default: false }
    }, { timestamps: true });

    const User = mongoose.models.User || mongoose.model('User', UserSchema);

    // Define Hospital Schema
    const HospitalSchema = new mongoose.Schema({
      hospitalId: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      location: {
        address: { type: String, required: true },
        city: { type: String, required: true },
        state: { type: String, required: true },
        country: { type: String, required: true },
        zipCode: { type: String, required: true }
      },
      contactInfo: {
        email: { type: String, required: true },
        phone: { type: String, required: true },
        emergencyContact: { type: String, required: true }
      },
      fhirEndpoint: { type: String },
      hl7Endpoint: { type: String },
      status: { type: String, enum: ['active', 'inactive', 'pending'], default: 'pending' },
      connectionStatus: { type: String, enum: ['connected', 'disconnected', 'error'], default: 'disconnected' },
      capabilities: [{ type: String }],
      dataSharing: {
        enabled: { type: Boolean, default: false },
        permissions: [{ type: String }]
      },
      statistics: {
        totalExchanges: { type: Number, default: 0 },
        successfulExchanges: { type: Number, default: 0 },
        failedExchanges: { type: Number, default: 0 }
      }
    }, { timestamps: true });

    const Hospital = mongoose.models.Hospital || mongoose.model('Hospital', HospitalSchema);

    // Check if Admin2 already exists
    const existingUser = await User.findOne({ walletAddress: admin2Data.walletAddress });
    if (existingUser) {
      console.log('⚠️  Admin2 user already exists');
      console.log('📋 Existing user:', existingUser);
    } else {
      // Create Admin2 user
      const admin2User = await User.create(admin2Data);
      console.log('✅ Admin2 user created successfully');
      console.log('📋 User details:', {
        walletAddress: admin2User.walletAddress,
        name: admin2User.name,
        email: admin2User.email,
        role: admin2User.role,
        hospitalId: admin2User.hospitalId
      });
    }

    // Check if Hospital2 already exists
    const existingHospital = await Hospital.findOne({ hospitalId: hospital2Data.hospitalId });
    if (existingHospital) {
      console.log('\n⚠️  Hospital2 already exists');
      console.log('🏥 Existing hospital:', existingHospital);
    } else {
      // Create Hospital2 record
      const hospital2 = await Hospital.create(hospital2Data);
      console.log('\n✅ Hospital2 created successfully');
      console.log('🏥 Hospital details:', {
        hospitalId: hospital2.hospitalId,
        name: hospital2.name,
        city: hospital2.location.city,
        status: hospital2.status,
        capabilities: hospital2.capabilities
      });
    }

    console.log('\n🎉 Admin2 registration complete!');
    console.log('\n📝 Next Steps:');
    console.log('1. Connect MetaMask with wallet: 0xd06BdFdfe11e5C7f09e5deBd109d1B5810190997');
    console.log('2. Login to the application');
    console.log('3. You will see Admin2 dashboard with Hospital Interoperability features');
    console.log('4. You can send ZKP requests to Admin1 (main hospital)\n');

    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

// Run the registration
registerAdmin2();
