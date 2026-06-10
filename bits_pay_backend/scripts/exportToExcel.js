const admin = require('firebase-admin');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

// Initialize Firebase Admin SDK
const serviceAccount = require('../serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.firestore();

async function exportToExcel() {
  try {
    console.log('🚀 [Export] Starting database export to Excel...');
    
    // Create a new workbook
    const workbook = XLSX.utils.book_new();
    
    // Export Students Data
    console.log('📊 [Export] Exporting students data...');
    const studentsSnapshot = await db.collection('students').get();
    const studentsData = [];
    
    studentsSnapshot.forEach(doc => {
      const data = doc.data();
      studentsData.push({
        'Document ID': doc.id,
        'Hall Ticket': data.hallTicket || '',
        'Name': data.name || '',
        'Course': data.course || '',
        'Year': data.year || '',
        'Section': data.section || '',
        'Email': data.email || '',
        'Phone': data.phone || '',
        'Avatar URL': data.avatarUrl || '',
        'Total Outstanding': data.totalOutstanding || 0,
        'Total Paid': data.totalPaid || 0,
        'Created At': data.createdAt ? data.createdAt.toDate().toISOString() : '',
        'Updated At': data.updatedAt ? data.updatedAt.toDate().toISOString() : '',
        'Original Email': data.originalEmail || '',
      });
    });
    
    // Create students worksheet
    const studentsWorksheet = XLSX.utils.json_to_sheet(studentsData);
    XLSX.utils.book_append_sheet(workbook, studentsWorksheet, 'Students');
    
    console.log(`✅ [Export] Exported ${studentsData.length} students`);
    
    // Export Fee Heads Data
    console.log('📊 [Export] Exporting fee heads data...');
    const feeHeadsSnapshot = await db.collection('feeHeads').get();
    const feeHeadsData = [];
    
    feeHeadsSnapshot.forEach(doc => {
      const data = doc.data();
      feeHeadsData.push({
        'Document ID': doc.id,
        'Student ID': data.studentId || '',
        'Hall Ticket': data.hallTicket || '',
        'Category': data.category || '',
        'Name': data.name || '',
        'Total Amount': data.total || 0,
        'Paid Amount': data.paid || 0,
        'Due Amount': data.due || 0,
        'Due Date': data.dueDate || '',
        'Min Payment': data.minPayment || 0,
        'Is Full Only': data.isFullOnly || false,
        'Created At': data.createdAt ? data.createdAt.toDate().toISOString() : '',
        'Updated At': data.updatedAt ? data.updatedAt.toDate().toISOString() : '',
      });
    });
    
    // Create fee heads worksheet
    const feeHeadsWorksheet = XLSX.utils.json_to_sheet(feeHeadsData);
    XLSX.utils.book_append_sheet(workbook, feeHeadsWorksheet, 'Fee Heads');
    
    console.log(`✅ [Export] Exported ${feeHeadsData.length} fee heads`);
    
    // Export Users Data
    console.log('📊 [Export] Exporting users data...');
    const usersSnapshot = await db.collection('users').get();
    const usersData = [];
    
    usersSnapshot.forEach(doc => {
      const data = doc.data();
      usersData.push({
        'Document ID': doc.id,
        'Hall Ticket': data.hallTicket || '',
        'Email': data.email || '',
        'Full Name': data.fullName || '',
        'Email Verified': data.emailVerified || false,
        'Created At': data.createdAt ? data.createdAt.toDate().toISOString() : '',
        'Updated At': data.updatedAt ? data.updatedAt.toDate().toISOString() : '',
        'Password Hash': data.password ? '***HASHED***' : '',
      });
    });
    
    // Create users worksheet
    const usersWorksheet = XLSX.utils.json_to_sheet(usersData);
    XLSX.utils.book_append_sheet(workbook, usersWorksheet, 'Users');
    
    console.log(`✅ [Export] Exported ${usersData.length} users`);
    
    // Create summary sheet
    console.log('📊 [Export] Creating summary sheet...');
    const summaryData = [
      { 'Collection': 'Students', 'Count': studentsData.length },
      { 'Collection': 'Fee Heads', 'Count': feeHeadsData.length },
      { 'Collection': 'Users', 'Count': usersData.length },
      { 'Collection': 'Total Records', 'Count': studentsData.length + feeHeadsData.length + usersData.length },
    ];
    
    const summaryWorksheet = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summaryWorksheet, 'Summary');
    
    // Generate filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const filename = `BITS_PAY_Database_Export_${timestamp}.xlsx`;
    const filepath = path.join(__dirname, '..', filename);
    
    // Write the workbook to file
    XLSX.writeFile(workbook, filepath);
    
    console.log(`🎉 [Export] Database export completed successfully!`);
    console.log(`📁 [Export] File saved as: ${filename}`);
    console.log(`📂 [Export] Full path: ${filepath}`);
    
    // Display statistics
    console.log('\n📊 [Export] Export Statistics:');
    console.log(`   Students: ${studentsData.length}`);
    console.log(`   Fee Heads: ${feeHeadsData.length}`);
    console.log(`   Users: ${usersData.length}`);
    console.log(`   Total Records: ${studentsData.length + feeHeadsData.length + usersData.length}`);
    
    // Calculate total outstanding amount
    const totalOutstanding = studentsData.reduce((sum, student) => sum + (student['Total Outstanding'] || 0), 0);
    const totalPaid = studentsData.reduce((sum, student) => sum + (student['Total Paid'] || 0), 0);
    const totalFeeAmount = feeHeadsData.reduce((sum, fee) => sum + (fee['Total Amount'] || 0), 0);
    const totalFeePaid = feeHeadsData.reduce((sum, fee) => sum + (fee['Paid Amount'] || 0), 0);
    const totalFeeDue = feeHeadsData.reduce((sum, fee) => sum + (fee['Due Amount'] || 0), 0);
    
    console.log('\n💰 [Export] Financial Summary:');
    console.log(`   Total Outstanding (Students): ₹${totalOutstanding.toLocaleString()}`);
    console.log(`   Total Paid (Students): ₹${totalPaid.toLocaleString()}`);
    console.log(`   Total Fee Amount: ₹${totalFeeAmount.toLocaleString()}`);
    console.log(`   Total Fee Paid: ₹${totalFeePaid.toLocaleString()}`);
    console.log(`   Total Fee Due: ₹${totalFeeDue.toLocaleString()}`);
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ [Export] Error exporting database:', error);
    process.exit(1);
  }
}

// Run the export
exportToExcel();
