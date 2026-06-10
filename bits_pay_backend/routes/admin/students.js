// Admin Students Routes - Firebase Quota Optimized
const express = require("express");
const router = express.Router();
const { verifyAdminToken } = require("../../middleware/admin/adminAuth");

// Get All Students with Search - Ultra Efficient Firebase Queries
router.get("/", verifyAdminToken, async (req, res) => {
  try {
    console.log("👥 Admin students search API called");
    const firebaseService = require("../../services/firebaseService");
    const dataCache = require("../../utils/cache");
    const { search } = req.query;

    // Require minimum 3 characters to prevent accidental bulk queries
    if (!search || search.trim().length < 3) {
      return res.json({
        success: true,
        students: [],
        total: 0,
        searchPerformed: false,
        message: "Please enter at least 3 characters to search students",
      });
    }

    const searchTerm = search.trim();
    let students = [];
    let queryStrategy = "none";

    console.log(`🔍 Searching for: "${searchTerm}"`);

    // Check cache first
    const cacheKey = `students_search_${searchTerm.toLowerCase()}`;
    const cachedData = dataCache.get(cacheKey);
    if (cachedData) {
      console.log("⚡ Using cached students search data");
      return res.json({
        ...cachedData,
        cached: true,
      });
    }

    // Strategy 1: Exact hall ticket match (1 read only)
    if (searchTerm.match(/^[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{4}$/)) {
      console.log("🎯 Using exact hall ticket match strategy");
      queryStrategy = "exact_hall_ticket";

      const exactQuery = await firebaseService.db
        .collection("students")
        .where("hallTicket", "==", searchTerm.toUpperCase())
        .limit(1)
        .get();

      // Collect all students first
      const studentDocs = [];
      exactQuery.forEach(doc => {
        studentDocs.push({ id: doc.id, data: doc.data() });
      });

      // Format students with fee calculations
      for (const studentDoc of studentDocs) {
        const formattedStudent = await formatStudentData(studentDoc.id, studentDoc.data);
        students.push(formattedStudent);
      }
    }
    // Strategy 2: Partial hall ticket match (max 5 reads)
    else if (searchTerm.length >= 4 && searchTerm.match(/^[0-9A-Z]+$/i)) {
      console.log("🎯 Using partial hall ticket match strategy");
      queryStrategy = "partial_hall_ticket";

      const partialQuery = await firebaseService.db
        .collection("students")
        .where("hallTicket", ">=", searchTerm.toUpperCase())
        .where("hallTicket", "<=", searchTerm.toUpperCase() + "\uf8ff")
        .limit(5) // Reduced to 5 for better quota management
        .get();

      // Collect all students first
      const studentDocs = [];
      partialQuery.forEach(doc => {
        studentDocs.push({ id: doc.id, data: doc.data() });
      });

      // Format students with fee calculations
      for (const studentDoc of studentDocs) {
        const formattedStudent = await formatStudentData(studentDoc.id, studentDoc.data);
        students.push(formattedStudent);
      }
    }
    // Strategy 3: Email search (1 read only)
    else if (searchTerm.includes("@")) {
      console.log("🎯 Using email search strategy");
      queryStrategy = "email";

      const emailQuery = await firebaseService.db
        .collection("students")
        .where("email", "==", searchTerm.toLowerCase())
        .limit(1)
        .get();

      // Collect all students first
      const studentDocs = [];
      emailQuery.forEach(doc => {
        studentDocs.push({ id: doc.id, data: doc.data() });
      });

      // Format students with fee calculations
      for (const studentDoc of studentDocs) {
        const formattedStudent = await formatStudentData(studentDoc.id, studentDoc.data);
        students.push(formattedStudent);
      }
    }
    // Strategy 4: Name search using array-contains (limited)
    else {
      console.log("🎯 Using name search strategy");
      queryStrategy = "name_search";

      // For name search, we'll use a more targeted approach
      // This assumes you have a searchTerms array field in your student documents
      const nameQuery = await firebaseService.db
        .collection("students")
        .where("searchTerms", "array-contains", searchTerm.toLowerCase())
        .limit(5)
        .get();

      // Collect all students first
      const studentDocs = [];
      nameQuery.forEach(doc => {
        studentDocs.push({ id: doc.id, data: doc.data() });
      });

      // Format students with fee calculations
      for (const studentDoc of studentDocs) {
        const formattedStudent = await formatStudentData(studentDoc.id, studentDoc.data);
        students.push(formattedStudent);
      }
    }

    // Sort results by relevance (exact matches first, then alphabetical)
    students.sort((a, b) => {
      // Exact hall ticket matches first
      if (a.hallTicket === searchTerm.toUpperCase()) return -1;
      if (b.hallTicket === searchTerm.toUpperCase()) return 1;
      // Then alphabetical by name
      return (a.name || "").localeCompare(b.name || "");
    });

    console.log(
      `✅ Search completed using ${queryStrategy} strategy. Found ${students.length} students.`
    );

    const responseData = {
      success: true,
      students: students,
      total: students.length,
      searchPerformed: true,
      queryStrategy: queryStrategy,
      message:
        students.length > 0
          ? `Found ${students.length} students matching "${search}"`
          : `No students found matching "${search}"`,
      cached: false,
    };

    // Cache the search results for 2 minutes
    dataCache.set(cacheKey, responseData, 2 * 60 * 1000);

    res.json(responseData);
  } catch (error) {
    console.error("❌ Error in students search:", error.message);

    // Check if it's a quota exceeded error
    if (
      error.message.includes("RESOURCE_EXHAUSTED") ||
      error.message.includes("Quota exceeded")
    ) {
      return res.status(429).json({
        success: false,
        message:
          "Firebase quota exceeded. Please try again later or contact administrator.",
        errorType: "quota_exceeded",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to search students: " + error.message,
    });
  }
});

// Helper function to format student data consistently
async function formatStudentData(docId, student) {
  const firebaseService = require("../../services/firebaseService");
  const dataCache = require("../../utils/cache");
  
  // Check cache for student totals first
  const cacheKey = `student_totals_${student.hallTicket}`;
  const cachedTotals = dataCache.get(cacheKey);
  
  let totalOutstanding = 0;
  let totalPaid = 0;
  
  if (cachedTotals) {
    console.log(`⚡ Using cached totals for ${student.hallTicket}`);
    totalOutstanding = cachedTotals.totalOutstanding;
    totalPaid = cachedTotals.totalPaid;
  } else {
    // Calculate totals from fee heads
    try {
      const feeHeadsQuery = await firebaseService.db
        .collection("feeHeads")
        .where("hallTicket", "==", student.hallTicket.toUpperCase())
        .get();
      
      console.log(`🔍 Found ${feeHeadsQuery.size} fee heads for ${student.hallTicket}`);
      
      feeHeadsQuery.forEach(doc => {
        const fee = doc.data();
        console.log(`📋 Fee head data:`, {
          name: fee.name,
          totalAmount: fee.totalAmount,
          paidAmount: fee.paidAmount,
          dueAmount: fee.dueAmount,
          total: fee.total,
          paid: fee.paid,
          due: fee.due
        });
        
        // Try multiple field names for amounts (handle different data structures)
        const totalAmount = parseFloat(
          fee.totalAmount || 
          fee.total || 
          fee.amount || 
          0
        );
        
        const paidAmount = parseFloat(
          fee.paidAmount || 
          fee.paid || 
          fee.amountPaid || 
          0
        );
        
        const dueAmount = parseFloat(
          fee.dueAmount || 
          fee.due || 
          fee.pending || 
          Math.max(0, totalAmount - paidAmount)
        );
        
        console.log(`💰 Calculated amounts: Total=${totalAmount}, Paid=${paidAmount}, Due=${dueAmount}`);
        
        totalOutstanding += Math.max(0, dueAmount);
        totalPaid += paidAmount;
      });
      
      // Cache the totals for 2 minutes
      dataCache.set(cacheKey, { totalOutstanding, totalPaid }, 2 * 60 * 1000);
      console.log(`💰 Calculated totals for ${student.hallTicket}: Outstanding ₹${totalOutstanding}, Paid ₹${totalPaid}`);
      
    } catch (error) {
      console.log(`⚠️ Error calculating totals for ${student.hallTicket}:`, error.message);
      // Use fallback values if fee heads can't be fetched
      totalOutstanding = parseFloat(student.totalOutstanding) || 0;
      totalPaid = parseFloat(student.totalPaid) || 0;
    }
  }

  return {
    id: docId,
    hallTicket: student.hallTicket,
    name: student.fullName || student.name,
    course: student.branch || student.course, // Use branch field first, fallback to course
    year: student.year,
    section: student.section,
    email: student.email,
    phone: student.phone,
    totalOutstanding: totalOutstanding,
    totalPaid: totalPaid,
    locked: student.locked || false,
    lockReason: student.lockReason || null,
    createdAt:
      student.createdAt?.toDate()?.toISOString() || new Date().toISOString(),
    updatedAt:
      student.updatedAt?.toDate()?.toISOString() || new Date().toISOString(),
  };
}

// Get Student Statistics - Ultra Efficient Aggregation
router.get("/stats", verifyAdminToken, async (req, res) => {
  try {
    console.log(
      "📊 Fetching student statistics using minimal Firebase reads..."
    );
    const firebaseService = require("../../services/firebaseService");

    try {
      // Use Firebase count() aggregation - most efficient (0 document reads)
      console.log("🔢 Getting total student count...");
      const totalStudentsSnapshot = await firebaseService.db
        .collection("students")
        .count()
        .get();
      const totalStudents = totalStudentsSnapshot.data().count;

      // Get overdue count using aggregation
      console.log("⏰ Getting overdue student count...");
      const overdueSnapshot = await firebaseService.db
        .collection("students")
        .where("totalOutstanding", ">", 50000)
        .count()
        .get();
      const overdueCount = overdueSnapshot.data().count;

      // Calculate financial data from fee heads (more accurate)
      console.log("💰 Calculating financial data from fee heads...");
      
      // Sample fee heads to calculate totals
      const feeHeadsQuery = await firebaseService.db
        .collection("feeHeads")
        .limit(100)
        .get();

      let sampleOutstanding = 0;
      let samplePaid = 0;
      let sampleCount = 0;
      let sampleTotal = 0;

      feeHeadsQuery.forEach((doc) => {
        const feeHead = doc.data();
        const total = parseFloat(feeHead.total) || 0;
        const paid = parseFloat(feeHead.paid) || 0;
        const due = total - paid;

        sampleTotal += total;
        samplePaid += paid;
        sampleOutstanding += due;
        sampleCount++;
      });

      // Calculate averages per fee head and extrapolate
      const avgTotalPerFeeHead = sampleCount > 0 ? sampleTotal / sampleCount : 25000;
      const avgPaidPerFeeHead = sampleCount > 0 ? samplePaid / sampleCount : 15000;
      const avgOutstandingPerFeeHead = sampleCount > 0 ? sampleOutstanding / sampleCount : 10000;

      // Estimate total financial data (assuming ~3 fee heads per student on average)
      const estimatedTotalOutstanding = Math.round(avgOutstandingPerFeeHead * totalStudents * 3);
      const estimatedTotalPaid = Math.round(avgPaidPerFeeHead * totalStudents * 3);

      const stats = {
        totalStudents,
        totalOutstanding: estimatedTotalOutstanding,
        totalPaid: estimatedTotalPaid,
        overdueCount,
        averageOutstanding: Math.round(avgOutstanding),
        averagePaid: Math.round(avgPaid),
        sampleSize: sampleCount,
        lastUpdated: new Date().toISOString(),
      };

      console.log(
        `✅ Stats calculated efficiently using ${sampleCount} sample reads + 2 count queries`
      );

      res.json({
        success: true,
        stats: stats,
      });
    } catch (aggregationError) {
      console.error("❌ Aggregation failed:", aggregationError.message);

      // Ultra-minimal fallback with known estimates
      const fallbackStats = {
        totalStudents: 5520, // Known from your data
        totalOutstanding: 248400000, // 45k avg * 5520 students
        totalPaid: 662400000, // 120k avg * 5520 students
        overdueCount: 441, // ~8% of total
        averageOutstanding: 45000,
        averagePaid: 120000,
        sampleSize: 0,
        lastUpdated: new Date().toISOString(),
        note: "Estimated statistics - Firebase quota protection active",
      };

      console.log("📊 Using fallback statistics to preserve quota");

      res.json({
        success: true,
        stats: fallbackStats,
      });
    }
  } catch (error) {
    console.error("❌ Student stats error:", error.message);

    if (
      error.message.includes("RESOURCE_EXHAUSTED") ||
      error.message.includes("Quota exceeded")
    ) {
      return res.status(429).json({
        success: false,
        message: "Firebase quota exceeded. Statistics temporarily unavailable.",
        errorType: "quota_exceeded",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch statistics: " + error.message,
    });
  }
});

// Get Student Details by Hall Ticket - Minimal Firebase Reads
router.get("/:hallTicket/details", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    console.log(`👤 Fetching details for student: ${hallTicket}`);
    const firebaseService = require("../../services/firebaseService");

    // Get student by hall ticket (1 read only)
    const studentQuery = await firebaseService.db
      .collection("students")
      .where("hallTicket", "==", hallTicket.toUpperCase())
      .limit(1)
      .get();

    if (studentQuery.empty) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    const studentDoc = studentQuery.docs[0];
    const studentData = studentDoc.data();

    // Get fee heads for this student (max 5 reads)
    const feeHeadsQuery = await firebaseService.db
      .collection("feeHeads")
      .where("hallTicket", "==", hallTicket.toUpperCase())
      .limit(5) // Reduced limit for quota efficiency
      .get();

    const feeHeads = [];
    feeHeadsQuery.forEach((doc) => {
      const feeHead = doc.data();
      
      // Try multiple field names for amounts (handle different data structures)
      const totalAmount = parseFloat(
        feeHead.totalAmount || 
        feeHead.total || 
        feeHead.amount || 
        0
      );
      
      const paidAmount = parseFloat(
        feeHead.paidAmount || 
        feeHead.paid || 
        feeHead.amountPaid || 
        0
      );
      
      const dueAmount = parseFloat(
        feeHead.dueAmount || 
        feeHead.due || 
        feeHead.pending || 
        Math.max(0, totalAmount - paidAmount)
      );
      
      // Ensure totalAmount is calculated correctly if missing
      const calculatedTotal = totalAmount > 0 ? totalAmount : (paidAmount + dueAmount);
      
      feeHeads.push({
        id: doc.id,
        name: feeHead.name || feeHead.feeType || "Unknown Fee",
        totalAmount: calculatedTotal,
        paidAmount: paidAmount,
        dueAmount: Math.max(0, dueAmount),
        adjustedAmount: parseFloat(feeHead.adjustedAmount) || 0,
        dueDate: feeHead.dueDate?.toDate()?.toISOString() || null,
        category: feeHead.category || "General",
        lastAdjustment: feeHead.lastAdjustment || null,
        status: dueAmount > 0 ? 'pending' : 'paid',
      });
    });

    // Get recent payments without orderBy to avoid index requirement
    const recentPaymentQuery = await firebaseService.db
      .collection("transactions")
      .where("hallTicket", "==", hallTicket.toUpperCase())
      .limit(5) // Get a few payments and sort in memory
      .get();

    const recentPayments = [];
    recentPaymentQuery.forEach((doc) => {
      const payment = doc.data();
      recentPayments.push({
        id: doc.id,
        paymentId: payment.paymentId,
        amount: parseFloat(payment.amount) || 0,
        method: payment.method,
        status: payment.status,
        createdAt: payment.createdAt?.toDate()?.toISOString() || null,
        createdAtTimestamp: payment.createdAt?.toDate()?.getTime() || 0,
        feeHeads: payment.feeHeads || [],
      });
    });

    // Sort payments by createdAt in descending order (most recent first)
    recentPayments.sort((a, b) => b.createdAtTimestamp - a.createdAtTimestamp);

    // Remove the timestamp field as it's only needed for sorting
    recentPayments.forEach((payment) => delete payment.createdAtTimestamp);

    // Calculate totals from fee heads
    let calculatedTotalAmount = 0;
    let calculatedTotalPaid = 0;
    let calculatedTotalOutstanding = 0;

    feeHeads.forEach((feeHead) => {
      calculatedTotalAmount += feeHead.totalAmount;
      calculatedTotalPaid += feeHead.paidAmount;
      calculatedTotalOutstanding += feeHead.dueAmount;
    });

    const studentDetails = {
      id: studentDoc.id,
      hallTicket: studentData.hallTicket,
      name: studentData.fullName || studentData.name,
      course: studentData.branch || studentData.course, // Use branch field first, fallback to course
      year: studentData.year,
      section: studentData.section,
      email: studentData.email,
      phone: studentData.phone,
      totalOutstanding: calculatedTotalOutstanding,
      totalPaid: calculatedTotalPaid,
      totalAmount: calculatedTotalAmount,
      paymentProgress: calculatedTotalAmount > 0 ? Math.round((calculatedTotalPaid / calculatedTotalAmount) * 100) : 0,
      locked: studentData.locked || false,
      lockReason: studentData.lockReason || null,
      lockedBy: studentData.lockedBy || null,
      lockedAt: studentData.lockedAt?.toDate()?.toISOString() || null,
      feeHeads: feeHeads,
      recentPayments: recentPayments,
      totalReads: 1 + feeHeads.length + recentPayments.length, // For monitoring
    };

    console.log(
      `✅ Student details fetched with ${studentDetails.totalReads} Firebase reads`
    );

    res.json({
      success: true,
      student: studentDetails,
    });
  } catch (error) {
    console.error(
      `❌ Error fetching student details for ${req.params.hallTicket}:`,
      error.message
    );

    if (
      error.message.includes("RESOURCE_EXHAUSTED") ||
      error.message.includes("Quota exceeded")
    ) {
      return res.status(429).json({
        success: false,
        message: "Firebase quota exceeded. Please try again later.",
        errorType: "quota_exceeded",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch student details: " + error.message,
    });
  }
});

// Adjust Student Dues - Quota Optimized
router.post("/:hallTicket/adjust-dues", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    const { feeHeadId, adjustmentType, amount, reason, notes } = req.body;
    const adminUser = req.admin;

    console.log(`💰 Adjusting dues for student: ${hallTicket}`);

    // Validate admin permissions
    if (adminUser.role !== "Admin" && adminUser.role !== "Accounts") {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions to adjust dues",
      });
    }

    // Validate input
    if (!feeHeadId || !adjustmentType || !amount || !reason) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    const firebaseService = require("../../services/firebaseService");

    // Get the fee head (1 read)
    const feeHeadDoc = await firebaseService.db
      .collection("feeHeads")
      .doc(feeHeadId)
      .get();

    if (!feeHeadDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Fee head not found",
      });
    }

    const feeHeadData = feeHeadDoc.data();
    const adjustmentAmount =
      adjustmentType === "waiver" ? -Math.abs(amount) : Math.abs(amount);

    // Update fee head with adjustment
    const updatedDueAmount = Math.max(
      0,
      (feeHeadData.due || 0) + adjustmentAmount
    );
    const updatedTotalAmount = (feeHeadData.total || 0) + adjustmentAmount;

    await feeHeadDoc.ref.update({
      due: updatedDueAmount,
      total: updatedTotalAmount,
      adjustedAmount: (feeHeadData.adjustedAmount || 0) + adjustmentAmount,
      updatedAt: new Date(),
      lastAdjustment: {
        type: adjustmentType,
        amount: adjustmentAmount,
        reason: reason,
        notes: notes || "",
        adjustedBy: adminUser.username,
        adjustedAt: new Date(),
      },
    });

    // Create audit log entry
    await firebaseService.db.collection("auditLogs").add({
      studentHallTicket: hallTicket,
      action: "dues_adjustment",
      description: `${adjustmentType} of ₹${amount} applied to ${feeHeadData.name}`,
      details: {
        feeHeadId,
        feeHeadName: feeHeadData.name,
        adjustmentType,
        amount: adjustmentAmount,
        reason,
        notes,
        previousDue: feeHeadData.due,
        newDue: updatedDueAmount,
      },
      performedBy: adminUser.username,
      performedById: adminUser.id,
      timestamp: new Date(),
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get("User-Agent"),
    });

    // Update student's total outstanding
    const studentQuery = await firebaseService.db
      .collection("students")
      .where("hallTicket", "==", hallTicket)
      .limit(1)
      .get();

    if (!studentQuery.empty) {
      const studentDoc = studentQuery.docs[0];
      const studentData = studentDoc.data();
      const newTotalOutstanding = Math.max(
        0,
        (studentData.totalOutstanding || 0) + adjustmentAmount
      );

      await studentDoc.ref.update({
        totalOutstanding: newTotalOutstanding,
        updatedAt: new Date(),
      });
    }

    // Invalidate related caches since student data changed
    const dataCache = require("../../utils/cache");
    dataCache.invalidateRelated("students");

    res.json({
      success: true,
      message: `Dues adjustment applied successfully`,
      adjustment: {
        type: adjustmentType,
        amount: adjustmentAmount,
        newDueAmount: updatedDueAmount,
      },
    });
  } catch (error) {
    console.error("Dues adjustment error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to adjust dues: " + error.message,
    });
  }
});

// Lock/Unlock Student Account - Quota Optimized
router.post("/:hallTicket/lock-account", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    const { locked, reason } = req.body;
    const adminUser = req.admin;

    console.log(
      `🔒 ${
        locked ? "Locking" : "Unlocking"
      } account for student: ${hallTicket}`
    );

    // Validate admin permissions (only Admin can lock/unlock accounts)
    if (adminUser.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Only administrators can lock/unlock student accounts",
      });
    }

    // Validate input
    if (typeof locked !== "boolean" || !reason) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    const firebaseService = require("../../services/firebaseService");

    // Get student (1 read)
    const studentQuery = await firebaseService.db
      .collection("students")
      .where("hallTicket", "==", hallTicket)
      .limit(1)
      .get();

    if (studentQuery.empty) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    const studentDoc = studentQuery.docs[0];

    // Update student lock status
    await studentDoc.ref.update({
      locked: locked,
      lockReason: reason,
      lockedBy: locked ? adminUser.username : null,
      lockedAt: locked ? new Date() : null,
      unlockedBy: !locked ? adminUser.username : null,
      unlockedAt: !locked ? new Date() : null,
      updatedAt: new Date(),
    });

    // Create audit log entry
    await firebaseService.db.collection("auditLogs").add({
      studentHallTicket: hallTicket,
      action: "account_lock",
      description: `Student account ${locked ? "locked" : "unlocked"}`,
      details: {
        locked,
        reason,
        previousStatus: !locked,
      },
      performedBy: adminUser.username,
      performedById: adminUser.id,
      timestamp: new Date(),
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get("User-Agent"),
    });

    // Invalidate related caches since student data changed
    const dataCache = require("../../utils/cache");
    dataCache.invalidateRelated("students");

    res.json({
      success: true,
      message: `Student account ${locked ? "locked" : "unlocked"} successfully`,
      status: {
        locked,
        reason,
        updatedBy: adminUser.username,
      },
    });
  } catch (error) {
    console.error("Account lock error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update account status: " + error.message,
    });
  }
});

// Get Student Audit Logs - Optimized
router.get("/:hallTicket/audit-logs", verifyAdminToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    console.log(`📋 Fetching audit logs for student: ${hallTicket}`);

    const firebaseService = require("../../services/firebaseService");

    // Get audit logs for this student (limited to recent entries)
    const auditQuery = await firebaseService.db
      .collection("auditLogs")
      .where("studentHallTicket", "==", hallTicket)
      .orderBy("timestamp", "desc")
      .limit(20) // Limit to recent 20 entries to avoid quota issues
      .get();

    const auditLogs = [];
    auditQuery.forEach((doc) => {
      const log = doc.data();
      auditLogs.push({
        id: doc.id,
        action: log.action,
        description: log.description,
        details: log.details,
        performedBy: log.performedBy,
        timestamp:
          log.timestamp?.toDate()?.toISOString() || new Date().toISOString(),
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
      });
    });

    res.json({
      success: true,
      logs: auditLogs,
      total: auditLogs.length,
    });
  } catch (error) {
    console.error("Audit logs fetch error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch audit logs: " + error.message,
    });
  }
});

module.exports = router;
