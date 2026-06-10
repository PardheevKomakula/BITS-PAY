// Firebase Configuration
const admin = require('firebase-admin');
const path = require('path');

// Initialize Firebase Admin SDK
let firebaseApp;

try {
  // Check if Firebase is already initialized
  if (admin.apps.length === 0) {
    // Path to service account key
    const serviceAccountPath = path.join(__dirname, '..', 'serviceAccountKey.json');
    
    // Initialize Firebase Admin SDK
    firebaseApp = admin.initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID,
      credential: admin.credential.cert(serviceAccountPath),
      databaseURL: process.env.FIREBASE_DATABASE_URL,
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET
    });
    
    console.log('✅ [Firebase] Firebase Admin SDK initialized successfully');
    console.log('✅ [Firebase] Service account path:', serviceAccountPath);
  } else {
    firebaseApp = admin.app();
    console.log('✅ [Firebase] Using existing Firebase app instance');
  }
} catch (error) {
  console.error('❌ [Firebase] Failed to initialize Firebase Admin SDK:', error);
  throw error;
}

// Get Firestore instance
const db = admin.firestore();

// Note: Realtime Database not used in this project
// const rtdb = admin.database();

// Export Firebase instances
module.exports = {
  admin,
  db,
  firebaseApp
};
