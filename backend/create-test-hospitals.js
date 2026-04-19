const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB Atlas (same as backend)
const mongoUri = process.env.MONGODB_URI || 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';
console.log('Connecting to:', mongoUri.replace(/\/\/[^:]+:[^@]+@/, '//***:***@'));

mongoose.connect(mongoUri, {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const HospitalSchema = new mongoose.Schema({
  hospitalId: String,
  name: String,
  location: {
    address: String,
    city: String,
    state: String,
    country: String,
    zipCode: String
  },
  contactInfo: {
    email: String,
    phone: String,
    emergencyContact: String
  },
  status: String,
  connectionStatus: String,
  capabilities: [String],
  dataSharing: {
    enabled: Boolean,
    permissions: [String]
  },
  statistics: {
    totalExchanges: Number,
    successfulExchanges: Number,
    failedExchanges: Number
  }
}, { timestamps: true });

const Hospital = mongoose.model('Hospital', HospitalSchema);

async function createTestHospitals() {
  try {
    console.log('Creating test hospitals...');
    
    // Check if hospitals already exist
    const existingHosp001 = await Hospital.findOne({ hospitalId: 'HOSP001' });
    const existingHosp002 = await Hospital.findOne({ hospitalId: 'HOSP002' });
    
    if (!existingHosp001) {
      const hosp001 = await Hospital.create({
        hospitalId: 'HOSP001',
        name: 'Main Hospital',
        location: {
          address: '123 Medical Drive',
          city: 'Springfield',
          state: 'IL',
          country: 'USA',
          zipCode: '62701'
        },
        contactInfo: {
          email: 'contact@mainhospital.org',
          phone: '+1-555-0001',
          emergencyContact: '+1-555-0002'
        },
        status: 'active',
        connectionStatus: 'connected',
        capabilities: ['organ-donation', 'zkp-sharing', 'emergency-transfer'],
        dataSharing: {
          enabled: true,
          permissions: ['donor-info', 'recipient-info', 'organ-allocation']
        },
        statistics: {
          totalExchanges: 0,
          successfulExchanges: 0,
          failedExchanges: 0
        }
      });
      console.log('✅ Created HOSP001 - Main Hospital');
    } else {
      console.log('ℹ️  HOSP001 already exists');
    }
    
    if (!existingHosp002) {
      const hosp002 = await Hospital.create({
        hospitalId: 'HOSP002',
        name: 'City Medical Center',
        location: {
          address: '456 Healthcare Boulevard',
          city: 'Springfield',
          state: 'IL',
          country: 'USA',
          zipCode: '62702'
        },
        contactInfo: {
          email: 'contact@citymedical.org',
          phone: '+1-555-0003',
          emergencyContact: '+1-555-0004'
        },
        status: 'active',
        connectionStatus: 'connected',
        capabilities: ['organ-donation', 'zkp-sharing', 'emergency-transfer'],
        dataSharing: {
          enabled: true,
          permissions: ['donor-info', 'recipient-info', 'organ-allocation']
        },
        statistics: {
          totalExchanges: 0,
          successfulExchanges: 0,
          failedExchanges: 0
        }
      });
      console.log('✅ Created HOSP002 - City Medical Center');
    } else {
      console.log('ℹ️  HOSP002 already exists');
    }
    
    // List all hospitals
    const allHospitals = await Hospital.find({});
    console.log('\n📋 All hospitals in database:');
    allHospitals.forEach(h => {
      console.log(`  - ${h.hospitalId}: ${h.name} (${h.location.city}, ${h.location.state})`);
    });
    
    console.log('\n✅ Hospital setup complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating hospitals:', error);
    process.exit(1);
  }
}

createTestHospitals();
