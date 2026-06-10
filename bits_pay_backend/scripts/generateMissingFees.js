const admin = require('firebase-admin');

// Load environment variables
require('dotenv').config();

// Initialize Firebase Admin SDK
const serviceAccount = require('../serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.firestore();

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

// Generate payment status
function generatePaymentStatus() {
  const statuses = ['unpaid', 'partial', 'paid'];
  const weights = [0.6, 0.3, 0.1]; // 60% unpaid, 30% partial, 10% paid
  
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
  
  if (status === 'partial') {
    paid = Math.floor(totalAmount * (0.3 + Math.random() * 0.4)); // 30-70% paid
    due = totalAmount - paid;
  } else if (status === 'paid') {
    paid = totalAmount;
    due = 0;
  }
  
  // Generate due date (3-6 months from now)
  const dueDate = new Date();
  dueDate.setMonth(dueDate.getMonth() + Math.floor(Math.random() * 4) + 3);
  
  return {
    studentId: studentId,
    hallTicket: student.hallTicket,
    name: feeType.name,
    total: totalAmount,
    paid: paid,
    due: due,
    dueDate: dueDate.toISOString(),
    minPayment: Math.max(100, Math.floor(totalAmount * 0.1)), // Min 10% or ₹100
    isFullOnly: feeType.name === 'University Fee', // University fee is full-only
    status: status,
    description: feeType.description,
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

async function generateMissingFees() {
  try {
    console.log('🔧 [Generate] Starting missing fee generation...');
    
    // Get all students
    const studentsSnapshot = await db.collection('students').get();
    const students = [];
    
    studentsSnapshot.forEach(doc => {
      students.push({
        id: doc.id,
        hallTicket: doc.data().hallTicket,
        name: doc.data().name,
        course: doc.data().course,
        year: doc.data().year
      });
    });
    
    console.log(`📊 [Generate] Found ${students.length} students`);
    
    // Get all existing fee heads
    const feeHeadsSnapshot = await db.collection('feeHeads').get();
    const existingHallTickets = new Set();
    
    feeHeadsSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.hallTicket) {
        existingHallTickets.add(data.hallTicket);
      }
    });
    
    console.log(`📊 [Generate] Found ${existingHallTickets.size} students with existing fee heads`);
    
    // Find students without fee heads
    const studentsWithoutFees = students.filter(student => 
      !existingHallTickets.has(student.hallTicket)
    );
    
    console.log(`📊 [Generate] Found ${studentsWithoutFees.length} students without fee heads`);
    
    if (studentsWithoutFees.length === 0) {
      console.log('✅ [Generate] All students already have fee heads!');
      process.exit(0);
    }
    
    // Generate fees for students without fee heads
    const allFees = [];
    
    for (const student of studentsWithoutFees) {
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
    
    // Add fees to database in batches
    const batchSize = 500;
    let batchCount = 0;
    let batch = db.batch();
    
    for (const fee of allFees) {
      const docRef = db.collection('feeHeads').doc();
      batch.set(docRef, {
        ...fee,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      
      batchCount++;
      
      if (batchCount >= batchSize) {
        await batch.commit();
        console.log(`✅ [Generate] Committed batch of ${batchCount} fee heads`);
        batchCount = 0;
        batch = db.batch();
      }
    }
    
    // Commit remaining batch
    if (batchCount > 0) {
      await batch.commit();
      console.log(`✅ [Generate] Committed final batch of ${batchCount} fee heads`);
    }
    
    console.log('\n🎉 [Generate] Missing fee generation completed!');
    console.log('='.repeat(50));
    console.log(`✅ Generated: ${allFees.length} fee heads`);
    console.log(`👥 Students processed: ${studentsWithoutFees.length}`);
    
    // Verify the generation
    console.log('\n🔍 [Generate] Verifying generation...');
    const verifySnapshot = await db.collection('feeHeads').get();
    let withHallTicket = 0;
    
    verifySnapshot.forEach(doc => {
      const data = doc.data();
      if (data.hallTicket) {
        withHallTicket++;
      }
    });
    
    console.log(`📊 [Generate] Total fee heads with hallTicket: ${withHallTicket}`);
    
    // Check specific student
    const testHallTicket = studentsWithoutFees[0]?.hallTicket;
    if (testHallTicket) {
      const testQuery = await db.collection('feeHeads')
        .where('hallTicket', '==', testHallTicket)
        .get();
      
      console.log(`🔍 [Generate] Test student ${testHallTicket} now has ${testQuery.size} fee heads`);
    }
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ [Generate] Error generating missing fees:', error);
    process.exit(1);
  }
}

// Run the generation
generateMissingFees();
