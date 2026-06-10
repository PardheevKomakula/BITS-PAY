const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

async function getHallTickets() {
  try {
    console.log('📋 Getting current Hall Tickets from Database...\n');
    
    const students = await admin.firestore().collection('students').get();
    
    console.log('Current Hall Tickets:');
    console.log('===================');
    
    students.docs.forEach((doc, index) => {
      const data = doc.data();
      console.log(`${index + 1}. ${data.hallTicket} - ${data.fullName}`);
    });
    
    console.log(`\nTotal students: ${students.docs.length}`);
    
    // Also check users collection
    const users = await admin.firestore().collection('users').get();
    console.log('\nUsers collection:');
    console.log('=================');
    
    users.docs.forEach((doc, index) => {
      const data = doc.data();
      console.log(`${index + 1}. ${data.hallTicket} - ${data.fullName}`);
    });
    
    console.log(`\nTotal users: ${users.docs.length}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

getHallTickets();
