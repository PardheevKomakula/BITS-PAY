const admin = require('firebase-admin');
const bcrypt = require('bcrypt');

// Initialize Firebase Admin
const serviceAccount = require('../serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function resetAllPasswords() {
  try {
    console.log('🔄 Starting password reset for all users...');
    
    // Get all users
    const usersSnapshot = await db.collection('users').get();
    console.log(`📊 Found ${usersSnapshot.size} users`);
    
    const batch = db.batch();
    let count = 0;
    
    // Hash the new password
    const newPassword = 'password123'; // You can change this
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    usersSnapshot.forEach((doc) => {
      const userData = doc.data();
      
      // Update password
      batch.update(doc.ref, {
        password: hashedPassword,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      
      count++;
      
      // Commit batch every 500 operations
      if (count % 500 === 0) {
        console.log(`✅ Updated ${count} users...`);
      }
    });
    
    // Commit the final batch
    await batch.commit();
    
    console.log(`🎉 Password reset completed!`);
    console.log(`📊 Total users updated: ${count}`);
    console.log(`🔑 New password for all users: password123`);
    
  } catch (error) {
    console.error('❌ Error resetting passwords:', error);
  }
}

// Run the script
resetAllPasswords().then(() => {
  console.log('✅ Script completed');
  process.exit(0);
}).catch((error) => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});

