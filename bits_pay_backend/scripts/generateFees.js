// Generate fee structure for all students in BITS PAY
require('dotenv').config();
const FirebaseService = require('../services/firebaseService');

// Fee structure
const feeTypes = [
  {
    name: 'Tuition Fee',
    baseAmount: { min: 80000, max: 150000 },
    description: 'Annual tuition fee for the academic year'
  },
  {
    name: 'Hostel Fee',
    baseAmount: { min: 30000, max: 80000 },
    description: 'Annual hostel accommodation fee (for hostel students only)',
    conditional: true
  },
  {
    name: 'Bus Fee',
    baseAmount: { min: 15000, max: 25000 },
    description: 'Annual bus transportation fee (for day scholars only)',
    conditional: true
  },
  {
    name: 'University Fee',
    baseAmount: { min: 5000, max: 15000 },
    description: 'University examination and registration fee'
  },
  {
    name: 'Library Fee',
    baseAmount: { min: 2000, max: 5000 },
    description: 'Library membership and resource fee'
  },
  {
    name: 'CRT Fee',
    baseAmount: { min: 3000, max: 8000 },
    description: 'Computer Resource and Technology fee'
  },
  {
    name: 'Miscellaneous',
    baseAmount: { min: 1000, max: 5000 },
    description: 'Miscellaneous charges and activities fee'
  }
];

// Generate random amount within range
function generateAmount(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate random payment status
function generatePaymentStatus() {
  const statuses = ['paid', 'partially_paid', 'unpaid'];
  const weights = [0.3, 0.4, 0.3]; // 30% paid, 40% partially paid, 30% unpaid
  
  const random = Math.random();
  let cumulative = 0;
  
  for (let i = 0; i < statuses.length; i++) {
    cumulative += weights[i];
    if (random <= cumulative) {
      return statuses[i];
    }
  }
  
  return 'unpaid';
}

// Generate fee head for a student
function generateFeeHead(student, feeType, studentId) {
  const totalAmount = generateAmount(feeType.baseAmount.min, feeType.baseAmount.max);
  let paid = 0;
  let due = totalAmount;
  
  const status = generatePaymentStatus();
  
  if (status === 'paid') {
    paid = totalAmount;
    due = 0;
  } else if (status === 'partially_paid') {
    paid = Math.floor(totalAmount * (0.3 + Math.random() * 0.4)); // 30-70% paid
    due = totalAmount - paid;
  }
  
  // Generate due date (3-6 months from now)
  const dueDate = new Date();
  dueDate.setMonth(dueDate.getMonth() + Math.floor(Math.random() * 4) + 3);
  
  return {
    studentId: studentId,
    hallTicket: student.hallTicket, // Add hallTicket field
    name: feeType.name,
    totalAmount: totalAmount,
    paid: paid,
    due: due,
    dueDate: dueDate,
    status: status,
    description: feeType.description,
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

// Generate all fees for all students
async function generateAllFees() {
  try {
    console.log('🚀 [Generate] Starting fee generation...');
    
    // Get all students from Firebase
    console.log('🔍 [Generate] Fetching all students from Firebase...');
    const students = await FirebaseService.getAllStudents();
    
    if (students.length === 0) {
      throw new Error('No students found in Firebase. Please generate students first.');
    }
    
    console.log(`📊 [Generate] Found ${students.length} students`);
    
    const allFees = [];
    
    // Generate fees for each student
    for (const student of students) {
      console.log(`📝 [Generate] Generating fees for ${student.hallTicket} (${student.name})...`);
      
      // Determine if student is hostel or day scholar (random for now)
      const isHostelStudent = Math.random() > 0.5;
      
      // Generate fees for each fee type
      for (const feeType of feeTypes) {
        // Skip conditional fees based on student type
        if (feeType.conditional) {
          if (feeType.name === 'Hostel Fee' && !isHostelStudent) {
            continue; // Skip hostel fee for day scholars
          }
          if (feeType.name === 'Bus Fee' && isHostelStudent) {
            continue; // Skip bus fee for hostel students
          }
        }
        
        const feeHead = generateFeeHead(student, feeType, student.hallTicket);
        allFees.push(feeHead);
      }
    }
    
    console.log(`📊 [Generate] Generated ${allFees.length} fee heads`);
    
    // Add fees to Firebase in batches
    const batchSize = 100;
    const batches = [];
    
    for (let i = 0; i < allFees.length; i += batchSize) {
      batches.push(allFees.slice(i, i + batchSize));
    }
    
    console.log(`📦 [Generate] Adding ${batches.length} batches to Firebase...`);
    
    for (let i = 0; i < batches.length; i++) {
      console.log(`📦 [Generate] Adding batch ${i + 1}/${batches.length}...`);
      await FirebaseService.addFeesBatch(batches[i]);
      console.log(`✅ [Generate] Batch ${i + 1} added successfully`);
      
      // Small delay between batches
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log(`🎉 [Generate] Successfully added ${allFees.length} fee heads to Firebase!`);
    
    // Show summary
    console.log('\n📊 [Generate] Fee Summary:');
    console.log(`Total Fee Heads: ${allFees.length}`);
    console.log(`Total Students: ${students.length}`);
    console.log(`Average Fees per Student: ${Math.round(allFees.length / students.length)}`);
    
    // Count by fee type
    const feeTypeCounts = {};
    feeTypes.forEach(feeType => {
      feeTypeCounts[feeType.name] = allFees.filter(f => f.name === feeType.name).length;
    });
    
    console.log('\n📊 [Generate] Fee Types:');
    Object.entries(feeTypeCounts).forEach(([name, count]) => {
      console.log(`${name}: ${count} fee heads`);
    });
    
    // Count by status
    const statusCounts = {};
    ['paid', 'partially_paid', 'unpaid'].forEach(status => {
      statusCounts[status] = allFees.filter(f => f.status === status).length;
    });
    
    console.log('\n📊 [Generate] Payment Status:');
    Object.entries(statusCounts).forEach(([status, count]) => {
      const percentage = Math.round((count / allFees.length) * 100);
      console.log(`${status}: ${count} (${percentage}%)`);
    });
    
    // Calculate total amounts
    const totalAmount = allFees.reduce((sum, fee) => sum + fee.totalAmount, 0);
    const totalPaid = allFees.reduce((sum, fee) => sum + fee.paid, 0);
    const totalDue = allFees.reduce((sum, fee) => sum + fee.due, 0);
    
    console.log('\n💰 [Generate] Financial Summary:');
    console.log(`Total Amount: ₹${totalAmount.toLocaleString()}`);
    console.log(`Total Paid: ₹${totalPaid.toLocaleString()}`);
    console.log(`Total Due: ₹${totalDue.toLocaleString()}`);
    
    return allFees;
    
  } catch (error) {
    console.error('❌ [Generate] Error generating fees:', error);
    throw error;
  }
}

// Run the generation
if (require.main === module) {
  generateAllFees()
    .then(() => {
      console.log('✅ [Generate] Fee generation completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ [Generate] Fee generation failed:', error);
      process.exit(1);
    });
}

module.exports = { generateAllFees };
