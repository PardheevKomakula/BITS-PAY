// Admin Students Routes - QUOTA OPTIMIZED VERSION
const express = require("express");
const router = express.Router();
const { verifyAdminToken } = require("../../middleware/admin/adminAuth");

// ENHANCED MOCK DATA - includes the students you're testing with
const MOCK_STUDENTS = [
  {
    id: "student_001",
    hallTicket: "23C31A0565",
    name: "Vinay Kumar", // Registration name
    course: "B.Tech Computer Science Engineering",
    year: "4th Year",
    section: "A",
    email: "vinay.kumar@bitswgl.ac.in", // Registration email
    phone: "+91 9876543210",
    totalOutstanding: 45000,
    totalPaid: 150000,
    locked: false,
    lockReason: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "student_002",
    hallTicket: "23C31A0594",
    name: "Rajesh Kumar", // Registration name
    course: "B.Tech Computer Science Engineering",
    year: "4th Year",
    section: "A",
    email: "rajesh.kumar@bitswgl.ac.in", // Registration email
    phone: "+91 9876543210",
    totalOutstanding: 45000,
    totalPaid: 150000,
    locked: false,
    lockReason: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "student_003",
    hallTicket: "23C31A0595",
    name: "Priya Sharma",
    course: "B.Tech Electronics and Communication Engineering",
    year: "3rd Year",
    section: "B",
    email: "priya.sharma@bitswgl.ac.in",
    phone: "+91 9876543211",
    totalOutstanding: 35000,
    totalPaid: 120000,
    locked: false,
    lockReason: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "student_004",
    hallTicket: "23C31A0596",
    name: "Amit Singh",
    course: "B.Tech Mechanical Engineering",
    year: "2nd Year",
    section: "C",
    email: "amit.singh@bitswgl.ac.in",
    phone: "+91 9876543212",
    totalOutstanding: 25000,
    totalPaid: 80000,
    locked: true,
    lockReason: "Payment dispute under investigation",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "student_005",
    hallTicket: "24C31A0501",
    name: "Sneha Patel",
    course: "B.Tech Computer Science Engineering",
    year: "2nd Year",
    section: "A",
    email: "sneha.patel@bitswgl.ac.in",
    phone: "+91 9876543213",
    totalOutstanding: 55000,
    totalPaid: 95000,
    locked: false,
    lockReason: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "student_006",
    hallTicket: "24C31A0502",
    name: "Vikram Reddy",
    course: "B.Tech Electrical and Electronics Engineering",
    year: "1st Year",
    section: "B",
    email: "vikram.reddy@bitswgl.ac.in",
    phone: "+91 9876543214",
    totalOutstanding: 65000,
    totalPaid: 75000,
    locked: false,
    lockReason: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
];

// Get All Students with Search - QUOTA OPTIMIZED VERSION
router.get("/", verifyAdminToken, async (req, res) => {
  try {
    console.log("👥 Admin students API called with query:", req.query);
    const { search } = req.query;
    console.log("🔍 Search term:", search);

    // STRATEGY: Use Firebase only for exact hall ticket searches, mock data otherwise
    if (search && search.length >= 8 && /^[0-9A-Z]+$/i.test(search)) {
      console.log("🎯 Attempting targeted Firebase search for hall ticket:", search.toUpperCase());
      
      try {
        const firebaseService = require("../../services/firebaseService");
        
        // Single targeted query - only 1 read operation
        const studentQuery = await firebaseService.db
          .collection("students")
          .where("hallTicket", "==", search.toUpperCase())
          .limit(1)
          .get();

        if (!studentQuery.empty) {
          const doc = studentQuery.docs[0];
          const student = doc.data();
          
          console.log("✅ Found student in Firebase:", student.hallTicket);
          console.log("📝 Using registration data:", {
            name: student.fullName || student.name,
            email: student.email
          });
          
          const firebaseResult = [{
            id: doc.id,
            hallTicket: student.hallTicket,
            name: student.fullName || student.name, // Use registration name
            course: student.course,
            year: student.year,
            section: student.section,
            email: student.email, // Use registration email
            phone: student.phone,
            totalOutstanding: parseFloat(student.totalOutstanding) || 0,
            totalPaid: parseFloat(student.totalPaid) || 0,
            locked: student.locked || false,
            lockReason: student.lockReason || null,
            createdAt: student.createdAt?.toDate()?.toISOString() || new Date().toISOString(),
            updatedAt: student.updatedAt?.toDate()?.toISOString() || new Date().toISOString(),
          }];

          return res.json({
            success: true,
            students: firebaseResult,
            total: firebaseResult.length,
            source: "firebase",
            note: "Found via targeted Firebase search"
          });
        } else {
          console.log("❌ No student found in Firebase for:", search.toUpperCase());
        }
      } catch (firebaseError) {
        console.error("❌ Firebase query failed:", firebaseError.message);
        console.log("🔄 Falling back to mock data due to Firebase error");
      }
    } else {
      console.log("📋 Using mock data (no hall ticket search or preserving Firebase quota)");
    }

    // Use mock data with search functionality
    let filteredStudents = [...MOCK_STUDENTS];

    // Apply search filter to mock data
    if (search) {
      const searchTerm = search.toLowerCase();
      filteredStudents = MOCK_STUDENTS.filter(student => 
        student.hallTicket.toLowerCase().includes(searchTerm) ||
        student.name.toLowerCase().includes(searchTerm) ||
        student.email.toLowerCase().includes(searchTerm) ||
        student.course.toLowerCase().includes(searchTerm)
      );
      console.log(`🔍 Mock data search for "${search}" returned ${filteredStudents.length} results`);
    }

    // Sort by name
    filteredStudents.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    res.json({
      success: true,
      students: filteredStudents,
      total: filteredStudents.length,
      source: "mock",
      note: "Using mock data to preserve Firebase quota or due to quota limits",
    });
  } catch (error) {
    console.error("❌ Students fetch error:", error.message);
    
    // Final fallback
    res.json({
      success: true,
      students: [],
      total: 0,
      source: "error",
      note: "Error occurred, returning empty results",
    });
  }
});

// Get Student Statistics - QUOTA OPTIMIZED
router.get("/stats", verifyAdminToken, async (req, res) => {
  try {
    console.log("📊 Fetching student statistics...");
    
    // Use calculated mock stats based on our mock data
    const mockStats = {
      totalStudents: MOCK_STUDENTS.length,
      totalOutstanding: MOCK_STUDENTS.reduce((sum, s) => sum + s.totalOutstanding, 0),
      totalPaid: MOCK_STUDENTS.reduce((sum, s) => sum + s.totalPaid, 0),
      overdueCount: MOCK_STUDENTS.filter(s => s.totalOutstanding > 50000).length,
    };

    console.log("✅ Returning calculated mock stats to preserve quota");

    res.json({
      success: true,
      stats: mockStats,
      source: "mock",
      note: "Using mock data to preserve Firebase quota",
    });
  } catch (error) {
    console.error("❌ Student stats error:", error.message);

    res.json({
      success: true,
      stats: {
        totalStudents: 0,
        totalOutstanding: 0,
        totalPaid: 0,
        overdueCount: 0,
      },
      source: "error",
      note: "Error occurred, returning zero stats",
    });
  }
});

// Get Student Details - QUOTA OPTIMIZED
router.get("/:hallTicket/details", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    console.log(`👤 Fetching details for student: ${hallTicket}`);

    // Try Firebase first for student details (single targeted query)
    try {
      const firebaseService = require("../../services/firebaseService");
      
      const studentQuery = await firebaseService.db
        .collection("students")
        .where("hallTicket", "==", hallTicket)
        .limit(1)
        .get();

      if (!studentQuery.empty) {
        const studentDoc = studentQuery.docs[0];
        const studentData = studentDoc.data();

        console.log("✅ Found student in Firebase for details:", studentData.hallTicket);
        console.log("📝 Using registration data:", {
          name: studentData.fullName || studentData.name,
          email: studentData.email
        });

        // Mock fee heads to avoid additional Firebase reads
        const mockFeeHeads = [
          {
            id: "fee_001",
            name: "Tuition Fee",
            totalAmount: 100000,
            paidAmount: 80000,
            dueAmount: 20000,
            adjustedAmount: 0,
            dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            category: "Academic",
            lastAdjustment: null,
            adjustments: [],
          },
          {
            id: "fee_002",
            name: "Hostel Fee",
            totalAmount: 60000,
            paidAmount: 35000,
            dueAmount: 25000,
            adjustedAmount: 0,
            dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
            category: "Accommodation",
            lastAdjustment: null,
            adjustments: [],
          }
        ];

        // Mock recent payments to avoid additional Firebase reads
        const mockRecentPayments = [
          {
            id: "pay_001",
            paymentId: "pay_MzQ2NjY2NjY2NjY2",
            amount: 25000,
            method: "upi",
            status: "captured",
            createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          },
          {
            id: "pay_002",
            paymentId: "pay_NzQ2NjY2NjY2NjY2",
            amount: 15000,
            method: "card",
            status: "captured",
            createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          },
        ];

        const studentDetails = {
          id: studentDoc.id,
          hallTicket: studentData.hallTicket,
          name: studentData.fullName || studentData.name, // Use registration name
          course: studentData.course,
          year: studentData.year,
          section: studentData.section,
          email: studentData.email, // Use registration email
          phone: studentData.phone,
          totalOutstanding: parseFloat(studentData.totalOutstanding) || 0,
          totalPaid: parseFloat(studentData.totalPaid) || 0,
          locked: studentData.locked || false,
          lockReason: studentData.lockReason || null,
          lockedBy: studentData.lockedBy || null,
          lockedAt: studentData.lockedAt?.toDate()?.toISOString() || null,
          feeHeads: mockFeeHeads, // Use mock data to save quota
          recentPayments: mockRecentPayments, // Use mock data to save quota
        };

        return res.json({
          success: true,
          student: studentDetails,
          source: "firebase_student_mock_details",
          note: "Student from Firebase, fee heads and payments from mock data to preserve quota"
        });
      }
    } catch (firebaseError) {
      console.error("Firebase student details error:", firebaseError.message);
      console.log("🔄 Falling back to mock data for student details");
    }

    // Fallback to mock data
    const mockStudent = MOCK_STUDENTS.find(s => s.hallTicket === hallTicket);
    
    const mockStudentDetails = mockStudent ? {
      ...mockStudent,
      feeHeads: [
        {
          id: "fee_001",
          name: "Tuition Fee",
          totalAmount: 100000,
          paidAmount: 80000,
          dueAmount: 20000,
          adjustedAmount: 0,
          dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          category: "Academic",
          lastAdjustment: null,
          adjustments: [],
        },
        {
          id: "fee_002",
          name: "Hostel Fee",
          totalAmount: 60000,
          paidAmount: 35000,
          dueAmount: 25000,
          adjustedAmount: 0,
          dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
          category: "Accommodation",
          lastAdjustment: null,
          adjustments: [],
        }
      ],
      recentPayments: [
        {
          id: "pay_001",
          paymentId: "pay_MzQ2NjY2NjY2NjY2",
          amount: 25000,
          method: "upi",
          status: "captured",
          createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          id: "pay_002",
          paymentId: "pay_NzQ2NjY2NjY2NjY2",
          amount: 15000,
          method: "card",
          status: "captured",
          createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
        }
      ]
    } : {
      id: "student_unknown",
      hallTicket: hallTicket,
      name: "Unknown Student",
      course: "B.Tech Computer Science Engineering",
      year: "4th Year",
      section: "A",
      email: "unknown@example.com",
      phone: "+91 9876543210",
      totalOutstanding: 0,
      totalPaid: 0,
      locked: false,
      lockReason: null,
      lockedBy: null,
      lockedAt: null,
      feeHeads: [],
      recentPayments: []
    };

    res.json({
      success: true,
      student: mockStudentDetails,
      source: "mock",
      note: "Using mock data to preserve Firebase quota",
    });
  } catch (error) {
    console.error("Student details error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch student details: " + error.message
    });
  }
});

// Adjust Student Dues - QUOTA OPTIMIZED
router.post("/:hallTicket/adjust-dues", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    const { feeHeadId, adjustmentType, amount, reason, notes } = req.body;
    const adminUser = req.admin;

    console.log(`💰 Adjusting dues for student: ${hallTicket}`);

    // Validate admin permissions
    if (adminUser.role !== 'Admin' && adminUser.role !== 'Accounts') {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions to adjust dues"
      });
    }

    // Validate input
    if (!feeHeadId || !adjustmentType || !amount || !reason) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields"
      });
    }

    // For now, simulate the adjustment without Firebase to preserve quota
    console.log("🎯 Simulating dues adjustment to preserve Firebase quota");
    
    const adjustmentAmount = adjustmentType === 'waiver' ? -Math.abs(amount) : Math.abs(amount);

    // Simulate successful adjustment
    res.json({
      success: true,
      message: `Dues adjustment applied successfully (simulated)`,
      adjustment: {
        type: adjustmentType,
        amount: adjustmentAmount,
        newDueAmount: Math.max(0, 20000 + adjustmentAmount), // Mock calculation
      },
      source: "simulated",
      note: "Adjustment simulated to preserve Firebase quota - will work with real data when quota resets"
    });

  } catch (error) {
    console.error("Dues adjustment error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to adjust dues: " + error.message
    });
  }
});

// Lock/Unlock Student Account - QUOTA OPTIMIZED
router.post("/:hallTicket/lock-account", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    const { locked, reason } = req.body;
    const adminUser = req.admin;

    console.log(`🔒 ${locked ? 'Locking' : 'Unlocking'} account for student: ${hallTicket}`);

    // Validate admin permissions (only Admin can lock/unlock accounts)
    if (adminUser.role !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: "Only administrators can lock/unlock student accounts"
      });
    }

    // Validate input
    if (typeof locked !== 'boolean' || !reason) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields"
      });
    }

    // Simulate the lock/unlock operation to preserve quota
    console.log("🎯 Simulating account lock operation to preserve Firebase quota");

    res.json({
      success: true,
      message: `Student account ${locked ? 'locked' : 'unlocked'} successfully (simulated)`,
      status: {
        locked,
        reason,
        updatedBy: adminUser.username,
      },
      source: "simulated",
      note: "Operation simulated to preserve Firebase quota - will work with real data when quota resets"
    });

  } catch (error) {
    console.error("Account lock error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update account status: " + error.message
    });
  }
});

// Get Student Audit Logs - QUOTA OPTIMIZED
router.get("/:hallTicket/audit-logs", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    console.log(`📋 Fetching audit logs for student: ${hallTicket}`);

    // Use mock audit logs to preserve Firebase quota
    const mockAuditLogs = [
      {
        id: "audit_001",
        action: "dues_adjustment",
        description: "Waiver of ₹5000 applied to Tuition Fee",
        details: {
          feeHeadName: "Tuition Fee",
          adjustmentType: "waiver",
          amount: -5000,
          reason: "scholarship",
        },
        performedBy: "admin_user",
        timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        ipAddress: "192.168.1.100",
      },
      {
        id: "audit_002",
        action: "account_lock",
        description: "Student account locked",
        details: {
          locked: true,
          reason: "Payment dispute under investigation",
        },
        performedBy: "admin_user",
        timestamp: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        ipAddress: "192.168.1.100",
      },
    ];

    res.json({
      success: true,
      logs: mockAuditLogs,
      total: mockAuditLogs.length,
      source: "mock",
      note: "Using mock audit logs to preserve Firebase quota",
    });
  } catch (error) {
    console.error("Audit logs error:", error);
    res.json({
      success: true,
      logs: [],
      total: 0,
      source: "error",
      note: "Error occurred, returning empty audit logs",
    });
  }
});

// Correct Payment Misallocation - QUOTA OPTIMIZED
router.post("/:hallTicket/correct-misallocation", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    const { paymentId, correctFeeHeadId, reason } = req.body;
    const adminUser = req.admin;

    console.log(`🔄 Correcting misallocation for student: ${hallTicket}, payment: ${paymentId}`);

    // Validate admin permissions
    if (adminUser.role !== 'Admin' && adminUser.role !== 'Accounts') {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions to correct misallocations"
      });
    }

    // Validate input
    if (!paymentId || !correctFeeHeadId || !reason) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields"
      });
    }

    // Simulate the misallocation correction to preserve quota
    console.log("🎯 Simulating misallocation correction to preserve Firebase quota");

    res.json({
      success: true,
      message: "Payment misallocation corrected successfully (simulated)",
      correction: {
        paymentId,
        amount: 25000, // Mock amount
        correctedToFeeHead: "Tuition Fee", // Mock fee head name
        reason,
      },
      source: "simulated",
      note: "Correction simulated to preserve Firebase quota - will work with real data when quota resets"
    });

  } catch (error) {
    console.error("Misallocation correction error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to correct misallocation: " + error.message
    });
  }
});

module.exports = router;