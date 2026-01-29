const axios = require('axios');

async function testAllocationAPI() {
  try {
    console.log('🔍 Testing allocation API endpoint...\n');
    
    // You need to replace this with a valid admin token from your browser
    const token = 'YOUR_ADMIN_TOKEN_HERE';
    
    console.log('📡 Making request to: http://localhost:5000/api/admin/allocations/pending');
    
    const response = await axios.get('http://localhost:5000/api/admin/allocations/pending', {
      params: { page: 1, limit: 10 },
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('\n✅ Response received:');
    console.log('Status:', response.status);
    console.log('Success:', response.data.success);
    console.log('Data count:', response.data.data?.length || 0);
    console.log('\n📋 Allocations:');
    
    if (response.data.data && response.data.data.length > 0) {
      response.data.data.forEach((match, idx) => {
        console.log(`\n${idx + 1}. ${match.patient?.name || 'Unknown'} - ${match.patient?.organNeeded || 'Unknown'}`);
        console.log(`   Urgency: ${match.urgencyLevel || 'Unknown'}`);
        console.log(`   Compatibility: ${match.compatibilityScore || 0}%`);
        console.log(`   Match ID: ${match.matchId || 'Unknown'}`);
      });
    } else {
      console.log('   No allocations returned');
    }
    
    console.log('\n\n🎯 Full response data:');
    console.log(JSON.stringify(response.data, null, 2));
    
  } catch (error) {
    console.error('\n❌ Error:');
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    } else {
      console.error(error.message);
    }
    
    if (error.response?.status === 401) {
      console.log('\n⚠️  Authentication failed. To test:');
      console.log('1. Log into your admin dashboard in the browser');
      console.log('2. Open browser DevTools (F12)');
      console.log('3. Go to Application tab → Local Storage');
      console.log('4. Copy the value of "medlink_auth_token"');
      console.log('5. Replace YOUR_ADMIN_TOKEN_HERE in this file with that token');
      console.log('6. Run this script again');
    }
  }
}

testAllocationAPI();
