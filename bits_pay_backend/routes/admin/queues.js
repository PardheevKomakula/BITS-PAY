// Admin Queue Monitoring Routes - Firebase Quota Optimized
const express = require("express");
const router = express.Router();
const { verifyAdminToken } = require("../../middleware/admin/adminAuth");

// Get Queue Status - Real-time monitoring for rush periods
router.get("/status", verifyAdminToken, async (req, res) => {
  try {
    console.log("📊 Fetching queue status for admin dashboard...");
    const firebaseService = require("../../services/firebaseService");

    // Get current queue length and processing metrics
    const queueStats = await getQueueStatistics(firebaseService);

    // Get top 10 waiting students
    const waitingStudents = await getWaitingStudents(firebaseService);

    // Calculate processing rate and ETA
    const processingMetrics = await getProcessingMetrics(firebaseService);

    const queueStatus = {
      currentQueueLength: queueStats.queueLength,
      averageETA: processingMetrics.averageETA,
      processingRate: processingMetrics.processingRate,
      waitingStudents: waitingStudents,
      healthStatus: queueStats.healthStatus,
      lastUpdated: new Date().toISOString(),
      rushPeriodActive: queueStats.queueLength > 50, // Consider rush if >50 in queue
    };

    console.log(
      `✅ Queue status retrieved: ${queueStats.queueLength} in queue`
    );

    res.json({
      success: true,
      queueStatus: queueStatus,
    });
  } catch (error) {
    console.error("❌ Error fetching queue status:", error.message);

    if (
      error.message.includes("RESOURCE_EXHAUSTED") ||
      error.message.includes("Quota exceeded")
    ) {
      return res.status(429).json({
        success: false,
        message:
          "Firebase quota exceeded. Queue status temporarily unavailable.",
        errorType: "quota_exceeded",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch queue status: " + error.message,
    });
  }
});

// Get Queue Health Metrics with Advanced Monitoring
router.get("/health", verifyAdminToken, async (req, res) => {
  try {
    console.log("🏥 Fetching advanced queue health metrics...");
    const firebaseService = require("../../services/firebaseService");

    const healthMetrics = await getAdvancedQueueHealthMetrics(firebaseService);

    res.json({
      success: true,
      healthMetrics: healthMetrics,
    });
  } catch (error) {
    console.error("❌ Error fetching queue health:", error.message);

    if (
      error.message.includes("RESOURCE_EXHAUSTED") ||
      error.message.includes("Quota exceeded")
    ) {
      return res.status(429).json({
        success: false,
        message:
          "Firebase quota exceeded. Health metrics temporarily unavailable.",
        errorType: "quota_exceeded",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch queue health: " + error.message,
    });
  }
});

// Get Real-time Alerts
router.get("/alerts", verifyAdminToken, async (req, res) => {
  try {
    console.log("🚨 Fetching real-time queue alerts...");
    const firebaseService = require("../../services/firebaseService");

    const alerts = await getQueueAlerts(firebaseService);

    res.json({
      success: true,
      alerts: alerts,
    });
  } catch (error) {
    console.error("❌ Error fetching queue alerts:", error.message);

    if (
      error.message.includes("RESOURCE_EXHAUSTED") ||
      error.message.includes("Quota exceeded")
    ) {
      return res.status(429).json({
        success: false,
        message: "Firebase quota exceeded. Alerts temporarily unavailable.",
        errorType: "quota_exceeded",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch queue alerts: " + error.message,
    });
  }
});

// Enable/Disable Throttling
router.post("/throttling", verifyAdminToken, async (req, res) => {
  try {
    const { enabled, reason } = req.body;
    const adminUser = req.admin;

    console.log(`🎛️ ${enabled ? "Enabling" : "Disabling"} queue throttling...`);

    // Validate admin permissions
    if (adminUser.role !== "super_admin" && adminUser.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions to modify throttling settings",
      });
    }

    const firebaseService = require("../../services/firebaseService");

    // Update throttling status
    await firebaseService.db
      .collection("systemStatus")
      .doc("throttling")
      .set({
        active: enabled,
        reason: reason || null,
        updatedBy: adminUser.username,
        updatedAt: new Date(),
        lastToggle: new Date(),
      });

    // Log the action
    await firebaseService.db.collection("auditLogs").add({
      action: "throttling_toggle",
      description: `Queue throttling ${enabled ? "enabled" : "disabled"}`,
      details: {
        enabled,
        reason,
        previousState: !enabled,
      },
      performedBy: adminUser.username,
      performedById: adminUser.adminId,
      timestamp: new Date(),
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get("User-Agent"),
    });

    res.json({
      success: true,
      message: `Queue throttling ${
        enabled ? "enabled" : "disabled"
      } successfully`,
      throttling: {
        active: enabled,
        reason: reason,
        updatedBy: adminUser.username,
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("❌ Error updating throttling:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update throttling: " + error.message,
    });
  }
});

// Get Queue History for Analytics
router.get("/history", verifyAdminToken, async (req, res) => {
  try {
    const { hours = 24 } = req.query;
    console.log(`📈 Fetching queue history for last ${hours} hours...`);

    const firebaseService = require("../../services/firebaseService");
    const queueHistory = await getQueueHistory(
      firebaseService,
      parseInt(hours)
    );

    res.json({
      success: true,
      queueHistory: queueHistory,
    });
  } catch (error) {
    console.error("❌ Error fetching queue history:", error.message);

    if (
      error.message.includes("RESOURCE_EXHAUSTED") ||
      error.message.includes("Quota exceeded")
    ) {
      return res.status(429).json({
        success: false,
        message:
          "Firebase quota exceeded. Queue history temporarily unavailable.",
        errorType: "quota_exceeded",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to fetch queue history: " + error.message,
    });
  }
});

// Helper Functions

async function getQueueStatistics(firebaseService) {
  try {
    // First try to get from Firebase
    let queueLength = 0;

    try {
      const queueQuery = await firebaseService.db
        .collection("paymentQueue")
        .where("status", "in", ["pending", "processing"])
        .count()
        .get();

      queueLength = queueQuery.data().count;
    } catch (firebaseError) {
      console.log(
        "Firebase queue data not available, checking mock queue system..."
      );

      // Fallback to mock queue system (for Flutter app integration)
      const { queueSystem } = require("../../data/mockData");
      queueLength = queueSystem.activeTickets.length;

      console.log(`📊 Using mock queue data: ${queueLength} active tickets`);
    }

    // Determine health status based on queue length
    let healthStatus = "healthy";
    if (queueLength > 100) {
      healthStatus = "critical";
    } else if (queueLength > 50) {
      healthStatus = "warning";
    }

    return {
      queueLength,
      healthStatus,
    };
  } catch (error) {
    console.error("Error getting queue statistics:", error);
    // Return fallback data
    return {
      queueLength: 0,
      healthStatus: "unknown",
    };
  }
}

async function getWaitingStudents(firebaseService) {
  try {
    let waitingStudents = [];

    try {
      // First try Firebase
      const waitingQuery = await firebaseService.db
        .collection("paymentQueue")
        .where("status", "==", "pending")
        .limit(10)
        .get();

      const queueEntries = [];
      waitingQuery.forEach((doc) => {
        const queueEntry = doc.data();
        queueEntries.push({
          hallTicket: queueEntry.hallTicket,
          studentName: queueEntry.studentName,
          amount: parseFloat(queueEntry.amount) || 0,
          waitTime: calculateWaitTime(queueEntry.createdAt),
          createdAt: queueEntry.createdAt?.toDate()?.toISOString() || null,
          createdAtTimestamp: queueEntry.createdAt?.toDate()?.getTime() || 0,
        });
      });

      // Sort by createdAt ascending (FIFO - First In, First Out)
      queueEntries.sort((a, b) => a.createdAtTimestamp - b.createdAtTimestamp);

      // Add position and ETA after sorting
      let position = 1;
      queueEntries.forEach((entry) => {
        waitingStudents.push({
          position: position,
          hallTicket: entry.hallTicket,
          studentName: entry.studentName,
          amount: entry.amount,
          waitTime: entry.waitTime,
          estimatedETA: calculateETA(position, 2), // Assuming 2 minutes per payment
          createdAt: entry.createdAt,
        });
        position++;
      });
    } catch (firebaseError) {
      console.log(
        "Firebase queue data not available, using mock queue system..."
      );

      // Fallback to mock queue system
      const { queueSystem } = require("../../data/mockData");
      const { students } = require("../../data/mockData");

      // Get waiting tickets (first 10)
      const waitingTickets = queueSystem.activeTickets
        .filter(
          (ticket) => ticket.state === "waiting" || ticket.state === "pending"
        )
        .slice(0, 10);

      waitingStudents = waitingTickets.map((ticket, index) => {
        // Find student name from mock data
        const student = students.find((s) => s.hallTicket === ticket.studentId);
        const studentName = student
          ? student.name
          : `Student ${ticket.studentId}`;

        // Calculate total amount from cart snapshot
        const totalAmount = Object.values(ticket.cartSnapshot || {}).reduce(
          (sum, amount) => sum + amount,
          0
        );

        return {
          position: ticket.position || index + 1,
          hallTicket: ticket.studentId,
          studentName: studentName,
          amount: totalAmount,
          waitTime: calculateWaitTime(ticket.createdAt),
          estimatedETA:
            ticket.etaSeconds || calculateETA(ticket.position || index + 1, 2),
          createdAt:
            ticket.createdAt?.toISOString() || new Date().toISOString(),
        };
      });

      console.log(
        `📊 Using mock queue data: ${waitingStudents.length} waiting students`
      );
    }

    return waitingStudents;
  } catch (error) {
    console.error("Error getting waiting students:", error);
    return [];
  }
}

async function getProcessingMetrics(firebaseService) {
  try {
    let processingRate = 30; // Default
    let averageETA = 120; // Default 2 minutes
    let sampleSize = 0;

    try {
      // Try Firebase first
      const recentPaymentsQuery = await firebaseService.db
        .collection("transactions")
        .where("status", "==", "captured")
        .where("createdAt", ">=", new Date(Date.now() - 60 * 60 * 1000)) // Last hour
        .limit(50) // Sample recent payments
        .get();

      const completedPayments = [];
      recentPaymentsQuery.forEach((doc) => {
        const payment = doc.data();
        completedPayments.push({
          createdAt: payment.createdAt?.toDate(),
          completedAt: payment.completedAt
            ? new Date(payment.completedAt)
            : payment.createdAt?.toDate(),
        });
      });

      // Calculate average processing time
      let totalProcessingTime = 0;
      let validProcessingTimes = 0;

      completedPayments.forEach((payment) => {
        if (payment.createdAt && payment.completedAt) {
          const processingTime = payment.completedAt - payment.createdAt;
          if (processingTime > 0 && processingTime < 10 * 60 * 1000) {
            // Valid if < 10 minutes
            totalProcessingTime += processingTime;
            validProcessingTimes++;
          }
        }
      });

      if (validProcessingTimes > 0) {
        const averageProcessingTime =
          totalProcessingTime / validProcessingTimes;
        processingRate = Math.round(60000 / averageProcessingTime); // Payments per minute
        averageETA = Math.round(averageProcessingTime / 1000); // In seconds
        sampleSize = validProcessingTimes;
      }
    } catch (firebaseError) {
      console.log(
        "Firebase transaction data not available, using mock queue metrics..."
      );

      // Use mock queue system metrics
      const { queueSystem } = require("../../data/mockData");
      processingRate = queueSystem.processingRate || 10; // From mock data
      averageETA = Math.round((60 / processingRate) * 60); // Convert to seconds per payment
      sampleSize = 0; // Mock data

      console.log(
        `📊 Using mock processing metrics: ${processingRate} payments/min`
      );
    }

    return {
      processingRate,
      averageETA,
      sampleSize,
    };
  } catch (error) {
    console.error("Error calculating processing metrics:", error);
    return {
      processingRate: 30, // Default: 30 payments per minute
      averageETA: 120, // Default: 2 minutes
      sampleSize: 0,
    };
  }
}

async function getAdvancedQueueHealthMetrics(firebaseService) {
  try {
    // Get comprehensive error metrics
    const [errorQuery, timeoutQuery, throttlingQuery, performanceQuery] =
      await Promise.all([
        // Failed payments (get recent ones and filter in memory)
        firebaseService.db
          .collection("paymentQueue")
          .where("status", "==", "failed")
          .limit(50)
          .get(),

        // Timeout errors (get recent ones and filter in memory)
        firebaseService.db
          .collection("paymentQueue")
          .where("status", "==", "timeout")
          .limit(50)
          .get(),

        // Get throttling status
        firebaseService.db.collection("systemStatus").doc("throttling").get(),

        // Get performance metrics
        firebaseService.db.collection("systemMetrics").doc("performance").get(),
      ]);

    // Filter by last hour and count
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    let errorCount = 0;
    errorQuery.forEach((doc) => {
      const data = doc.data();
      if (data.createdAt && data.createdAt.toDate() >= oneHourAgo) {
        errorCount++;
      }
    });

    let timeoutCount = 0;
    timeoutQuery.forEach((doc) => {
      const data = doc.data();
      if (data.createdAt && data.createdAt.toDate() >= oneHourAgo) {
        timeoutCount++;
      }
    });
    const throttlingData = throttlingQuery.exists ? throttlingQuery.data() : {};
    const performanceData = performanceQuery.exists
      ? performanceQuery.data()
      : {};

    // Calculate advanced metrics
    const totalIssues = errorCount + timeoutCount;
    const systemLoad = calculateAdvancedSystemLoad(
      totalIssues,
      performanceData
    );
    const healthScore = calculateHealthScore(
      errorCount,
      timeoutCount,
      performanceData
    );
    const alerts = generateHealthAlerts(
      errorCount,
      timeoutCount,
      throttlingData,
      performanceData
    );

    return {
      errorRate: errorCount,
      timeoutRate: timeoutCount,
      totalIssues: totalIssues,
      throttlingActive: throttlingData.active || false,
      throttlingReason: throttlingData.reason || null,
      lastErrorTime: throttlingData.lastErrorTime || null,
      systemLoad: systemLoad,
      healthScore: healthScore,
      responseTime: performanceData.avgResponseTime || 0,
      throughput: performanceData.throughput || 0,
      alerts: alerts,
      recommendations: generateAdvancedRecommendations(
        errorCount,
        timeoutCount,
        throttlingData.active,
        performanceData
      ),
      lastUpdated: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error getting advanced health metrics:", error);
    return {
      errorRate: 0,
      timeoutRate: 0,
      totalIssues: 0,
      throttlingActive: false,
      throttlingReason: null,
      lastErrorTime: null,
      systemLoad: "normal",
      healthScore: 100,
      responseTime: 0,
      throughput: 0,
      alerts: [],
      recommendations: [
        "Unable to fetch health metrics. Please check system status.",
      ],
      lastUpdated: new Date().toISOString(),
    };
  }
}

async function getQueueAlerts(firebaseService) {
  try {
    // Get active alerts (simplified query to avoid index requirement)
    const alertsQuery = await firebaseService.db
      .collection("queueAlerts")
      .where("resolved", "==", false)
      .limit(20)
      .get();

    const alerts = [];
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    
    alertsQuery.forEach((doc) => {
      const alert = doc.data();
      const createdAt = alert.createdAt?.toDate()?.getTime() || 0;
      
      // Filter in memory for last 24 hours to avoid compound index
      if (createdAt >= oneDayAgo) {
        alerts.push({
          id: doc.id,
          type: alert.type,
          severity: alert.severity,
          title: alert.title,
          message: alert.message,
          createdAt: alert.createdAt?.toDate()?.toISOString(),
          createdAtTimestamp: createdAt,
          resolved: alert.resolved,
          resolvedAt: alert.resolvedAt?.toDate()?.toISOString() || null,
          metadata: alert.metadata || {},
        });
      }
    });

    // Sort by createdAt descending (most recent first)
    alerts.sort((a, b) => b.createdAtTimestamp - a.createdAtTimestamp);

    // Remove timestamp field used for sorting
    alerts.forEach((alert) => delete alert.createdAtTimestamp);

    return alerts;
  } catch (error) {
    console.error("Error getting queue alerts:", error);
    return [];
  }
}

async function getQueueHistory(firebaseService, hours) {
  try {
    // Get queue snapshots from the last N hours
    const historyQuery = await firebaseService.db
      .collection("queueSnapshots")
      .where("timestamp", ">=", new Date(Date.now() - hours * 60 * 60 * 1000))
      .orderBy("timestamp", "asc")
      .limit(100) // Limit to avoid quota issues
      .get();

    const history = [];
    historyQuery.forEach((doc) => {
      const snapshot = doc.data();
      history.push({
        timestamp: snapshot.timestamp?.toDate()?.toISOString(),
        queueLength: snapshot.queueLength || 0,
        processingRate: snapshot.processingRate || 0,
        errorRate: snapshot.errorRate || 0,
      });
    });

    return history;
  } catch (error) {
    console.error("Error getting queue history:", error);
    return [];
  }
}

// Utility Functions

function calculateWaitTime(createdAt) {
  if (!createdAt) return 0;
  const now = new Date();
  const created = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
  return Math.round((now - created) / 1000); // Wait time in seconds
}

function calculateETA(position, avgProcessingTimeMinutes) {
  return position * avgProcessingTimeMinutes * 60; // ETA in seconds
}

function calculateAdvancedSystemLoad(totalIssues, performanceData) {
  const responseTime = performanceData.avgResponseTime || 0;
  const throughput = performanceData.throughput || 0;

  // Multi-factor load calculation
  let loadScore = 0;

  // Error-based load (40% weight)
  if (totalIssues > 30) loadScore += 40;
  else if (totalIssues > 15) loadScore += 25;
  else if (totalIssues > 5) loadScore += 10;

  // Response time-based load (35% weight)
  if (responseTime > 5000) loadScore += 35; // >5 seconds
  else if (responseTime > 3000) loadScore += 25; // >3 seconds
  else if (responseTime > 1000) loadScore += 15; // >1 second

  // Throughput-based load (25% weight)
  if (throughput < 10) loadScore += 25; // <10 payments/min
  else if (throughput < 20) loadScore += 15; // <20 payments/min
  else if (throughput < 30) loadScore += 5; // <30 payments/min

  if (loadScore >= 70) return "critical";
  if (loadScore >= 40) return "high";
  if (loadScore >= 20) return "medium";
  return "normal";
}

function calculateHealthScore(errorCount, timeoutCount, performanceData) {
  let score = 100;

  // Deduct for errors (max -40 points)
  score -= Math.min(errorCount * 2, 40);

  // Deduct for timeouts (max -30 points)
  score -= Math.min(timeoutCount * 3, 30);

  // Deduct for poor performance (max -30 points)
  const responseTime = performanceData.avgResponseTime || 0;
  if (responseTime > 5000) score -= 30;
  else if (responseTime > 3000) score -= 20;
  else if (responseTime > 1000) score -= 10;

  return Math.max(score, 0);
}

function generateHealthAlerts(
  errorCount,
  timeoutCount,
  throttlingData,
  performanceData
) {
  const alerts = [];

  // Critical error rate alert
  if (errorCount > 25) {
    alerts.push({
      type: "error_rate",
      severity: "critical",
      title: "Critical Error Rate",
      message: `${errorCount} payment failures in the last hour. Immediate attention required.`,
    });
  } else if (errorCount > 15) {
    alerts.push({
      type: "error_rate",
      severity: "warning",
      title: "High Error Rate",
      message: `${errorCount} payment failures in the last hour. Monitor closely.`,
    });
  }

  // Timeout alert
  if (timeoutCount > 10) {
    alerts.push({
      type: "timeout",
      severity: "warning",
      title: "High Timeout Rate",
      message: `${timeoutCount} payment timeouts in the last hour. Check gateway connectivity.`,
    });
  }

  // Performance alert
  const responseTime = performanceData.avgResponseTime || 0;
  if (responseTime > 5000) {
    alerts.push({
      type: "performance",
      severity: "critical",
      title: "Slow Response Time",
      message: `Average response time is ${Math.round(
        responseTime / 1000
      )}s. System may be overloaded.`,
    });
  }

  // Throttling alert
  if (throttlingData.active) {
    alerts.push({
      type: "throttling",
      severity: "info",
      title: "Throttling Active",
      message: `Payment throttling is currently active: ${
        throttlingData.reason || "No reason specified"
      }`,
    });
  }

  return alerts;
}

function generateAdvancedRecommendations(
  errorCount,
  timeoutCount,
  throttlingActive,
  performanceData
) {
  const recommendations = [];

  // Error-based recommendations
  if (errorCount > 25) {
    recommendations.push(
      "🚨 CRITICAL: Enable throttling immediately to prevent system overload"
    );
    recommendations.push("📞 Contact payment gateway support for assistance");
  } else if (errorCount > 15) {
    recommendations.push(
      "⚠️ Consider enabling throttling to reduce error rate"
    );
    recommendations.push("🔍 Investigate recent payment failures for patterns");
  }

  // Timeout-based recommendations
  if (timeoutCount > 10) {
    recommendations.push("🌐 Check network connectivity to payment gateway");
    recommendations.push(
      "⏱️ Consider increasing timeout thresholds temporarily"
    );
  }

  // Performance-based recommendations
  const responseTime = performanceData.avgResponseTime || 0;
  if (responseTime > 5000) {
    recommendations.push(
      "🚀 System performance is degraded - consider scaling resources"
    );
    recommendations.push(
      "🔧 Review database query performance and optimize if needed"
    );
  } else if (responseTime > 3000) {
    recommendations.push(
      "📈 Monitor system resources - performance is below optimal"
    );
  }

  // Throttling recommendations
  if (throttlingActive) {
    recommendations.push(
      "👀 Monitor queue length closely while throttling is active"
    );
    recommendations.push(
      "📊 Review throttling effectiveness and adjust if needed"
    );
  }

  // General recommendations
  if (errorCount === 0 && timeoutCount === 0 && responseTime < 2000) {
    recommendations.push("✅ System running optimally - no action required");
  }

  if (recommendations.length === 0) {
    recommendations.push("📊 System metrics are within normal ranges");
  }

  return recommendations;
}

module.exports = router;
