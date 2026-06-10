const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Generate sequential suffixes
function generateSuffixes(count) {
  const suffixes = [];
  
  // Numbers 01-99
  for (let i = 1; i <= 99; i++) {
    suffixes.push(i.toString().padStart(2, '0'));
  }
  
  // Letters A0-A9, B0-B9, etc.
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  for (const letter of letters) {
    for (let i = 0; i <= 9; i++) {
      suffixes.push(letter + i);
    }
  }
  
  // Return only the requested count
  return suffixes.slice(0, count);
}

// Generate all hall tickets
function generateAllHallTickets() {
  const hallTickets = [];
  const years = ['22', '23', '24', '25'];
  
  // Core branches (180 each)
  const coreBranches = [
    { code: '1', name: 'CIVIL', base: '101' },
    { code: '2', name: 'EEE', base: '201' },
    { code: '3', name: 'MECH', base: '301' },
    { code: '4', name: 'ECE', base: '401' },
    { code: '5', name: 'CSE', base: '501' }
  ];
  
  // Other branches (120 each)
  const otherBranches = [
    { code: '56', name: 'CSW', base: '5601' },
    { code: '66', name: 'CSM', base: '6601' },
    { code: '69', name: 'CSO', base: '6901' },
    { code: '67', name: 'CSD', base: '6701' }
  ];
  
  const coreSuffixes = generateSuffixes(180);
  const otherSuffixes = generateSuffixes(120);
  
  // Generate core branch tickets
  for (const year of years) {
    for (const branch of coreBranches) {
      for (const suffix of coreSuffixes) {
        const hallTicket = `${year}C31A0${branch.base.slice(0, -2)}${suffix}`;
        hallTickets.push({
          hallTicket,
          year,
          branch: branch.name,
          branchCode: branch.code
        });
      }
    }
  }
  
  // Generate other branch tickets
  for (const year of years) {
    for (const branch of otherBranches) {
      for (const suffix of otherSuffixes) {
        const hallTicket = `${year}C31A${branch.base.slice(0, -2)}${suffix}`;
        hallTickets.push({
          hallTicket,
          year,
          branch: branch.name,
          branchCode: branch.code
        });
      }
    }
  }
  
  return hallTickets;
}

async function updateHallTickets() {
  try {
    console.log('🔄 Starting hall ticket update process...\n');
    
    // Generate new hall tickets
    const newHallTickets = generateAllHallTickets();
    console.log(`📋 Generated ${newHallTickets.length} new hall tickets`);
    
    // Get current students
    const studentsSnapshot = await admin.firestore().collection('students').get();
    const currentStudents = studentsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    console.log(`👥 Found ${currentStudents.length} current students`);
    
    if (currentStudents.length > newHallTickets.length) {
      console.log(`⚠️  Warning: More students (${currentStudents.length}) than available hall tickets (${newHallTickets.length})`);
      console.log('   Will update first', newHallTickets.length, 'students');
    }
    
    // Update students in batches
    const batch = admin.firestore().batch();
    const updateCount = Math.min(currentStudents.length, newHallTickets.length);
    
    for (let i = 0; i < updateCount; i++) {
      const student = currentStudents[i];
      const newTicket = newHallTickets[i];
      
      batch.update(admin.firestore().collection('students').doc(student.id), {
        hallTicket: newTicket.hallTicket,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      
      if ((i + 1) % 100 === 0) {
        console.log(`   Updated ${i + 1}/${updateCount} students...`);
      }
    }
    
    // Commit batch
    await batch.commit();
    console.log(`✅ Successfully updated ${updateCount} students with new hall tickets`);
    
    // Update users collection
    const usersSnapshot = await admin.firestore().collection('users').get();
    const currentUsers = usersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    console.log(`👤 Found ${currentUsers.length} users to update`);
    
    if (currentUsers.length > 0) {
      const userBatch = admin.firestore().batch();
      
      for (let i = 0; i < Math.min(currentUsers.length, newHallTickets.length); i++) {
        const user = currentUsers[i];
        const newTicket = newHallTickets[i];
        
        userBatch.update(admin.firestore().collection('users').doc(user.id), {
          hallTicket: newTicket.hallTicket,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
      
      await userBatch.commit();
      console.log(`✅ Successfully updated ${Math.min(currentUsers.length, newHallTickets.length)} users`);
    }
    
    // Update fee heads
    console.log('\n🔄 Updating fee heads...');
    const feeHeadsSnapshot = await admin.firestore().collection('feeHeads').get();
    const feeHeads = feeHeadsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    console.log(`💰 Found ${feeHeads.length} fee heads to update`);
    
    if (feeHeads.length > 0) {
      const feeBatch = admin.firestore().batch();
      let updatedFees = 0;
      
      for (const feeHead of feeHeads) {
        if (feeHead.hallTicket) {
          // Find matching new hall ticket
          const matchingTicket = newHallTickets.find(ticket => 
            ticket.hallTicket === feeHead.hallTicket || 
            feeHead.hallTicket.includes(ticket.hallTicket.slice(-3))
          );
          
          if (matchingTicket) {
            feeBatch.update(admin.firestore().collection('feeHeads').doc(feeHead.id), {
              hallTicket: matchingTicket.hallTicket,
              updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            updatedFees++;
          }
        }
      }
      
      if (updatedFees > 0) {
        await feeBatch.commit();
        console.log(`✅ Successfully updated ${updatedFees} fee heads`);
      }
    }
    
    console.log('\n🎉 Hall ticket update completed successfully!');
    console.log(`📊 Summary:`);
    console.log(`   - Total new hall tickets: ${newHallTickets.length}`);
    console.log(`   - Students updated: ${updateCount}`);
    console.log(`   - Users updated: ${Math.min(currentUsers.length, newHallTickets.length)}`);
    console.log(`   - Fee heads updated: ${feeHeads.length > 0 ? 'Yes' : 'None found'}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error updating hall tickets:', error);
    process.exit(1);
  }
}

// Show some examples before running
console.log('📋 Hall Ticket Update Plan:');
console.log('==========================');
console.log('Years: 2022, 2023, 2024, 2025');
console.log('Core branches (180 each): CIVIL, EEE, MECH, ECE, CSE');
console.log('Other branches (120 each): CSW, CSM, CSO, CSD');
console.log('Sequential pattern: 01-99, A0-A9, B0-B9, ..., I0-I2');
console.log('');

// Show examples
const examples = [
  '22C31A0101', '22C31A0201', '22C31A0301', '22C31A0401', '22C31A0501',
  '23C31A5601', '24C31A6601', '25C31A6901', '22C31A6701'
];

console.log('Examples:');
examples.forEach(ticket => console.log(`  ${ticket}`));
console.log('');

updateHallTickets();
