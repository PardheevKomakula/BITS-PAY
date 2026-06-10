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

async function completeFeeHeads() {
  try {
    console.log('💰 Completing fee heads generation...\n');
    
    // Get all students
    const studentsSnapshot = await admin.firestore().collection('students').get();
    const students = studentsSnapshot.docs.map(doc => doc.data());
    console.log(`📊 Found ${students.length} students`);
    
    // Get existing fee heads to see which students already have fees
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
    
    // Generate fee heads for students without them
    let feeHeadCount = 0;
    const totalNeeded = studentsWithoutFees.length * 6;
    
    for (let i = 0; i < studentsWithoutFees.length; i += 25) {
      try {
        const batch = admin.firestore().batch();
        const batchStudents = studentsWithoutFees.slice(i, i + 25);
        
        for (const student of batchStudents) {
          const feeHeads = generateFeeHeads(student);
          feeHeads.forEach(feeHead => {
            const docRef = admin.firestore().collection('feeHeads').doc();
            batch.set(docRef, feeHead);
          });
        }
        
        await batch.commit();
        feeHeadCount += batchStudents.length * 6;
        console.log(`   ✅ Added ${feeHeadCount}/${totalNeeded} fee heads`);
        
        // Add delay to prevent overwhelming Firebase
        await new Promise(resolve => setTimeout(resolve, 200));
        
      } catch (error) {
        console.error(`   ❌ Error processing batch ${i}-${i + 25}:`, error.message);
        // Continue with next batch
        continue;
      }
    }
    
    console.log('\n🎉 Fee heads completion finished!');
    console.log(`📊 Added ${feeHeadCount} fee heads for ${studentsWithoutFees.length} students`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error completing fee heads:', error);
    process.exit(1);
  }
}

completeFeeHeads();
