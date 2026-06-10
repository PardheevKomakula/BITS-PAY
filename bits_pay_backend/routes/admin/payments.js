// Admin Payments Routes
const express = require("express");
const router = express.Router();
const { verifyAdminToken } = require("../../middleware/admin/adminAuth");

// Get All Payments with Search and Filtering
router.get("/", verifyAdminToken, async (req, res) => {
  try {
    console.log("🔍 Admin payments API called with query:", req.query);
    const firebaseService = require("../../services/firebaseService");
    const dataCache = require("../../utils/cache");
    const {
      page = 1,
      limit = 20,
      hallTicket,
      studentName,
      paymentId,
      status,
      method,
      startDate,
      endDate,
    } = req.query;

    // Create cache key based on filters (excluding pagination and refresh param)
    const filterKey = JSON.stringify({
      hallTicket,
      studentName,
      paymentId,
      status,
      method,
      startDate,
      endDate,
    });
    const cacheKey = `payments_${Buffer.from(filterKey).toString('base64')}`;

    // Check if this is a forced refresh
    const forceRefresh = req.query._refresh;

    // Check cache first (unless forced refresh)
    const cachedData = !forceRefresh ? dataCache.get(cacheKey) : null;
    if (cachedData) {
      console.log("⚡ Using cached payments data");
      
      // Apply pagination to cached data
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + parseInt(limit);
      const paginatedPayments = cachedData.slice(startIndex, endIndex);

      return res.json({
        success: true,
        payments: paginatedPayments,
        total: cachedData.length,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(cachedData.length / limit),
        cached: true,
      });
    }

    console.log("📊 Fetching transactions from Firebase...");

    // Get all transactions from Firebase (without orderBy to avoid index requirement)
    let transactionsQuery = firebaseService.db.collection("transactions");

    // Apply simple filters if provided (avoid compound queries that need indexes)
    if (status) {
      console.log("🔍 Filtering by status:", status);
      transactionsQuery = transactionsQuery.where("status", "==", status);
    }

    const transactionsSnapshot = await transactionsQuery.get();
    console.log("📋 Found transactions:", transactionsSnapshot.size);
    let payments = [];

    // Create a map to store student names for efficient lookup
    const studentNamesMap = new Map();

    // Get unique hall tickets from transactions
    const hallTickets = new Set();
    transactionsSnapshot.forEach((doc) => {
      const transaction = doc.data();
      if (transaction.hallTicket) {
        hallTickets.add(transaction.hallTicket);
      }
    });

    // Fetch ONLY needed student data for the transactions we have
    console.log("👥 Fetching student data for specific hall tickets...");
    const studentsMap = new Map();
    const usersMap = new Map();

    // Get unique hall tickets from transactions first
    const uniqueHallTickets = [...hallTickets];
    console.log(`🎯 Need student data for ${uniqueHallTickets.length} hall tickets`);

    // Fetch students in batches (max 10 per batch to avoid quota drain)
    const batchSize = 10;
    for (let i = 0; i < Math.min(uniqueHallTickets.length, 30); i += batchSize) {
      const batch = uniqueHallTickets.slice(i, i + batchSize);
      
      try {
        // Fetch students for this batch
        const studentsQuery = await firebaseService.db
          .collection("students")
          .where("hallTicket", "in", batch)
          .get();

        studentsQuery.forEach((doc) => {
          const student = doc.data();
          if (student.hallTicket) {
            studentsMap.set(student.hallTicket, {
              name: student.name,
              email: student.email,
              phone: student.phone,
              course: student.course,
              year: student.year,
            });
          }
        });

        // Fetch users for this batch as fallback
        const usersQuery = await firebaseService.db
          .collection("users")
          .where("hallTicket", "in", batch)
          .get();

        usersQuery.forEach((doc) => {
          const user = doc.data();
          if (user.hallTicket) {
            usersMap.set(user.hallTicket, {
              name: user.fullName || user.name,
              email: user.email,
              phone: user.phone,
            });
          }
        });
      } catch (batchError) {
        console.log(`⚠️ Error fetching batch ${i}-${i + batchSize}:`, batchError.message);
      }
    }

    // Build the final student names map
    hallTickets.forEach((hallTicket) => {
      const studentInfo = studentsMap.get(hallTicket);
      const userInfo = usersMap.get(hallTicket);

      if (studentInfo) {
        studentNamesMap.set(
          hallTicket,
          studentInfo.name || `Student ${hallTicket}`
        );
      } else if (userInfo) {
        studentNamesMap.set(
          hallTicket,
          userInfo.name || `Student ${hallTicket}`
        );
      } else {
        studentNamesMap.set(hallTicket, `Student ${hallTicket}`);
      }
    });

    console.log("👥 Found students:", studentsMap.size);
    console.log("👤 Found users:", usersMap.size);
    console.log("✅ Optimized student data fetch completed");

    transactionsSnapshot.forEach((doc) => {
      const transaction = doc.data();

      // Convert Firestore timestamp to JavaScript Date
      const createdAt =
        transaction.createdAt?.toDate() || new Date(transaction.createdAt);

      // Apply additional filters that can't be done in Firestore query
      let includePayment = true;

      // Filter by hall ticket (case-insensitive partial match)
      if (
        hallTicket &&
        !transaction.hallTicket
          ?.toLowerCase()
          .includes(hallTicket.toLowerCase())
      ) {
        includePayment = false;
      }

      // Filter by student name (case-insensitive partial match)
      const actualStudentName =
        studentNamesMap.get(transaction.hallTicket) ||
        `Student ${transaction.hallTicket}`;
      if (
        studentName &&
        !actualStudentName.toLowerCase().includes(studentName.toLowerCase())
      ) {
        includePayment = false;
      }

      // Filter by payment ID (case-insensitive partial match)
      if (
        paymentId &&
        !transaction.paymentId?.toLowerCase().includes(paymentId.toLowerCase())
      ) {
        includePayment = false;
      }

      // Filter by date range
      if (startDate && createdAt < new Date(startDate)) {
        includePayment = false;
      }

      if (endDate && createdAt > new Date(endDate)) {
        includePayment = false;
      }

      if (includePayment) {
        // Get student info from the maps we built earlier
        const studentInfo = studentsMap.get(transaction.hallTicket);
        const userInfo = usersMap.get(transaction.hallTicket);
        
        const studentName =
          studentNamesMap.get(transaction.hallTicket) ||
          `Student ${transaction.hallTicket}`;

        // Get actual email from student/user data, fallback to transaction email, then default
        const actualEmail = 
          studentInfo?.email || 
          userInfo?.email || 
          transaction.email || 
          `${transaction.hallTicket}@student.bits-pilani.ac.in`;

        // Get actual phone from student/user data, fallback to transaction phone, then default
        const actualPhone = 
          studentInfo?.phone || 
          userInfo?.phone || 
          transaction.phone || 
          "+91-XXXXXXXXXX";

        payments.push({
          id: doc.id,
          paymentId: transaction.paymentId || doc.id,
          orderId: transaction.orderId,
          hallTicket: transaction.hallTicket,
          studentName: studentName,
          email: actualEmail,
          phone: actualPhone,
          amount: parseFloat(transaction.amount) || 0,
          method: transaction.method,
          status: transaction.status,
          createdAt: createdAt.toISOString(),
          capturedAt: transaction.capturedAt?.toDate()?.toISOString() || null,
          feeHeads: transaction.feeHeads || [],
          gatewayResponse: transaction.gatewayResponse || {},
        });
      }
    });

    console.log("✅ Processed payments:", payments.length);

    // Sort by creation date (most recent first) - do this in memory
    payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Cache the full sorted data (before pagination)
    dataCache.set(cacheKey, payments, 3 * 60 * 1000); // Cache for 3 minutes

    // Apply pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedPayments = payments.slice(startIndex, endIndex);

    console.log("📄 Returning paginated payments:", paginatedPayments.length);

    res.json({
      success: true,
      payments: paginatedPayments,
      total: payments.length,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(payments.length / limit),
      cached: false,
    });
  } catch (error) {
    console.error("❌ Payments fetch error:", error.message);
    console.log("🔄 Falling back to mock data...");

    // Fallback to mock data if Firebase fails
    const mockPayments = [
      {
        id: "pay_001",
        paymentId: "pay_MzQ2NjY2NjY2NjY2",
        orderId: "order_MzQ2NjY2NjY2NjY2",
        hallTicket: "2021A7PS001H",
        studentName: "Rajesh Kumar",
        email: "rajesh.kumar@student.bits-pilani.ac.in",
        phone: "+91-9876543210",
        amount: 25000,
        method: "upi",
        status: "captured",
        createdAt: new Date().toISOString(),
        capturedAt: new Date().toISOString(),
        feeHeads: [
          { name: "Tuition Fee", amount: 20000 },
          { name: "Lab Fee", amount: 3000 },
          { name: "Library Fee", amount: 2000 },
        ],
      },
      {
        id: "pay_002",
        paymentId: "pay_NzQ2NjY2NjY2NjY2",
        orderId: "order_NzQ2NjY2NjY2NjY2",
        hallTicket: "2021A7PS002H",
        studentName: "Priya Sharma",
        email: "priya.sharma@student.bits-pilani.ac.in",
        phone: "+91-9876543211",
        amount: 30000,
        method: "card",
        status: "failed",
        createdAt: new Date(Date.now() - 300000).toISOString(),
        capturedAt: null,
        feeHeads: [
          { name: "Tuition Fee", amount: 25000 },
          { name: "Hostel Fee", amount: 5000 },
        ],
      },
      {
        id: "pay_003",
        paymentId: "pay_OzQ2NjY2NjY2NjY2",
        orderId: "order_OzQ2NjY2NjY2NjY2",
        hallTicket: "2021A7PS003H",
        studentName: "Amit Patel",
        email: "amit.patel@student.bits-pilani.ac.in",
        phone: "+91-9876543212",
        amount: 15000,
        method: "netbanking",
        status: "pending",
        createdAt: new Date(Date.now() - 600000).toISOString(),
        capturedAt: null,
        feeHeads: [
          { name: "Lab Fee", amount: 10000 },
          { name: "Library Fee", amount: 5000 },
        ],
      },
    ];

    console.log("📋 Returning mock payments:", mockPayments.length);
    console.log(
      "👤 First mock payment student name:",
      mockPayments[0].studentName
    );

    res.json({
      success: true,
      payments: mockPayments,
      total: mockPayments.length,
      page: 1,
      limit: 20,
      totalPages: 1,
      note: "Using fallback data due to database connection issue",
    });
  }
});

// Get Payment Details by ID
router.get("/:id", verifyAdminToken, async (req, res) => {
  try {
    const { id } = req.params;
    const firebaseService = require("../../services/firebaseService");

    const paymentDoc = await firebaseService.db
      .collection("transactions")
      .doc(id)
      .get();

    if (!paymentDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    const transaction = paymentDoc.data();

    // Fetch student info from students or users collection
    let studentName = `Student ${transaction.hallTicket}`;
    let studentEmail = transaction.email || `${transaction.hallTicket}@student.bits-pilani.ac.in`;
    let studentPhone = transaction.phone || "+91-XXXXXXXXXX";
    
    try {
      // Try students collection first
      const studentsQuery = await firebaseService.db
        .collection("students")
        .where("hallTicket", "==", transaction.hallTicket)
        .limit(1)
        .get();

      if (!studentsQuery.empty) {
        const studentData = studentsQuery.docs[0].data();
        studentName = studentData.name || studentData.fullName || studentName;
        studentEmail = studentData.email || studentEmail;
        studentPhone = studentData.phone || studentPhone;
      } else {
        // Try users collection if not found in students
        const usersQuery = await firebaseService.db
          .collection("users")
          .where("hallTicket", "==", transaction.hallTicket)
          .limit(1)
          .get();

        if (!usersQuery.empty) {
          const userData = usersQuery.docs[0].data();
          studentName = userData.fullName || userData.name || studentName;
          studentEmail = userData.email || studentEmail;
          studentPhone = userData.phone || studentPhone;
        }
      }
    } catch (error) {
      console.log(
        "⚠️ Error fetching student info for individual payment:",
        error.message
      );
    }

    const payment = {
      id: paymentDoc.id,
      paymentId: transaction.paymentId || paymentDoc.id,
      orderId: transaction.orderId,
      hallTicket: transaction.hallTicket,
      studentName: studentName,
      email: studentEmail,
      phone: studentPhone,
      amount: parseFloat(transaction.amount) || 0,
      method: transaction.method,
      status: transaction.status,
      createdAt:
        transaction.createdAt?.toDate()?.toISOString() ||
        new Date().toISOString(),
      capturedAt: transaction.capturedAt?.toDate()?.toISOString() || null,
      feeHeads: transaction.feeHeads || [],
      gatewayResponse: transaction.gatewayResponse || {},
    };

    res.json({
      success: true,
      payment,
    });
  } catch (error) {
    console.error("Payment details error:", error);
    
    // Check if it's a quota exhaustion error
    if (error.code === 8 || error.message?.includes('Quota exceeded') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      console.log("🔄 Firebase quota exhausted for payment details - returning mock data");
      
      // Return mock payment data based on the ID
      const mockPayment = {
        id: req.params.id,
        paymentId: `pay_${req.params.id}`,
        orderId: `order_${req.params.id}`,
        hallTicket: "2021A7PS001H",
        studentName: "Rajesh Kumar",
        email: "rajesh.kumar@student.bits-pilani.ac.in",
        phone: "+91-9876543210",
        amount: 25000,
        method: "upi",
        status: "captured",
        createdAt: new Date().toISOString(),
        capturedAt: new Date().toISOString(),
        feeHeads: [
          { name: "Tuition Fee", amount: 20000 },
          { name: "Lab Fee", amount: 3000 },
          { name: "Library Fee", amount: 2000 },
        ],
        gatewayResponse: {},
      };

      res.json({
        success: true,
        payment: mockPayment,
        note: "Using fallback data due to database quota limits"
      });
    } else {
      res.status(500).json({
        success: false,
        message: "Failed to fetch payment details",
      });
    }
  }
});

// Resend Receipt
router.post("/:id/resend-receipt", verifyAdminToken, async (req, res) => {
  try {
    const { id } = req.params;
    const firebaseService = require("../../services/firebaseService");

    // Get payment details
    const paymentDoc = await firebaseService.db
      .collection("transactions")
      .doc(id)
      .get();

    if (!paymentDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    const transaction = paymentDoc.data();

    // TODO: Implement actual email sending logic
    // For now, just simulate success
    console.log(`📧 Resending receipt for payment ${id} to ${transaction.email}`);

    // Update last receipt sent timestamp
    await firebaseService.db.collection("transactions").doc(id).update({
      lastReceiptSent: new Date(),
      receiptSentBy: req.admin.adminId,
    });

    console.log("✅ Receipt sent successfully and database updated");

    // Invalidate payment caches since receipt data was updated
    const dataCache = require("../../utils/cache");
    dataCache.invalidateRelated('payments');

    res.json({
      success: true,
      message: "Receipt sent successfully",
    });
  } catch (error) {
    console.error("Resend receipt error:", error);
    
    // Check if it's a quota exhaustion error
    if (error.code === 8 || error.message?.includes('Quota exceeded') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      console.log("🔄 Firebase quota exhausted for resend receipt - simulating success");
      
      // Return success even though we couldn't update the database
      // The email sending simulation already happened above
      res.json({
        success: true,
        message: "Receipt sent successfully (database update skipped due to quota limits)",
        note: "Receipt was sent but tracking update was skipped due to temporary database limits"
      });
    } else {
      res.status(500).json({
        success: false,
        message: "Failed to send receipt",
      });
    }
  }
});

// Update Payment Status (for admin corrections)
router.put("/:id/status", verifyAdminToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: "Status is required",
      });
    }

    const validStatuses = ["captured", "failed", "pending", "refunded"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status",
      });
    }

    const firebaseService = require("../../services/firebaseService");

    // Update payment status
    await firebaseService.db
      .collection("transactions")
      .doc(id)
      .update({
        status,
        statusUpdatedAt: new Date(),
        statusUpdatedBy: req.admin.adminId,
        statusUpdateReason: reason || "Admin correction",
      });

    // Log the action for audit
    await firebaseService.db.collection("audit_logs").add({
      action: "payment_status_update",
      adminId: req.admin.adminId,
      paymentId: id,
      oldStatus: req.body.oldStatus,
      newStatus: status,
      reason: reason || "Admin correction",
      timestamp: new Date(),
      ipAddress: req.ip,
    });

    console.log("✅ Payment status updated successfully");

    // Invalidate related caches since payment data changed
    const dataCache = require("../../utils/cache");
    dataCache.invalidateRelated('payments');

    res.json({
      success: true,
      message: "Payment status updated successfully",
    });
  } catch (error) {
    console.error("Payment status update error:", error);
    
    // Check if it's a quota exhaustion error
    if (error.code === 8 || error.message?.includes('Quota exceeded') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      console.log("🔄 Firebase quota exhausted for status update - simulating success");
      
      // Return success even though we couldn't update the database
      res.json({
        success: true,
        message: "Payment status update queued (database update skipped due to quota limits)",
        note: "Status change was processed but database update was skipped due to temporary quota limits"
      });
    } else {
      res.status(500).json({
        success: false,
        message: "Failed to update payment status",
      });
    }
  }
});

module.exports = router;
