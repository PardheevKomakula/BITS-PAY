const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Generate fee heads for a student
function generateFeeHeads(student) {
  const feeTypes = [
    { name: 'Tuition Fee', amount: 133711, description: 'Annual tuition fee for the academic year' },
    { name: 'Hostel Fee', amount: 65662, description: 'Annual hostel accommodation fee (for hostel students only)' },
    { name: 'University Fee', amount: 14877, description: 'University examination and registration fee' },
    { name: 'Library Fee', amount: 2440, description: 'Library membership and resource fee' },
    { name: 'CRT Fee', amount: 4563, description: 'Computer Resource and Technology fee' },
    { name: 'Miscellaneous', amount: 1417, description: 'Miscellaneous charges and activities fee' }
  ];

  const feeHeads = [];
  
  feeTypes.forEach((feeType, index) => {
    // Random payment status
    const paymentStatus = Math.random();
    let paid = 0;
    let status = 'unpaid';
    
    if (paymentStatus < 0.3) {
      // 30% fully paid
      paid = feeType.amount;
      status = 'paid';
    } else if (paymentStatus < 0.6) {
      // 30% partially paid
      paid = Math.floor(feeType.amount * (0.1 + Math.random() * 0.8));
      status = 'partially_paid';
    }
    // 40% unpaid
    
    const due = feeType.amount - paid;
    
    // Random due date (within next 6 months)
    const dueDate = new Date();
    dueDate.setMonth(dueDate.getMonth() + Math.floor(Math.random() * 6) + 1);
    
    feeHeads.push({
      studentId: student.hallTicket,
      hallTicket: student.hallTicket,
      name: feeType.name,
      totalAmount: feeType.amount,
      paid: paid,
      due: due,
      status: status,
      description: feeType.description,
      dueDate: admin.firestore.Timestamp.fromDate(dueDate),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
  });
  
  return feeHeads;
}

async function processStepByStep() {
  try {
    console.log('💰 Processing fee heads step by step...\n');
    
    // Get all students
    const studentsSnapshot = await admin.firestore().collection('students').get();
    const students = studentsSnapshot.docs.map(doc => doc.data());
    console.log(`📊 Found ${students.length} students`);
    
    // Get existing fee heads
    const feeHeadsSnapshot = await admin.firestore().collection('feeHeads').get();
    const existingFeeHeads = feeHeadsSnapshot.docs.map(doc => doc.data());
    const studentsWithFees = new Set(existingFeeHeads.map(fee => fee.hallTicket));
    
    console.log(`📊 Found ${existingFeeHeads.length} existing fee heads`);
    console.log(`📊 Students with fees: ${studentsWithFees.size}`);
    
    // Find students without fee heads
    const studentsWithoutFees = students.filter(student => !studentsWithFees.has(student.hallTicket));
    console.log(`📊 Students without fees: ${studentsWithoutFees.length}`);
    
    if (studentsWithoutFees.length === 0) {
      console.log('✅ All students already have fee heads!');
      return;
    }
    
    // Process in very small batches (10 students at a time)
    const batchSize = 10;
    let processed = 0;
    const totalNeeded = studentsWithoutFees.length * 6;
    
    for (let i = 0; i < studentsWithoutFees.length; i += batchSize) {
      try {
        console.log(`\n🔄 Processing batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(studentsWithoutFees.length/batchSize)}...`);
        
        const batch = admin.firestore().batch();
        const batchStudents = studentsWithoutFees.slice(i, i + batchSize);
        
        for (const student of batchStudents) {
          const feeHeads = generateFeeHeads(student);
          feeHeads.forEach(feeHead => {
            const docRef = admin.firestore().collection('feeHeads').doc();
            batch.set(docRef, feeHead);
          });
        }
        
        await batch.commit();
        processed += batchStudents.length * 6;
        console.log(`   ✅ Added ${processed}/${totalNeeded} fee heads`);
        console.log(`   📊 Progress: ${((processed/totalNeeded)*100).toFixed(1)}%`);
        
        // Longer delay to prevent overwhelming Firebase
        console.log('   ⏳ Waiting 2 seconds...');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.error(`   ❌ Error processing batch ${i}-${i + batchSize}:`, error.message);
        console.log('   ⏳ Waiting 5 seconds before retry...');
        await new Promise(resolve => setTimeout(resolve, 5000));
        // Continue with next batch
        continue;
      }
    }
    
    console.log('\n🎉 Step-by-step processing completed!');
    console.log(`📊 Final count: ${processed} fee heads processed`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error in step-by-step processing:', error);
    process.exit(1);
  }
}

processStepByStep();
