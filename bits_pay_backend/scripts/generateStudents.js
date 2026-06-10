// Generate 200-300 students with proper Hall Ticket format for BITS PAY
require('dotenv').config();
const FirebaseService = require('../services/firebaseService');

// Branch codes and department codes
const branches = {
  'CSE': { code: '1A', deptCode: '05', name: 'Computer Science Engineering' },
  'EEE': { code: '2A', deptCode: '02', name: 'Electrical and Electronics Engineering' },
  'ECE': { code: '4A', deptCode: '04', name: 'Electronics and Communication Engineering' },
  'CIVIL': { code: '1A', deptCode: '01', name: 'Civil Engineering' },
  'MECH': { code: '3A', deptCode: '03', name: 'Mechanical Engineering' },
  'CSW': { code: '5A', deptCode: '56', name: 'Computer Science (CSW)' },
  'CSM': { code: '6A', deptCode: '66', name: 'Computer Science (AI/ML)' },
  'CSO': { code: '6A', deptCode: '69', name: 'Computer Science (IOT)' },
  'CSD': { code: '6A', deptCode: '67', name: 'Computer Science (Data Science)' }
};

// Admission years
const admissionYears = ['23', '24', '25']; // 2023, 2024, 2025

// College ID
const collegeId = 'C3';

// Student names (Indian names)
const firstNames = [
  'Rajesh', 'Priya', 'Amit', 'Sneha', 'Rahul', 'Kavya', 'Vikram', 'Anjali',
  'Arjun', 'Pooja', 'Rohit', 'Divya', 'Karan', 'Shreya', 'Vishal', 'Meera',
  'Suresh', 'Kiran', 'Deepak', 'Riya', 'Manish', 'Shilpa', 'Naveen', 'Preeti',
  'Sunil', 'Radha', 'Ajay', 'Swati', 'Ravi', 'Neha', 'Sandeep', 'Jyoti',
  'Manoj', 'Anita', 'Raj', 'Suman', 'Vijay', 'Rekha', 'Pradeep', 'Geeta',
  'Ashok', 'Sarita', 'Dinesh', 'Lata', 'Mukesh', 'Usha', 'Ramesh', 'Kamala',
  'Suresh', 'Indira', 'Gopal', 'Sushila', 'Harish', 'Vasantha', 'Krishna', 'Lakshmi'
];

const lastNames = [
  'Kumar', 'Sharma', 'Singh', 'Patel', 'Gupta', 'Agarwal', 'Jain', 'Verma',
  'Yadav', 'Reddy', 'Khan', 'Malik', 'Choudhary', 'Joshi', 'Pandey', 'Mishra',
  'Tiwari', 'Yadav', 'Kumar', 'Sharma', 'Singh', 'Patel', 'Gupta', 'Agarwal',
  'Jain', 'Verma', 'Yadav', 'Reddy', 'Khan', 'Malik', 'Choudhary', 'Joshi'
];

// Course names
const courseNames = {
  'CSE': 'B.Tech Computer Science Engineering',
  'EEE': 'B.Tech Electrical and Electronics Engineering',
  'ECE': 'B.Tech Electronics and Communication Engineering',
  'CIVIL': 'B.Tech Civil Engineering',
  'MECH': 'B.Tech Mechanical Engineering',
  'CSW': 'B.Tech Computer Science (CSW)',
  'CSM': 'B.Tech Computer Science (AI/ML)',
  'CSO': 'B.Tech Computer Science (IOT)',
  'CSD': 'B.Tech Computer Science (Data Science)'
};

// Sections
const sections = ['A', 'B', 'C', 'D'];

// Year mapping based on admission year
function getCurrentYear(admissionYear) {
  const currentYear = new Date().getFullYear();
  const year = parseInt('20' + admissionYear);
  return currentYear - year + 1;
}

function getYearString(year) {
  if (year === 1) return '1st Year';
  if (year === 2) return '2nd Year';
  if (year === 3) return '3rd Year';
  if (year === 4) return '4th Year';
  return 'Unknown';
}

// Generate random phone number
function generatePhoneNumber() {
  const prefixes = ['987', '989', '995', '996', '997', '998', '999'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const number = Math.floor(Math.random() * 10000000).toString().padStart(7, '0');
  return `+91 ${prefix}${number}`;
}

// Generate random email
function generateEmail(firstName, lastName, hallTicket) {
  const domains = ['@bitswgl.ac.in', '@bits.ac.in'];
  const domain = domains[Math.floor(Math.random() * domains.length)];
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}${hallTicket.slice(-2)}${domain}`;
}

// Generate Hall Ticket
function generateHallTicket(year, branch, studentNumber) {
  const branchInfo = branches[branch];
  return `${year}${collegeId}${branchInfo.code}${branchInfo.deptCode}${studentNumber.toString().padStart(2, '0')}`;
}

// Generate student data
function generateStudent(year, branch, studentNumber) {
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
  const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
  const hallTicket = generateHallTicket(year, branch, studentNumber);
  const currentYear = getCurrentYear(year);
  
  return {
    hallTicket: hallTicket,
    name: `${firstName} ${lastName}`,
    course: courseNames[branch],
    year: getYearString(currentYear),
    section: sections[Math.floor(Math.random() * sections.length)],
    email: generateEmail(firstName, lastName, hallTicket),
    phone: generatePhoneNumber(),
    totalOutstanding: Math.floor(Math.random() * 100000) + 20000, // 20k to 120k
    totalPaid: Math.floor(Math.random() * 200000) + 50000, // 50k to 250k
    createdAt: new Date(),
    updatedAt: new Date()
  };
}

// Generate all students
async function generateAllStudents() {
  try {
    console.log('🚀 [Generate] Starting student generation...');
    
    const allStudents = [];
    const studentsPerBranchPerYear = 25; // 25 students per branch per year
    
    // Generate students for each year and branch
    for (const year of admissionYears) {
      for (const branch of Object.keys(branches)) {
        for (let i = 1; i <= studentsPerBranchPerYear; i++) {
          const student = generateStudent(year, branch, i);
          allStudents.push(student);
        }
      }
    }
    
    console.log(`📊 [Generate] Generated ${allStudents.length} students`);
    console.log(`📊 [Generate] Years: ${admissionYears.join(', ')}`);
    console.log(`📊 [Generate] Branches: ${Object.keys(branches).join(', ')}`);
    
    // Add students to Firebase in batches
    const batchSize = 50;
    const batches = [];
    
    for (let i = 0; i < allStudents.length; i += batchSize) {
      batches.push(allStudents.slice(i, i + batchSize));
    }
    
    console.log(`📦 [Generate] Adding ${batches.length} batches to Firebase...`);
    
    for (let i = 0; i < batches.length; i++) {
      console.log(`📦 [Generate] Adding batch ${i + 1}/${batches.length}...`);
      await FirebaseService.addStudentsBatch(batches[i]);
      console.log(`✅ [Generate] Batch ${i + 1} added successfully`);
      
      // Small delay between batches
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log(`🎉 [Generate] Successfully added ${allStudents.length} students to Firebase!`);
    
    // Show summary
    console.log('\n📊 [Generate] Summary:');
    console.log(`Total Students: ${allStudents.length}`);
    
    // Count by year
    const yearCounts = {};
    admissionYears.forEach(year => {
      yearCounts[year] = allStudents.filter(s => s.hallTicket.startsWith(year)).length;
    });
    
    Object.entries(yearCounts).forEach(([year, count]) => {
      console.log(`20${year} Admission: ${count} students`);
    });
    
    // Count by branch
    const branchCounts = {};
    Object.keys(branches).forEach(branch => {
      branchCounts[branch] = allStudents.filter(s => s.course.includes(branch)).length;
    });
    
    Object.entries(branchCounts).forEach(([branch, count]) => {
      console.log(`${branch}: ${count} students`);
    });
    
    return allStudents;
    
  } catch (error) {
    console.error('❌ [Generate] Error generating students:', error);
    throw error;
  }
}

// Run the generation
if (require.main === module) {
  generateAllStudents()
    .then(() => {
      console.log('✅ [Generate] Student generation completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ [Generate] Student generation failed:', error);
      process.exit(1);
    });
}

module.exports = { generateAllStudents };
