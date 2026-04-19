const mongoose = require('mongoose');

mongoose.connect('mongodb://localhost:27017/organ-donation-zkp');

const HospitalSchema = new mongoose.Schema({}, { strict: false });
const Hospital = mongoose.model('Hospital', HospitalSchema);

async function checkHospitals() {
  const hospitals = await Hospital.find({});
  console.log('\n📋 Total hospitals:', hospitals.length);
  hospitals.forEach(h => {
    console.log(`  - ${h.hospitalId}: ${h.name} (status: ${h.status}, dataSharing: ${h.dataSharing?.enabled})`);
  });
  
  const active = await Hospital.find({ status: 'active', 'dataSharing.enabled': true });
  console.log('\n✅ Active hospitals with data sharing:', active.length);
  active.forEach(h => {
    console.log(`  - ${h.hospitalId}: ${h.name}`);
  });
  
  process.exit(0);
}

checkHospitals();
