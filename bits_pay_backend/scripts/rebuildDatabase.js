const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');
const bcrypt = require('bcrypt');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Generate realistic Indian names
const firstNames = [
  'Aarav', 'Aditya', 'Akshay', 'Aman', 'Amit', 'Ankit', 'Arjun', 'Arun', 'Ashish', 'Ayush',
  'Deepak', 'Dev', 'Dhruv', 'Gaurav', 'Harsh', 'Ishaan', 'Karan', 'Krishna', 'Manish', 'Mohit',
  'Nikhil', 'Pranav', 'Rahul', 'Raj', 'Ravi', 'Rohit', 'Sagar', 'Sahil', 'Sanjay', 'Shivam',
  'Siddharth', 'Suresh', 'Vikash', 'Vishal', 'Yash', 'Abhishek', 'Akash', 'Anand', 'Bharat', 'Chirag',
  'Dinesh', 'Ganesh', 'Hemant', 'Jatin', 'Kunal', 'Lokesh', 'Manoj', 'Naveen', 'Pankaj', 'Ritesh',
  'Sandeep', 'Tarun', 'Umesh', 'Varun', 'Vijay', 'Vivek', 'Yogesh', 'Zubin', 'Amitabh', 'Bharat'
];

const lastNames = [
  'Sharma', 'Gupta', 'Singh', 'Kumar', 'Verma', 'Agarwal', 'Jain', 'Patel', 'Shah', 'Mehta',
  'Agarwal', 'Bansal', 'Goyal', 'Jindal', 'Mittal', 'Oberoi', 'Parekh', 'Rastogi', 'Sethi', 'Tiwari',
  'Bhatia', 'Chopra', 'Dixit', 'Garg', 'Kapoor', 'Malhotra', 'Nanda', 'Pandey', 'Rai', 'Saxena',
  'Aggarwal', 'Bhardwaj', 'Chauhan', 'Dwivedi', 'Goswami', 'Joshi', 'Kaushik', 'Lal', 'Mishra', 'Nair',
  'Pandit', 'Rathore', 'Srivastava', 'Thakur', 'Yadav', 'Bajaj', 'Chandra', 'Dutta', 'Ghosh', 'Iyer',
  'Kulkarni', 'Menon', 'Nair', 'Pillai', 'Rao', 'Sastry', 'Venkatesh', 'Acharya', 'Bhatt', 'Chatterjee'
];

// Generate email domains
const emailDomains = [
  'gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'rediffmail.com',
  'icloud.com', 'protonmail.com', 'zoho.com', 'yandex.com', 'mail.com'
];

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

// Generate random name
function generateRandomName() {
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
  const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
  return `${firstName} ${lastName}`;
}

// Generate random email
function generateRandomEmail(fullName) {
  const name = fullName.toLowerCase().replace(/\s+/g, '');
  const domain = emailDomains[Math.floor(Math.random() * emailDomains.length)];
  const randomNum = Math.floor(Math.random() * 999) + 1;
  return `${name}${randomNum}@${domain}`;
}

// Generate all hall tickets with names and emails
function generateAllStudents() {
  const students = [];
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
  
  // Generate core branch students
  for (const year of years) {
    for (const branch of coreBranches) {
      for (const suffix of coreSuffixes) {
        const hallTicket = `${year}C31A0${branch.base.slice(0, -2)}${suffix}`;
        const fullName = generateRandomName();
        const email = generateRandomEmail(fullName);
        
        students.push({
          hallTicket,
          fullName,
          email,
          year,
          branch: branch.name,
          branchCode: branch.code,
          password: 'password123', // Default password
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    }
  }
  
  // Generate other branch students
  for (const year of years) {
    for (const branch of otherBranches) {
      for (const suffix of otherSuffixes) {
        const hallTicket = `${year}C31A${branch.base.slice(0, -2)}${suffix}`;
        const fullName = generateRandomName();
        const email = generateRandomEmail(fullName);
        
        students.push({
          hallTicket,
          fullName,
          email,
          year,
          branch: branch.name,
          branchCode: branch.code,
          password: 'password123', // Default password
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    }
  }
  
  return students;
}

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

async function rebuildDatabase() {
  try {
    console.log('🔥 Starting complete database rebuild...\n');
    
    // Step 1: Clear existing data
    console.log('🗑️  Clearing existing data...');
    
    // Clear students
    const studentsSnapshot = await admin.firestore().collection('students').get();
    const studentBatch = admin.firestore().batch();
    studentsSnapshot.docs.forEach(doc => {
      studentBatch.delete(doc.ref);
    });
    await studentBatch.commit();
    console.log(`   ✅ Cleared ${studentsSnapshot.docs.length} students`);
    
    // Clear users
    const usersSnapshot = await admin.firestore().collection('users').get();
    const userBatch = admin.firestore().batch();
    usersSnapshot.docs.forEach(doc => {
      userBatch.delete(doc.ref);
    });
    await userBatch.commit();
    console.log(`   ✅ Cleared ${usersSnapshot.docs.length} users`);
    
    // Clear fee heads
    const feeHeadsSnapshot = await admin.firestore().collection('feeHeads').get();
    const feeBatch = admin.firestore().batch();
    feeHeadsSnapshot.docs.forEach(doc => {
      feeBatch.delete(doc.ref);
    });
    await feeBatch.commit();
    console.log(`   ✅ Cleared ${feeHeadsSnapshot.docs.length} fee heads`);
    
    console.log('\n📋 Generating new data...');
    
    // Step 2: Generate all students
    const allStudents = generateAllStudents();
    console.log(`   📊 Generated ${allStudents.length} students`);
    
    // Step 3: Add students to database in batches
    console.log('\n👥 Adding students to database...');
    const studentBatchSize = 500;
    let studentCount = 0;
    
    for (let i = 0; i < allStudents.length; i += studentBatchSize) {
      const batch = admin.firestore().batch();
      const batchStudents = allStudents.slice(i, i + studentBatchSize);
      
      batchStudents.forEach(student => {
        const docRef = admin.firestore().collection('students').doc();
        batch.set(docRef, student);
      });
      
      await batch.commit();
      studentCount += batchStudents.length;
      console.log(`   ✅ Added ${studentCount}/${allStudents.length} students`);
    }
    
    // Step 4: Add users to database in batches
    console.log('\n👤 Adding users to database...');
    let userCount = 0;
    
    for (let i = 0; i < allStudents.length; i += studentBatchSize) {
      const batch = admin.firestore().batch();
      const batchStudents = allStudents.slice(i, i + studentBatchSize);
      
      for (const student of batchStudents) {
        const hashedPassword = await bcrypt.hash(student.password, 10);
        const docRef = admin.firestore().collection('users').doc();
        batch.set(docRef, {
          hallTicket: student.hallTicket,
          fullName: student.fullName,
          email: student.email,
          password: hashedPassword,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
      
      await batch.commit();
      userCount += batchStudents.length;
      console.log(`   ✅ Added ${userCount}/${allStudents.length} users`);
    }
    
    // Step 5: Generate and add fee heads
    console.log('\n💰 Generating fee heads...');
    let feeHeadCount = 0;
    const totalFeeHeads = allStudents.length * 6; // 6 fee types per student
    
    // Process in smaller batches to avoid timeout
    for (let i = 0; i < allStudents.length; i += 50) {
      try {
        const batch = admin.firestore().batch();
        const batchStudents = allStudents.slice(i, i + 50);
        
        for (const student of batchStudents) {
          const feeHeads = generateFeeHeads(student);
          feeHeads.forEach(feeHead => {
            const docRef = admin.firestore().collection('feeHeads').doc();
            batch.set(docRef, feeHead);
          });
        }
        
        await batch.commit();
        feeHeadCount += batchStudents.length * 6;
        console.log(`   ✅ Added ${feeHeadCount}/${totalFeeHeads} fee heads`);
        
        // Add small delay to prevent overwhelming Firebase
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.error(`   ❌ Error processing batch ${i}-${i + 50}:`, error.message);
        // Continue with next batch
        continue;
      }
    }
    
    console.log('\n🎉 Database rebuild completed successfully!');
    console.log(`📊 Summary:`);
    console.log(`   - Students: ${allStudents.length}`);
    console.log(`   - Users: ${allStudents.length}`);
    console.log(`   - Fee Heads: ${totalFeeHeads}`);
    console.log(`   - Total Records: ${allStudents.length * 2 + totalFeeHeads}`);
    
    // Show some examples
    console.log('\n📋 Sample Hall Tickets:');
    const samples = allStudents.slice(0, 10);
    samples.forEach((student, index) => {
      console.log(`   ${index + 1}. ${student.hallTicket} - ${student.fullName} (${student.email})`);
    });
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error rebuilding database:', error);
    process.exit(1);
  }
}

// Show plan before running
console.log('🔥 Database Rebuild Plan:');
console.log('========================');
console.log('1. Clear all existing data (students, users, fee heads)');
console.log('2. Generate 5,520 students with realistic names and emails');
console.log('3. Create user accounts with hashed passwords');
console.log('4. Generate 6 fee heads per student (33,120 total)');
console.log('5. Years: 2022, 2023, 2024, 2025');
console.log('6. Core branches: CIVIL, EEE, MECH, ECE, CSE (180 each)');
console.log('7. Other branches: CSW, CSM, CSO, CSD (120 each)');
console.log('8. Sequential pattern: 01-99, A0-A9, B0-B9, ..., I0-I2');
console.log('');

rebuildDatabase();
