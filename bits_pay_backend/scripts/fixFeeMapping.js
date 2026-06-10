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

async function fixFeeMapping() {
  try {
    console.log('🔧 [Fix] Starting fee mapping fix...');
    
    // Get all students to create a mapping
    const studentsSnapshot = await db.collection('students').get();
    const studentMap = new Map();
    
    studentsSnapshot.forEach(doc => {
      const data = doc.data();
      studentMap.set(data.hallTicket, {
        id: doc.id,
        hallTicket: data.hallTicket,
        name: data.name
      });
    });
    
    console.log(`📊 [Fix] Loaded ${studentMap.size} students for mapping`);
    
    // Get all fee heads
    const feeHeadsSnapshot = await db.collection('feeHeads').get();
    console.log(`📊 [Fix] Found ${feeHeadsSnapshot.size} fee heads to process`);
    
    let fixedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    
    // Process fee heads in batches
    let batchCount = 0;
    const batchSize = 500; // Firestore batch limit
    let batch = db.batch();
    
    for (const doc of feeHeadsSnapshot.docs) {
      const data = doc.data();
      
      // Check if hallTicket field is missing
      if (!data.hallTicket && data.studentId) {
        // Try to find student by studentId (which should be hallTicket)
        const student = studentMap.get(data.studentId);
        
        if (student) {
          // Update the fee head with hallTicket
          batch.update(doc.ref, {
            hallTicket: student.hallTicket,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
          
          fixedCount++;
          batchCount++;
          
          if (batchCount >= batchSize) {
            await batch.commit();
            console.log(`✅ [Fix] Committed batch of ${batchCount} updates`);
            batchCount = 0;
            batch = db.batch(); // Create new batch
          }
        } else {
          console.log(`⚠️ [Fix] Student not found for studentId: ${data.studentId}`);
          skippedCount++;
        }
      } else if (data.hallTicket) {
        skippedCount++;
      } else {
        console.log(`❌ [Fix] Fee head ${doc.id} has no studentId or hallTicket`);
        errorCount++;
      }
    }
    
    // Commit remaining batch
    if (batchCount > 0) {
      await batch.commit();
      console.log(`✅ [Fix] Committed final batch of ${batchCount} updates`);
    }
    
    console.log('\n🎉 [Fix] Fee mapping fix completed!');
    console.log('='.repeat(40));
    console.log(`✅ Fixed: ${fixedCount} fee heads`);
    console.log(`⏭️ Skipped: ${skippedCount} fee heads (already have hallTicket)`);
    console.log(`❌ Errors: ${errorCount} fee heads`);
    console.log(`📊 Total processed: ${fixedCount + skippedCount + errorCount}`);
    
    // Verify the fix
    console.log('\n🔍 [Fix] Verifying fix...');
    const verifySnapshot = await db.collection('feeHeads').get();
    let withHallTicket = 0;
    let withoutHallTicket = 0;
    
    verifySnapshot.forEach(doc => {
      const data = doc.data();
      if (data.hallTicket) {
        withHallTicket++;
      } else {
        withoutHallTicket++;
      }
    });
    
    console.log(`📊 [Fix] Verification results:`);
    console.log(`   Fee heads with hallTicket: ${withHallTicket}`);
    console.log(`   Fee heads without hallTicket: ${withoutHallTicket}`);
    
    if (withoutHallTicket === 0) {
      console.log('🎉 [Fix] All fee heads now have hallTicket field!');
    } else {
      console.log(`⚠️ [Fix] ${withoutHallTicket} fee heads still missing hallTicket field`);
    }
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ [Fix] Error fixing fee mapping:', error);
    process.exit(1);
  }
}

// Run the fix
fixFeeMapping();
