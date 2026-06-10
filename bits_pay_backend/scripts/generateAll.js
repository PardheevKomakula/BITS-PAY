// Generate all mock data for BITS PAY (Students + Fees)
require('dotenv').config();
const { generateAllStudents } = require('./generateStudents');
const { generateAllFees } = require('./generateFees');

async function generateAllData() {
  try {
    console.log('🚀 [Generate] Starting complete data generation for BITS PAY...');
    console.log('=' .repeat(60));
    
    // Step 1: Generate Students
    console.log('\n📝 [Generate] Step 1: Generating Students...');
    console.log('-' .repeat(40));
    const students = await generateAllStudents();
    
    // Step 2: Generate Fees
    console.log('\n📝 [Generate] Step 2: Generating Fees...');
    console.log('-' .repeat(40));
    const fees = await generateAllFees();
    
    // Final Summary
    console.log('\n🎉 [Generate] Data Generation Complete!');
    console.log('=' .repeat(60));
    console.log(`✅ Students Generated: ${students.length}`);
    console.log(`✅ Fee Heads Generated: ${fees.length}`);
    console.log(`✅ Average Fees per Student: ${Math.round(fees.length / students.length)}`);
    
    // Calculate total financial impact
    const totalAmount = fees.reduce((sum, fee) => sum + fee.totalAmount, 0);
    const totalPaid = fees.reduce((sum, fee) => sum + fee.paid, 0);
    const totalDue = fees.reduce((sum, fee) => sum + fee.due, 0);
    
    console.log('\n💰 [Generate] Financial Summary:');
    console.log(`Total Amount: ₹${totalAmount.toLocaleString()}`);
    console.log(`Total Paid: ₹${totalPaid.toLocaleString()}`);
    console.log(`Total Due: ₹${totalDue.toLocaleString()}`);
    
    console.log('\n🔍 [Generate] Next Steps:');
    console.log('1. Test Firebase connection: curl -X GET http://localhost:3000/api/firebase/test');
    console.log('2. Test student search: curl -X GET "http://localhost:3000/api/firebase/student/23C31A0594"');
    console.log('3. Update authentication to use Firebase');
    console.log('4. Update home page to show student-specific fees');
    
    return { students, fees };
    
  } catch (error) {
    console.error('❌ [Generate] Error in complete data generation:', error);
    throw error;
  }
}

// Run the generation
if (require.main === module) {
  generateAllData()
    .then(() => {
      console.log('\n✅ [Generate] Complete data generation finished successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ [Generate] Complete data generation failed:', error);
      process.exit(1);
    });
}

module.exports = { generateAllData };
