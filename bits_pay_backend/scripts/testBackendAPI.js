const axios = require('axios');

async function testBackendAPI() {
  try {
    console.log('🧪 [Test] Testing backend API endpoints...');
    
    const baseUrl = 'http://localhost:3000/api';
    
    // Test health endpoint
    console.log('\n1️⃣ [Test] Testing health endpoint...');
    try {
      const healthResponse = await axios.get(`${baseUrl}/health`);
      console.log(`   ✅ Health check: ${healthResponse.data.message}`);
    } catch (error) {
      console.log(`   ❌ Health check failed: ${error.message}`);
    }
    
    // Test auth health
    console.log('\n2️⃣ [Test] Testing auth health...');
    try {
      const authHealthResponse = await axios.get(`${baseUrl}/auth/health`);
      console.log(`   ✅ Auth health: ${authHealthResponse.data.message}`);
      console.log(`   📊 Students: ${authHealthResponse.data.students}`);
      console.log(`   👤 Users: ${authHealthResponse.data.users}`);
    } catch (error) {
      console.log(`   ❌ Auth health failed: ${error.message}`);
    }
    
    // Test student fees endpoint
    console.log('\n3️⃣ [Test] Testing student fees endpoint...');
    const testHallTicket = '23C31A0594';
    try {
      const feesResponse = await axios.get(`${baseUrl}/firebase/student/${testHallTicket}/fees`);
      console.log(`   ✅ Fees for ${testHallTicket}:`);
      console.log(`   📊 Success: ${feesResponse.data.success}`);
      console.log(`   📊 Fee heads count: ${feesResponse.data.count}`);
      
      if (feesResponse.data.feeHeads && feesResponse.data.feeHeads.length > 0) {
        console.log(`   💰 Fee breakdown:`);
        feesResponse.data.feeHeads.forEach((fee, index) => {
          console.log(`      ${index + 1}. ${fee.name}: Total ₹${fee.total}, Paid ₹${fee.paid}, Due ₹${fee.due}`);
        });
      } else {
        console.log(`   ❌ No fee heads found`);
      }
    } catch (error) {
      console.log(`   ❌ Fees endpoint failed: ${error.message}`);
    }
    
    // Test another student
    console.log('\n4️⃣ [Test] Testing another student...');
    const testHallTicket2 = '25C31A0119';
    try {
      const feesResponse2 = await axios.get(`${baseUrl}/firebase/student/${testHallTicket2}/fees`);
      console.log(`   ✅ Fees for ${testHallTicket2}:`);
      console.log(`   📊 Success: ${feesResponse2.data.success}`);
      console.log(`   📊 Fee heads count: ${feesResponse2.data.count}`);
      
      if (feesResponse2.data.feeHeads && feesResponse2.data.feeHeads.length > 0) {
        console.log(`   💰 Fee breakdown:`);
        feesResponse2.data.feeHeads.forEach((fee, index) => {
          console.log(`      ${index + 1}. ${fee.name}: Total ₹${fee.total}, Paid ₹${fee.paid}, Due ₹${fee.due}`);
        });
      } else {
        console.log(`   ❌ No fee heads found`);
      }
    } catch (error) {
      console.log(`   ❌ Fees endpoint failed: ${error.message}`);
    }
    
    // Test student profile
    console.log('\n5️⃣ [Test] Testing student profile...');
    try {
      const profileResponse = await axios.get(`${baseUrl}/firebase/student/${testHallTicket}/profile`);
      console.log(`   ✅ Profile for ${testHallTicket}:`);
      console.log(`   📊 Success: ${profileResponse.data.success}`);
      if (profileResponse.data.student) {
        const student = profileResponse.data.student;
        console.log(`   👤 Name: ${student.name}`);
        console.log(`   🎓 Course: ${student.course}`);
        console.log(`   📧 Email: ${student.email}`);
        console.log(`   💰 Total Outstanding: ₹${student.totalOutstanding || 0}`);
        console.log(`   💰 Total Paid: ₹${student.totalPaid || 0}`);
      }
    } catch (error) {
      console.log(`   ❌ Profile endpoint failed: ${error.message}`);
    }
    
    console.log('\n🎉 [Test] Backend API testing completed!');
    
  } catch (error) {
    console.error('❌ [Test] Error testing backend API:', error.message);
  }
}

// Run the test
testBackendAPI();
