const admin = require('firebase-admin');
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

function escapeCSV(value) {
  if (value === null || value === undefined) return '';
  const stringValue = String(value);
  if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

function arrayToCSV(data, headers) {
  const csvRows = [];
  
  // Add headers
  csvRows.push(headers.map(escapeCSV).join(','));
  
  // Add data rows
  data.forEach(row => {
    const values = headers.map(header => escapeCSV(row[header]));
    csvRows.push(values.join(','));
  });
  
  return csvRows.join('\n');
}

async function exportToCSV() {
  try {
    console.log('🚀 [Export] Starting database export to CSV...');
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    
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
    
    const studentsHeaders = Object.keys(studentsData[0] || {});
    const studentsCSV = arrayToCSV(studentsData, studentsHeaders);
    const studentsFilename = `BITS_PAY_Students_${timestamp}.csv`;
    const studentsFilepath = path.join(__dirname, '..', studentsFilename);
    fs.writeFileSync(studentsFilepath, studentsCSV, 'utf8');
    
    console.log(`✅ [Export] Exported ${studentsData.length} students to ${studentsFilename}`);
    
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
    
    const feeHeadsHeaders = Object.keys(feeHeadsData[0] || {});
    const feeHeadsCSV = arrayToCSV(feeHeadsData, feeHeadsHeaders);
    const feeHeadsFilename = `BITS_PAY_FeeHeads_${timestamp}.csv`;
    const feeHeadsFilepath = path.join(__dirname, '..', feeHeadsFilename);
    fs.writeFileSync(feeHeadsFilepath, feeHeadsCSV, 'utf8');
    
    console.log(`✅ [Export] Exported ${feeHeadsData.length} fee heads to ${feeHeadsFilename}`);
    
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
    
    const usersHeaders = Object.keys(usersData[0] || {});
    const usersCSV = arrayToCSV(usersData, usersHeaders);
    const usersFilename = `BITS_PAY_Users_${timestamp}.csv`;
    const usersFilepath = path.join(__dirname, '..', usersFilename);
    fs.writeFileSync(usersFilepath, usersCSV, 'utf8');
    
    console.log(`✅ [Export] Exported ${usersData.length} users to ${usersFilename}`);
    
    // Create summary file
    const summaryData = [
      `BITS PAY Database Export Summary - ${new Date().toISOString()}`,
      '',
      'Collection Statistics:',
      `Students: ${studentsData.length}`,
      `Fee Heads: ${feeHeadsData.length}`,
      `Users: ${usersData.length}`,
      `Total Records: ${studentsData.length + feeHeadsData.length + usersData.length}`,
      '',
      'Financial Summary:',
      `Total Outstanding (Students): ₹${studentsData.reduce((sum, student) => sum + (student['Total Outstanding'] || 0), 0).toLocaleString()}`,
      `Total Paid (Students): ₹${studentsData.reduce((sum, student) => sum + (student['Total Paid'] || 0), 0).toLocaleString()}`,
      `Total Fee Amount: ₹${feeHeadsData.reduce((sum, fee) => sum + (fee['Total Amount'] || 0), 0).toLocaleString()}`,
      `Total Fee Paid: ₹${feeHeadsData.reduce((sum, fee) => sum + (fee['Paid Amount'] || 0), 0).toLocaleString()}`,
      `Total Fee Due: ₹${feeHeadsData.reduce((sum, fee) => sum + (fee['Due Amount'] || 0), 0).toLocaleString()}`,
      '',
      'Files Generated:',
      studentsFilename,
      feeHeadsFilename,
      usersFilename,
    ];
    
    const summaryFilename = `BITS_PAY_Export_Summary_${timestamp}.txt`;
    const summaryFilepath = path.join(__dirname, '..', summaryFilename);
    fs.writeFileSync(summaryFilepath, summaryData.join('\n'), 'utf8');
    
    console.log(`🎉 [Export] Database export completed successfully!`);
    console.log(`📁 [Export] Files saved in: ${path.dirname(summaryFilepath)}`);
    console.log(`📂 [Export] Summary file: ${summaryFilename}`);
    
    // Display statistics
    console.log('\n📊 [Export] Export Statistics:');
    console.log(`   Students: ${studentsData.length}`);
    console.log(`   Fee Heads: ${feeHeadsData.length}`);
    console.log(`   Users: ${usersData.length}`);
    console.log(`   Total Records: ${studentsData.length + feeHeadsData.length + usersData.length}`);
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ [Export] Error exporting database:', error);
    process.exit(1);
  }
}

// Run the export
exportToCSV();
