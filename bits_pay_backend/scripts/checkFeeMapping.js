const admin = require('firebase-admin');
const fs = require('fs');

// Load environment variables
require('dotenv').config();

// Initialize Firebase Admin SDK
const serviceAccount = require('../serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.firestore();

async function checkFeeMapping() {
  try {
    console.log('🔍 [Check] Analyzing fee mapping for all students...');
    
    // Get all students
    const studentsSnapshot = await db.collection('students').get();
    const students = [];
    
    studentsSnapshot.forEach(doc => {
      students.push({
        id: doc.id,
        hallTicket: doc.data().hallTicket,
        name: doc.data().name,
        course: doc.data().course,
        year: doc.data().year
      });
    });
    
    console.log(`📊 [Check] Found ${students.length} students in database`);
    
    // Get all fee heads
    const feeHeadsSnapshot = await db.collection('feeHeads').get();
    const feeHeads = [];
    
    feeHeadsSnapshot.forEach(doc => {
      feeHeads.push({
        id: doc.id,
        studentId: doc.data().studentId,
        hallTicket: doc.data().hallTicket,
        name: doc.data().name,
        category: doc.data().category,
        total: doc.data().total || 0,
        paid: doc.data().paid || 0,
        due: doc.data().due || 0
      });
    });
    
    console.log(`📊 [Check] Found ${feeHeads.length} fee heads in database`);
    
    // Analyze mapping
    const analysis = {
      studentsWithFees: new Set(),
      studentsWithoutFees: [],
      feeMappingIssues: [],
      totalOutstanding: 0,
      totalPaid: 0,
      totalDue: 0
    };
    
    // Check which students have fee heads
    feeHeads.forEach(fee => {
      if (fee.hallTicket) {
        analysis.studentsWithFees.add(fee.hallTicket);
        analysis.totalOutstanding += fee.total;
        analysis.totalPaid += fee.paid;
        analysis.totalDue += fee.due;
      }
    });
    
    // Find students without fee heads
    students.forEach(student => {
      if (!analysis.studentsWithFees.has(student.hallTicket)) {
        analysis.studentsWithoutFees.push(student);
      }
    });
    
    // Check for mapping issues
    feeHeads.forEach(fee => {
      if (!fee.hallTicket) {
        analysis.feeMappingIssues.push({
          feeId: fee.id,
          studentId: fee.studentId,
          issue: 'Missing hallTicket field'
        });
      }
    });
    
    // Generate report
    console.log('\n📋 [Check] ANALYSIS REPORT');
    console.log('='.repeat(50));
    
    console.log(`\n👥 Students Analysis:`);
    console.log(`   Total Students: ${students.length}`);
    console.log(`   Students with Fees: ${analysis.studentsWithFees.size}`);
    console.log(`   Students without Fees: ${analysis.studentsWithoutFees.length}`);
    
    console.log(`\n💰 Financial Analysis:`);
    console.log(`   Total Outstanding: ₹${analysis.totalOutstanding.toLocaleString()}`);
    console.log(`   Total Paid: ₹${analysis.totalPaid.toLocaleString()}`);
    console.log(`   Total Due: ₹${analysis.totalDue.toLocaleString()}`);
    
    if (analysis.studentsWithoutFees.length > 0) {
      console.log(`\n❌ Students WITHOUT Fee Heads (${analysis.studentsWithoutFees.length}):`);
      analysis.studentsWithoutFees.slice(0, 10).forEach((student, index) => {
        console.log(`   ${index + 1}. ${student.hallTicket} - ${student.name} (${student.course})`);
      });
      if (analysis.studentsWithoutFees.length > 10) {
        console.log(`   ... and ${analysis.studentsWithoutFees.length - 10} more`);
      }
    }
    
    if (analysis.feeMappingIssues.length > 0) {
      console.log(`\n⚠️ Fee Mapping Issues (${analysis.feeMappingIssues.length}):`);
      analysis.feeMappingIssues.slice(0, 5).forEach((issue, index) => {
        console.log(`   ${index + 1}. Fee ID: ${issue.feeId} - ${issue.issue}`);
      });
    }
    
    // Check specific hall ticket if provided
    const testHallTicket = process.argv[2];
    if (testHallTicket) {
      console.log(`\n🔍 [Check] Checking specific hall ticket: ${testHallTicket}`);
      
      const student = students.find(s => s.hallTicket === testHallTicket);
      if (student) {
        console.log(`   ✅ Student found: ${student.name} (${student.course})`);
        
        const studentFees = feeHeads.filter(f => f.hallTicket === testHallTicket);
        console.log(`   📊 Fee heads found: ${studentFees.length}`);
        
        if (studentFees.length > 0) {
          console.log(`   💰 Fee breakdown:`);
          studentFees.forEach(fee => {
            console.log(`      - ${fee.name}: Total ₹${fee.total}, Paid ₹${fee.paid}, Due ₹${fee.due}`);
          });
          
          const totalDue = studentFees.reduce((sum, fee) => sum + fee.due, 0);
          console.log(`   📈 Total Due: ₹${totalDue.toLocaleString()}`);
        } else {
          console.log(`   ❌ No fee heads found for this student!`);
        }
      } else {
        console.log(`   ❌ Student not found in database`);
      }
    }
    
    // Save detailed report
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalStudents: students.length,
        studentsWithFees: analysis.studentsWithFees.size,
        studentsWithoutFees: analysis.studentsWithoutFees.length,
        totalFeeHeads: feeHeads.length,
        totalOutstanding: analysis.totalOutstanding,
        totalPaid: analysis.totalPaid,
        totalDue: analysis.totalDue
      },
      studentsWithoutFees: analysis.studentsWithoutFees,
      feeMappingIssues: analysis.feeMappingIssues,
      sampleStudents: students.slice(0, 20),
      sampleFeeHeads: feeHeads.slice(0, 20)
    };
    
    const reportFilename = `fee_mapping_analysis_${new Date().toISOString().split('T')[0]}.json`;
    fs.writeFileSync(reportFilename, JSON.stringify(report, null, 2));
    console.log(`\n📁 [Check] Detailed report saved: ${reportFilename}`);
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ [Check] Error analyzing fee mapping:', error);
    process.exit(1);
  }
}

// Run the analysis
checkFeeMapping();
