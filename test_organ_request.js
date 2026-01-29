const OrganAllocation = artifacts.require("OrganAllocation");

module.exports = async function(callback) {
  try {
    const organAllocation = await OrganAllocation.at('0x354B386102C7C1d2fba75396aAE6f209Acb181A3');
    
    const patientAddr = '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
    const patientPrivateKey = '0x84842dc3a9dc7f08e876be4bf9745495a48a48a7ee38b24b20aa0ee0b9395c69';
    
    console.log('\n🧪 Testing organ request creation from patient account...');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`Patient Address: ${patientAddr}`);
    console.log(`OrganAllocation Contract: 0x354B386102C7C1d2fba75396aAE6f209Acb181A3`);
    
    // Enum values
    const OrganType = { HEART: 0, LUNG: 1, LIVER: 2, KIDNEY: 3, PANCREAS: 4, INTESTINE: 5, CORNEA: 6 };
    const Urgency = { ROUTINE: 0, PRIORITY: 1, URGENT: 2, EMERGENT: 3 };
    const BloodType = { A_POSITIVE: 0, A_NEGATIVE: 1, B_POSITIVE: 2, B_NEGATIVE: 3, AB_POSITIVE: 4, AB_NEGATIVE: 5, O_POSITIVE: 6, O_NEGATIVE: 7 };
    
    console.log('\n📝 Creating organ request...');
    console.log('   Organ: KIDNEY (2)');
    console.log('   Urgency: URGENT (2)');
    console.log('   Blood Type: AB_POSITIVE (4)');
    console.log('   Notes: Test request from Truffle');
    
    const tx = await organAllocation.createOrganRequest(
      OrganType.KIDNEY,
      Urgency.URGENT,
      BloodType.AB_POSITIVE,
      "Test request from Truffle",
      { from: patientAddr }
    );
    
    console.log('\n✅ Transaction successful!');
    console.log(`   Transaction Hash: ${tx.tx}`);
    console.log(`   Block Number: ${tx.receipt.blockNumber}`);
    console.log(`   Gas Used: ${tx.receipt.gasUsed}`);
    
    if (tx.logs && tx.logs.length > 0) {
      console.log('\n📊 Events emitted:');
      tx.logs.forEach(log => {
        console.log(`   - ${log.event}`);
        if (log.event === 'OrganRequestCreated') {
          console.log(`     Request ID: ${log.args.requestId.toString()}`);
          console.log(`     Patient: ${log.args.patientAddress}`);
        }
      });
    }
    
    console.log('\n═══════════════════════════════════════════════════════════════\n');
    
    callback();
  } catch (error) {
    console.error('\n❌ Error creating organ request:');
    console.error(error.message);
    console.log('\n═══════════════════════════════════════════════════════════════\n');
    callback(error);
  }
};
