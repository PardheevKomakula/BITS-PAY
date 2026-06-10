const axios = require('axios');

async function debugAPIResponse() {
  try {
    const baseURL = 'http://localhost:3000/api';
    const hallTicket = '23C31A05A3';
    
    console.log('🔍 DEBUGGING API RESPONSE FOR FLUTTER APP');
    console.log('='.repeat(50));
    
    // Step 1: Login
    console.log('\n1. 🔐 TESTING LOGIN...');
    const loginResponse = await axios.post(`${baseURL}/auth/login`, {
      hallTicket: hallTicket,
      password: 'password123'
    });
    
    console.log('Login Response Status:', loginResponse.status);
    console.log('Login Response Data:');
    console.log(JSON.stringify(loginResponse.data, null, 2));
    
    if (!loginResponse.data.success) {
      console.log('❌ Login failed, stopping test');
      return;
    }
    
    const token = loginResponse.data.token;
    const headers = { Authorization: `Bearer ${token}` };
    
    // Step 2: Dashboard API
    console.log('\n2. 📊 TESTING DASHBOARD API...');
    const dashboardResponse = await axios.get(`${baseURL}/students/dashboard/${hallTicket}`, { headers });
    
    console.log('Dashboard Response Status:', dashboardResponse.status);
    console.log('Dashboard Response Headers:', dashboardResponse.headers['content-type']);
    
    // Check if response is complete
    const responseText = JSON.stringify(dashboardResponse.data);
    console.log('Response Size:', responseText.length, 'characters');
    
    if (dashboardResponse.data.success) {
      console.log('\n✅ DASHBOARD API SUCCESS');
      
      const dashboard = dashboardResponse.data.dashboard;
      
      // Detailed analysis
      console.log('\n📋 STUDENT INFO:');
      console.log('  Hall Ticket:', dashboard.student.hallTicket);
      console.log('  Name:', dashboard.student.name);
      console.log('  Course:', dashboard.student.course);
      console.log('  Year:', dashboard.student.year);
      
      console.log('\n💰 SUMMARY TOTALS:');
      console.log('  Total Fees:', dashboard.summary.totalFees, typeof dashboard.summary.totalFees);
      console.log('  Total Paid:', dashboard.summary.totalPaid, typeof dashboard.summary.totalPaid);
      console.log('  Total Due:', dashboard.summary.totalDue, typeof dashboard.summary.totalDue);
      console.log('  Payment Progress:', dashboard.summary.paymentProgress, '%');
      
      console.log('\n📝 FEE HEADS ANALYSIS:');
      console.log('  Count:', dashboard.feeHeads.length);
      
      dashboard.feeHeads.forEach((fee, index) => {
        console.log(`\n  Fee ${index + 1}: ${fee.name}`);
        console.log(`    ID: ${fee.id}`);
        console.log(`    Total Amount: ${fee.totalAmount} (${typeof fee.totalAmount})`);
        console.log(`    Paid Amount: ${fee.paidAmount} (${typeof fee.paidAmount})`);
        console.log(`    Due Amount: ${fee.dueAmount} (${typeof fee.dueAmount})`);
        console.log(`    Min Payment: ${fee.minPayment} (${typeof fee.minPayment})`);
        console.log(`    Category: ${fee.category}`);
        console.log(`    Progress: ${fee.paymentProgress}%`);
        
        // Check for any null/undefined/NaN values
        if (fee.totalAmount === 0 || fee.totalAmount === null || fee.totalAmount === undefined || isNaN(fee.totalAmount)) {
          console.log(`    ⚠️  WARNING: Total amount is ${fee.totalAmount}`);
        }
        if (fee.paidAmount === null || fee.paidAmount === undefined || isNaN(fee.paidAmount)) {
          console.log(`    ⚠️  WARNING: Paid amount is ${fee.paidAmount}`);
        }
        if (fee.dueAmount === null || fee.dueAmount === undefined || isNaN(fee.dueAmount)) {
          console.log(`    ⚠️  WARNING: Due amount is ${fee.dueAmount}`);
        }
      });
      
      // Check for data consistency
      console.log('\n🔍 DATA CONSISTENCY CHECK:');
      let calculatedTotal = 0;
      let calculatedPaid = 0;
      let calculatedDue = 0;
      
      dashboard.feeHeads.forEach(fee => {
        calculatedTotal += fee.totalAmount || 0;
        calculatedPaid += fee.paidAmount || 0;
        calculatedDue += fee.dueAmount || 0;
      });
      
      console.log('  Calculated Total:', calculatedTotal);
      console.log('  API Total:', dashboard.summary.totalFees);
      console.log('  Match:', calculatedTotal === dashboard.summary.totalFees ? '✅' : '❌');
      
      console.log('  Calculated Paid:', calculatedPaid);
      console.log('  API Paid:', dashboard.summary.totalPaid);
      console.log('  Match:', calculatedPaid === dashboard.summary.totalPaid ? '✅' : '❌');
      
      console.log('  Calculated Due:', calculatedDue);
      console.log('  API Due:', dashboard.summary.totalDue);
      console.log('  Match:', calculatedDue === dashboard.summary.totalDue ? '✅' : '❌');
      
      // Full JSON for Flutter debugging
      console.log('\n📱 FULL JSON FOR FLUTTER DEBUGGING:');
      console.log('='.repeat(50));
      console.log(JSON.stringify(dashboardResponse.data, null, 2));
      console.log('='.repeat(50));
      
    } else {
      console.log('❌ DASHBOARD API FAILED');
      console.log('Error:', dashboardResponse.data.message);
    }
    
  } catch (error) {
    console.error('❌ ERROR:', error.response?.data || error.message);
    if (error.response) {
      console.log('Status:', error.response.status);
      console.log('Headers:', error.response.headers);
    }
  }
}

debugAPIResponse();