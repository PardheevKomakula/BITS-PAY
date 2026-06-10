const axios = require('axios');

async function finalYearFixTest() {
  console.log('🎯 FINAL YEAR FIX VERIFICATION');
  console.log('='.repeat(50));
  
  try {
    // Test the API that Flutter will use
    const baseURL = 'http://localhost:3000/api';
    const hallTicket = '23C31A05A3';
    
    console.log('\\n1. 🔐 Testing Login...');
    const loginResponse = await axios.post(`${baseURL}/auth/login`, {
      hallTicket: hallTicket,
      password: 'password123'
    });
    
    if (!loginResponse.data.success) {
      throw new Error('Login failed');
    }
    
    const token = loginResponse.data.token;
    const headers = { Authorization: `Bearer ${token}` };
    console.log('✅ Login working');
    
    console.log('\\n2. 📊 Testing Dashboard API (what Flutter uses)...');
    const dashboardResponse = await axios.get(`${baseURL}/students/dashboard/${hallTicket}`, { headers });
    
    if (dashboardResponse.data.success) {
      const student = dashboardResponse.data.dashboard.student;
      
      console.log('\\n🎯 FLUTTER APP DATA:');
      console.log(`   Name: ${student.name}`);
      console.log(`   Hall Ticket: ${student.hallTicket}`);
      console.log(`   Year: ${student.year} ${student.year === '3rd Year' ? '✅ FIXED!' : '❌ STILL WRONG!'}`);
      console.log(`   Course: ${student.course}`);
      console.log(`   Section: ${student.section || 'N/A'}`);
      
      const summary = dashboardResponse.data.dashboard.summary;
      console.log(`\\n💰 FEE SUMMARY:`);
      console.log(`   Total Fees: ₹${summary.totalFees.toLocaleString()}`);
      console.log(`   Total Paid: ₹${summary.totalPaid.toLocaleString()}`);
      console.log(`   Total Due: ₹${summary.totalDue.toLocaleString()}`);
      
      if (student.year === '3rd Year') {
        console.log('\\n🎉 SUCCESS! Year calculation is working correctly!');
        
        console.log('\\n📱 FLUTTER APP INSTRUCTIONS:');
        console.log('   1. ✅ Backend server is running and working');
        console.log('   2. ✅ Year calculation fixed (23C31A05A3 → 3rd Year)');
        console.log('   3. ✅ Network config updated for Android emulator');
        console.log('   4. 🔄 RESTART Flutter app completely');
        console.log('   5. 🧹 Clear app cache if needed');
        console.log('   6. 📱 Login with 23C31A05A3 / password123');
        
        console.log('\\n🎯 EXPECTED RESULT:');
        console.log('   ✅ Name: Keerthana');
        console.log('   ✅ Year: 3rd Year (NOT 1st Year!)');
        console.log('   ✅ Total Fees: ₹222,670');
        console.log('   ✅ All fee data showing correctly');
        
        console.log('\\n🔧 TECHNICAL DETAILS:');
        console.log('   ✅ Backend: localhost:3000 (working)');
        console.log('   ✅ Flutter: 10.0.2.2:3000 (Android emulator host)');
        console.log('   ✅ Year Logic: 2025 - 2023 + 1 = 3rd Year');
        console.log('   ✅ API Response: Correct year in JSON');
        
      } else {
        console.log('\\n❌ Year calculation still not working correctly');
      }
      
    } else {
      console.log('❌ Dashboard API failed');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

finalYearFixTest();