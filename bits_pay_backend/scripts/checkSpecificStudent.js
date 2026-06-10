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

async function checkSpecificStudent() {
  try {
    const hallTicket = process.argv[2] || '23C31A0594';
    console.log(`🔍 [Check] Checking student: ${hallTicket}`);
    
    // Check student in students collection
    const studentQuery = await db.collection('students')
      .where('hallTicket', '==', hallTicket)
      .limit(1)
      .get();
    
    if (studentQuery.empty) {
      console.log(`❌ [Check] Student ${hallTicket} not found in students collection`);
      return;
    }
    
    const studentDoc = studentQuery.docs[0];
    const studentData = studentDoc.data();
    
    console.log(`✅ [Check] Student found:`);
    console.log(`   Document ID: ${studentDoc.id}`);
    console.log(`   Hall Ticket: ${studentData.hallTicket}`);
    console.log(`   Name: ${studentData.name}`);
    console.log(`   Course: ${studentData.course}`);
    console.log(`   Year: ${studentData.year}`);
    console.log(`   Email: ${studentData.email}`);
    console.log(`   Total Outstanding: ₹${studentData.totalOutstanding || 0}`);
    console.log(`   Total Paid: ₹${studentData.totalPaid || 0}`);
    
    // Check fee heads for this student
    const feeHeadsQuery = await db.collection('feeHeads')
      .where('hallTicket', '==', hallTicket)
      .get();
    
    console.log(`\n📊 [Check] Fee heads for ${hallTicket}:`);
    console.log(`   Count: ${feeHeadsQuery.size}`);
    
    if (feeHeadsQuery.size > 0) {
      feeHeadsQuery.forEach(doc => {
        const feeData = doc.data();
        console.log(`   - ${feeData.name}: Total ₹${feeData.total || 0}, Paid ₹${feeData.paid || 0}, Due ₹${feeData.due || 0}`);
      });
    } else {
      console.log(`   ❌ No fee heads found`);
      
      // Check if there are fee heads with studentId matching hallTicket
      const feeHeadsByStudentIdQuery = await db.collection('feeHeads')
        .where('studentId', '==', hallTicket)
        .get();
      
      console.log(`\n🔍 [Check] Fee heads with studentId = ${hallTicket}:`);
      console.log(`   Count: ${feeHeadsByStudentIdQuery.size}`);
      
      if (feeHeadsByStudentIdQuery.size > 0) {
        console.log(`   ✅ Found fee heads with studentId, but missing hallTicket field`);
        feeHeadsByStudentIdQuery.forEach(doc => {
          const feeData = doc.data();
          console.log(`   - ${feeData.name}: Total ₹${feeData.total || 0}, Paid ₹${feeData.paid || 0}, Due ₹${feeData.due || 0}`);
          console.log(`     Document ID: ${doc.id}`);
          console.log(`     Has hallTicket: ${!!feeData.hallTicket}`);
        });
      }
    }
    
    // Check user account
    const userQuery = await db.collection('users')
      .where('hallTicket', '==', hallTicket)
      .limit(1)
      .get();
    
    console.log(`\n👤 [Check] User account for ${hallTicket}:`);
    if (userQuery.empty) {
      console.log(`   ❌ No user account found`);
    } else {
      const userDoc = userQuery.docs[0];
      const userData = userDoc.data();
      console.log(`   ✅ User account found:`);
      console.log(`     Document ID: ${userDoc.id}`);
      console.log(`     Email: ${userData.email}`);
      console.log(`     Full Name: ${userData.fullName}`);
      console.log(`     Email Verified: ${userData.emailVerified}`);
    }
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ [Check] Error checking student:', error);
    process.exit(1);
  }
}

// Run the check
checkSpecificStudent();
