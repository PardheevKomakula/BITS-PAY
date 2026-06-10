// Firebase Routes for BITS PAY
const express = require('express');
const FirebaseService = require('../services/firebaseService');

const router = express.Router();

// ===========================================
// HEALTH CHECK & TESTING
// ===========================================

// Test Firebase connection
router.get('/test', async (req, res) => {
  try {
    console.log('🧪 [Firebase] Testing Firebase connection...');
    const result = await FirebaseService.testConnection();
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(500).json(result);
    }
  } catch (error) {
    console.error('❌ [Firebase] Test failed:', error);
    res.status(500).json({
      success: false,
      message: 'Firebase test failed',
      error: error.message
    });
  }
});

// ===========================================
// STUDENT OPERATIONS
// ===========================================

// Get student by Hall Ticket
router.get('/student/:hallTicket', async (req, res) => {
  try {
    const { hallTicket } = req.params;
    console.log(`🔍 [Firebase] Getting student: ${hallTicket}`);
    
    const student = await FirebaseService.getStudentByHallTicket(hallTicket);
    
    if (student) {
      res.json({
        success: true,
        student: student
      });
    } else {
      res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }
  } catch (error) {
    console.error('❌ [Firebase] Get student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get student',
      error: error.message
    });
  }
});

// Get all students
router.get('/students', async (req, res) => {
  try {
    console.log('🔍 [Firebase] Getting all students...');
    
    const students = await FirebaseService.getAllStudents();
    
    res.json({
      success: true,
      students: students,
      count: students.length
    });
  } catch (error) {
    console.error('❌ [Firebase] Get all students error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get students',
      error: error.message
    });
  }
});

// Add student
router.post('/student', async (req, res) => {
  try {
    const studentData = req.body;
    console.log(`📝 [Firebase] Adding student: ${studentData.hallTicket}`);
    
    const studentId = await FirebaseService.addStudent(studentData);
    
    res.json({
      success: true,
      message: 'Student added successfully',
      studentId: studentId
    });
  } catch (error) {
    console.error('❌ [Firebase] Add student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add student',
      error: error.message
    });
  }
});

// ===========================================
// FEE OPERATIONS
// ===========================================

// Get fees for a student
router.get('/student/:studentId/fees', async (req, res) => {
  try {
    const { studentId } = req.params;
    console.log(`🔍 [Firebase] Getting fees for student: ${studentId}`);
    
    const fees = await FirebaseService.getStudentFees(studentId);
    
    res.json({
      success: true,
      feeHeads: fees,
      count: fees.length
    });
  } catch (error) {
    console.error('❌ [Firebase] Get student fees error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get student fees',
      error: error.message
    });
  }
});

// Add fee head
router.post('/fee', async (req, res) => {
  try {
    const feeData = req.body;
    console.log(`📝 [Firebase] Adding fee head: ${feeData.name}`);
    
    const feeId = await FirebaseService.addFeeHead(feeData);
    
    res.json({
      success: true,
      message: 'Fee head added successfully',
      feeId: feeId
    });
  } catch (error) {
    console.error('❌ [Firebase] Add fee head error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add fee head',
      error: error.message
    });
  }
});

// ===========================================
// USER OPERATIONS
// ===========================================

// Get user by Hall Ticket
router.get('/user/:hallTicket', async (req, res) => {
  try {
    const { hallTicket } = req.params;
    console.log(`🔍 [Firebase] Getting user: ${hallTicket}`);
    
    const user = await FirebaseService.getUserByHallTicket(hallTicket);
    
    if (user) {
      res.json({
        success: true,
        user: user
      });
    } else {
      res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
  } catch (error) {
    console.error('❌ [Firebase] Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user',
      error: error.message
    });
  }
});

// Add user
router.post('/user', async (req, res) => {
  try {
    const userData = req.body;
    console.log(`📝 [Firebase] Adding user: ${userData.hallTicket}`);
    
    const userId = await FirebaseService.addUser(userData);
    
    res.json({
      success: true,
      message: 'User added successfully',
      userId: userId
    });
  } catch (error) {
    console.error('❌ [Firebase] Add user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add user',
      error: error.message
    });
  }
});

// ===========================================
// BULK OPERATIONS
// ===========================================

// Add multiple students
router.post('/students/batch', async (req, res) => {
  try {
    const { students } = req.body;
    console.log(`📝 [Firebase] Adding ${students.length} students in batch...`);
    
    const studentIds = await FirebaseService.addStudentsBatch(students);
    
    res.json({
      success: true,
      message: `${students.length} students added successfully`,
      studentIds: studentIds
    });
  } catch (error) {
    console.error('❌ [Firebase] Add students batch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add students batch',
      error: error.message
    });
  }
});

// Add multiple fee heads
router.post('/fees/batch', async (req, res) => {
  try {
    const { fees } = req.body;
    console.log(`📝 [Firebase] Adding ${fees.length} fee heads in batch...`);
    
    const feeIds = await FirebaseService.addFeesBatch(fees);
    
    res.json({
      success: true,
      message: `${fees.length} fee heads added successfully`,
      feeIds: feeIds
    });
  } catch (error) {
    console.error('❌ [Firebase] Add fees batch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add fees batch',
      error: error.message
    });
  }
});

module.exports = router;
