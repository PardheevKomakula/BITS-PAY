const admin = require('firebase-admin');
const bcrypt = require('bcrypt');

// Initialize Firebase Admin SDK
const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function resetPassword() {
  try {
    const hallTicket = '23C31A05A3';
    const newPassword = 'password123';
    
    console.log(`🔐 Resetting password for ${hallTicket}...`);
    
    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    // Find and update the user
    const userQuery = await db.collection('users')
      .where('hallTicket', '==', hallTicket)
      .limit(1)
      .get();
    
    if (userQuery.empty) {
      console.log('❌ User not found');
      return;
    }
    
    const userDoc = userQuery.docs[0];
    await userDoc.ref.update({
      password: hashedPassword,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    console.log(`✅ Password reset successfully for ${hallTicket}`);
    console.log(`   New password: ${newPassword}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error resetting password:', error);
    process.exit(1);
  }
}

resetPassword();