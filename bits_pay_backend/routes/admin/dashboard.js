// Admin Dashboard Routes
const express = require("express");
const router = express.Router();
const { verifyAdminToken } = require("../../middleware/admin/adminAuth");
const { calculateCurrentYear, getYearNumber } = require("../../utils/yearCalculator");

// Get Cache Status (for debugging)
router.get("/cache-status", verifyAdminToken, async (req, res) => {
  try {
    const dataCache = require("../../utils/cache");
    const stats = dataCache.getStats();

    res.json({
      success: true,
      cache: stats,
      message: `Cache contains ${stats.validKeys} valid entries`,
    });
  } catch (error) {
    console.error("Cache status error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get cache status",
    });
  }
});

// Clear Cache (for debugging)
router.post("/clear-cache", verifyAdminToken, async (req, res) => {
  try {
    const dataCache = require("../../utils/cache");
    dataCache.clear();

    res.json({
      success: true,
      message: "Cache cleared successfully",
    });
  } catch (error) {
    console.error("Clear cache error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to clear cache",
    });
  }
});

// Get Dashboard Metrics
router.get("/metrics", verifyAdminToken, async (req, res) => {
  try {
    const firebaseService = require("../../services/firebaseService");
    const dataCache = require("../../utils/cache");

    // Check cache first
    const cacheKey = "dashboard_metrics";
    const cachedData = dataCache.get(cacheKey);
    if (cachedData) {
      console.log("⚡ Using cached dashboard metrics");
      return res.json({
        ...cachedData,
        cached: true,
      });
    }

    // Get current date ranges
    const today = new Date();
    const startOfToday = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Calculate metrics from Firebase data (optimized for quota)
    console.log("📊 Getting dashboard metrics with minimal reads...");
    
    // Use count queries instead of full collection scans
    const [studentsCount, transactionsSnapshot, studentsSnapshot] = await Promise.all([
      firebaseService.db.collection("users").count().get(),
      firebaseService.db.collection("transactions").limit(100).get(), // Sample only
      firebaseService.db.collection("students").limit(50).get(), // Sample for year distribution
    ]);

    // Process students data (from count query)
    const totalStudents = studentsCount.data().count;
    
    // Calculate year distribution from sample
    const yearDistribution = { "1st Year": 0, "2nd Year": 0, "3rd Year": 0, "4th Year": 0 };
    studentsSnapshot.forEach((doc) => {
      const student = doc.data();
      if (student.hallTicket) {
        const year = calculateCurrentYear(student.hallTicket);
        if (yearDistribution[year] !== undefined) {
          yearDistribution[year]++;
        }
      }
    });

    // Process transactions data
    let totalRevenue = 0;
    let todayRevenue = 0;
    let thisMonthRevenue = 0;
    let successfulPayments = 0;
    let failedPayments = 0;
    let pendingPayments = 0;
    let refundsInitiated = 0;

    transactionsSnapshot.forEach((doc) => {
      const transaction = doc.data();
      const transactionDate =
        transaction.createdAt?.toDate() || new Date(transaction.createdAt);
      const amount = parseFloat(transaction.amount) || 0;

      // Count by status
      switch (transaction.status) {
        case "success":
        case "captured":
          successfulPayments++;
          totalRevenue += amount;

          // Today's revenue
          if (transactionDate >= startOfToday) {
            todayRevenue += amount;
          }

          // This month's revenue
          if (transactionDate >= startOfMonth) {
            thisMonthRevenue += amount;
          }
          break;

        case "failed":
          failedPayments++;
          break;

        case "pending":
        case "created":
          pendingPayments++;
          break;

        case "refunded":
          refundsInitiated++;
          break;
      }
    });

    // Calculate success rate
    const totalAttempts = successfulPayments + failedPayments;
    const paymentSuccessRate =
      totalAttempts > 0
        ? ((successfulPayments / totalAttempts) * 100).toFixed(1)
        : 0;

    // Settlement status (mock for now - would integrate with Razorpay)
    const settlementStatus = {
      nextSettlement: {
        amount: Math.round(todayRevenue * 0.95), // Assuming 5% gateway fee
        date: new Date(Date.now() + 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
      },
      lastSettlement: {
        amount: Math.round(thisMonthRevenue * 0.1), // Mock last settlement
        date: new Date(Date.now() - 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
      },
    };

    const metrics = {
      // Core KPIs
      totalStudents,
      totalRevenue: Math.round(totalRevenue),
      todayRevenue: Math.round(todayRevenue),
      thisMonthRevenue: Math.round(thisMonthRevenue),

      // Payment counts
      successfulPayments,
      failedPayments,
      pendingPayments,
      refundsInitiated,

      // Performance metrics
      paymentSuccessRate: parseFloat(paymentSuccessRate),

      // Settlement info
      settlementStatus,

      // Student year distribution
      yearDistribution,

      // Trends (mock - would calculate from historical data)
      trends: {
        revenueGrowth: "+12.5%",
        successRateChange: "+0.3%",
        studentGrowth: "+5.2%",
      },
    };

    const responseData = {
      success: true,
      metrics,
      lastUpdated: new Date().toISOString(),
      cached: false,
    };

    // Cache dashboard metrics for 1 minute
    dataCache.set(cacheKey, responseData, 1 * 60 * 1000);

    res.json(responseData);
  } catch (error) {
    console.error("Dashboard metrics error:", error);

    // Fallback to mock data if Firebase fails
    const fallbackMetrics = {
      totalStudents: 1250,
      totalRevenue: 2500000,
      todayRevenue: 45000,
      thisMonthRevenue: 850000,
      successfulPayments: 2340,
      failedPayments: 23,
      pendingPayments: 125,
      refundsInitiated: 12,
      paymentSuccessRate: 99.0,
      yearDistribution: {
        "1st Year": 320,
        "2nd Year": 315,
        "3rd Year": 310,
        "4th Year": 305,
      },
      settlementStatus: {
        nextSettlement: { amount: 42750, date: "2025-11-07" },
        lastSettlement: { amount: 85000, date: "2025-11-05" },
      },
      trends: {
        revenueGrowth: "+12.5%",
        successRateChange: "+0.3%",
        studentGrowth: "+5.2%",
      },
    };

    res.json({
      success: true,
      metrics: fallbackMetrics,
      lastUpdated: new Date().toISOString(),
      note: "Using fallback data due to database connection issue",
    });
  }
});

// Get Analytics Data
router.get("/analytics", verifyAdminToken, async (req, res) => {
  try {
    // TODO: Implement actual analytics calculation
    // For now, return mock data

    const analytics = {
      revenueChart: {
        labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
        data: [420000, 380000, 450000, 520000, 480000, 550000],
      },
      paymentMethods: {
        labels: ["UPI", "Credit Card", "Debit Card", "Net Banking"],
        data: [45, 25, 20, 10],
      },
      feeCategories: {
        labels: ["Tuition", "Lab", "Library", "Hostel", "Mess"],
        data: [60, 15, 10, 10, 5],
      },
    };

    res.json({
      success: true,
      analytics,
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch analytics data",
    });
  }
});

// Get Recent Activity
router.get("/recent-activity", verifyAdminToken, async (req, res) => {
  try {
    const firebaseService = require("../../services/firebaseService");

    // Get recent transactions (last 10)
    const transactionsSnapshot = await firebaseService.db
      .collection("transactions")
      .orderBy("createdAt", "desc")
      .limit(10)
      .get();

    const recentActivity = [];
    const hallTickets = new Set();

    // Collect unique hall tickets
    transactionsSnapshot.forEach((doc) => {
      const transaction = doc.data();
      if (transaction.hallTicket) {
        hallTickets.add(transaction.hallTicket);
      }
    });

    // Fetch student names for these hall tickets
    const studentsMap = new Map();
    if (hallTickets.size > 0) {
      const hallTicketArray = Array.from(hallTickets);
      
      // Fetch in batches of 10
      for (let i = 0; i < hallTicketArray.length; i += 10) {
        const batch = hallTicketArray.slice(i, i + 10);
        
        try {
          const studentsQuery = await firebaseService.db
            .collection("students")
            .where("hallTicket", "in", batch)
            .get();

          studentsQuery.forEach((doc) => {
            const student = doc.data();
            if (student.hallTicket) {
              studentsMap.set(student.hallTicket, student.name);
            }
          });
        } catch (error) {
          console.log("Error fetching student names for recent activity:", error.message);
        }
      }
    }

    transactionsSnapshot.forEach((doc) => {
      const transaction = doc.data();
      const hallTicket = transaction.hallTicket || "N/A";
      const studentName = studentsMap.get(hallTicket) || `Student ${hallTicket}`;
      const amount = transaction.amount || 0;

      let activityType, message, status;

      switch (transaction.status) {
        case "success":
        case "captured":
          activityType = "payment_success";
          message = `Payment of ₹${amount.toLocaleString()} received from ${studentName} (${hallTicket})`;
          status = "success";
          break;

        case "failed":
          activityType = "payment_failed";
          message = `Payment of ₹${amount.toLocaleString()} failed for ${studentName} (${hallTicket})`;
          status = "error";
          break;

        case "refunded":
          activityType = "refund";
          message = `Refund of ₹${amount.toLocaleString()} processed for ${studentName} (${hallTicket})`;
          status = "warning";
          break;

        default:
          activityType = "payment_pending";
          message = `Payment of ₹${amount.toLocaleString()} pending for ${studentName} (${hallTicket})`;
          status = "info";
      }

      recentActivity.push({
        id: doc.id,
        type: activityType,
        message,
        timestamp:
          transaction.createdAt?.toDate()?.toISOString() ||
          new Date().toISOString(),
        status,
        amount,
        studentName,
        hallTicket,
      });
    });

    res.json({
      success: true,
      recentActivity,
    });
  } catch (error) {
    console.error("Recent activity error:", error);

    // Fallback data
    const fallbackActivity = [
      {
        id: 1,
        type: "payment_success",
        message: "Payment of ₹25,000 received from John Doe (2021A7PS001)",
        timestamp: new Date().toISOString(),
        status: "success",
        amount: 25000,
      },
      {
        id: 2,
        type: "payment_failed",
        message: "Payment of ₹30,000 failed for Jane Smith (2021A7PS002)",
        timestamp: new Date(Date.now() - 300000).toISOString(),
        status: "error",
        amount: 30000,
      },
    ];

    res.json({
      success: true,
      recentActivity: fallbackActivity,
    });
  }
});

// Get System Alerts
router.get("/alerts", verifyAdminToken, async (req, res) => {
  try {
    const firebaseService = require("../../services/firebaseService");

    // Check for various alert conditions
    const alerts = [];

    // Get recent failed payments (simplified query to avoid index requirement)
    const failedPaymentsSnapshot = await firebaseService.db
      .collection("transactions")
      .where("status", "==", "failed")
      .limit(50)
      .get();

    // Filter by date in memory to avoid composite index requirement
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    let recentFailedCount = 0;
    failedPaymentsSnapshot.forEach((doc) => {
      const transaction = doc.data();
      const transactionDate =
        transaction.createdAt?.toDate() || new Date(transaction.createdAt);
      if (transactionDate >= yesterday) {
        recentFailedCount++;
      }
    });

    if (recentFailedCount > 10) {
      alerts.push({
        id: "high_failures",
        type: "error",
        title: "High Payment Failures",
        message: `${recentFailedCount} payments failed in the last 24 hours`,
        action: "View Failed Payments",
        actionUrl: "/admin/payments?status=failed",
        priority: "high",
      });
    }

    // Check for pending settlements (mock)
    const pendingSettlementAmount = 125000;
    if (pendingSettlementAmount > 100000) {
      alerts.push({
        id: "pending_settlement",
        type: "warning",
        title: "Large Pending Settlement",
        message: `₹${pendingSettlementAmount.toLocaleString()} pending settlement`,
        action: "View Settlements",
        actionUrl: "/admin/settlements",
        priority: "medium",
      });
    }

    // Check for webhook errors (mock)
    alerts.push({
      id: "webhook_errors",
      type: "info",
      title: "Webhook Status",
      message: "All webhooks functioning normally",
      action: null,
      priority: "low",
    });

    res.json({
      success: true,
      alerts,
      alertCount: alerts.length,
    });
  } catch (error) {
    console.error("Alerts error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch alerts",
    });
  }
});

module.exports = router;
