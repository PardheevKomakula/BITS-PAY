const admin = require('firebase-admin');
const path = require('path');

// Initialize Firebase Admin
const serviceAccountPath = path.join(__dirname, '..', 'serviceAccountKey.json');
const serviceAccount = require(serviceAccountPath);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function fixRegistrationFlow() {
  try {
    console.log('🔧 Fixing registration flow...');
    console.log('📊 This will delete all users but keep students and fee heads');
    
    // Get count of users before deletion
    const usersSnapshot = await db.collection('users').get();
    console.log(`📊 Found ${usersSnapshot.size} users to delete`);
    
    // Delete all users in batches
    const batchSize = 500;
    let deletedCount = 0;
    
    for (let i = 0; i < usersSnapshot.docs.length; i += batchSize) {
      const batch = db.batch();
      const batchDocs = usersSnapshot.docs.slice(i, i + batchSize);
      
      batchDocs.forEach(doc => {
        batch.delete(doc.ref);
      });
      
      await batch.commit();
      deletedCount += batchDocs.length;
      console.log(`🗑️ Deleted ${deletedCount}/${usersSnapshot.size} users`);
      
      // Small delay to avoid overwhelming Firebase
      if (i + batchSize < usersSnapshot.docs.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    console.log('✅ All users deleted successfully');
    
    // Verify students and fee heads still exist
    const studentsSnapshot = await db.collection('students').get();
    const feeHeadsSnapshot = await db.collection('feeHeads').get();
    
    console.log(`📊 Students remaining: ${studentsSnapshot.size}`);
    console.log(`📊 Fee heads remaining: ${feeHeadsSnapshot.size}`);
    
    console.log('🎉 Registration flow fixed!');
    console.log('📝 Now users can register with their hall tickets');
    console.log('🔐 Students will be able to create accounts with their own passwords');
    
  } catch (error) {
    console.error('❌ Error fixing registration flow:', error);
  } finally {
    process.exit(0);
  }
}

fixRegistrationFlow();

