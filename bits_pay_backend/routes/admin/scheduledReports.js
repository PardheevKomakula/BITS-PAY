const express = require("express");
const router = express.Router();
const scheduledReportsService = require("../../services/scheduledReports");

// In-memory storage for scheduled reports (in production, use database)
// Using global to prevent resets during development
// Force reset to clear existing mock data
global.scheduledReports = []; // Start with empty array - no mock data

const scheduledReports = global.scheduledReports;

// Get all scheduled reports
router.get("/", async (req, res) => {
  try {
    console.log("📋 Fetching scheduled reports...");
    console.log("📋 Current reports count:", global.scheduledReports.length);
    console.log("📋 Reports list:", global.scheduledReports.map(r => ({ id: r.id, name: r.name })));

    res.json({
      success: true,
      data: global.scheduledReports,
    });
  } catch (error) {
    console.error("Error fetching scheduled reports:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch scheduled reports",
    });
  }
});

// Create new scheduled report
router.post("/", async (req, res) => {
  try {
    console.log("📋 Creating scheduled report...");
    const { name, reportType, frequency, recipients, format, enabled } =
      req.body;

    // Validate required fields
    if (!name || !reportType || !frequency || !recipients || !format) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    // Generate unique ID
    const id = `${reportType}-${frequency}-${Date.now()}`;

    const scheduleConfig = {
      id,
      name,
      reportType,
      frequency,
      recipients: Array.isArray(recipients) ? recipients : [recipients],
      format,
      enabled: enabled !== false,
      lastRun: null,
      nextRun: new Date(Date.now() + getNextRunDelay(frequency)).toISOString(),
    };

    // Add to in-memory storage
    global.scheduledReports.push(scheduleConfig);
    console.log("📋 Added new report. Total reports:", global.scheduledReports.length);
    console.log("📋 New report details:", JSON.stringify(scheduleConfig, null, 2));

    // Schedule the report
    scheduledReportsService.scheduleReport(scheduleConfig);

    res.json({
      success: true,
      data: scheduleConfig,
    });
  } catch (error) {
    console.error("Error creating scheduled report:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create scheduled report",
    });
  }
});

// Update scheduled report
router.put("/:id", async (req, res) => {
  try {
    console.log(`📋 Updating scheduled report: ${req.params.id}`);
    const { id } = req.params;
    const { name, reportType, frequency, recipients, format, enabled } =
      req.body;

    // Find and update the report in storage
    const reportIndex = global.scheduledReports.findIndex(report => report.id === id);
    if (reportIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Scheduled report not found",
      });
    }

    const scheduleConfig = {
      id,
      name,
      reportType,
      frequency,
      recipients: Array.isArray(recipients) ? recipients : [recipients],
      format,
      enabled: enabled !== false,
      lastRun: global.scheduledReports[reportIndex].lastRun,
      nextRun: enabled !== false
        ? new Date(Date.now() + getNextRunDelay(frequency)).toISOString()
        : null,
    };

    // Update in storage
    global.scheduledReports[reportIndex] = scheduleConfig;

    // Remove old schedule and create new one
    scheduledReportsService.removeScheduledJob(id);
    if (enabled !== false) {
      scheduledReportsService.scheduleReport(scheduleConfig);
    }

    res.json({
      success: true,
      data: scheduleConfig,
    });
  } catch (error) {
    console.error("Error updating scheduled report:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update scheduled report",
    });
  }
});

// Clear all reports (for testing) - MUST be before /:id route
router.delete("/clear-all", async (req, res) => {
  try {
    console.log("�️ Clearning all scheduled reports...");
    global.scheduledReports.length = 0; // Clear the array
    console.log("🗑️ All reports cleared. Count:", global.scheduledReports.length);
    
    res.json({
      success: true,
      message: "All scheduled reports cleared",
    });
  } catch (error) {
    console.error("Error clearing reports:", error);
    res.status(500).json({
      success: false,
      message: "Failed to clear reports",
    });
  }
});

// Delete scheduled report
router.delete("/:id", async (req, res) => {
  try {
    console.log(`📋 Deleting scheduled report: ${req.params.id}`);
    const { id } = req.params;

    // Find and remove from storage
    const reportIndex = global.scheduledReports.findIndex(report => report.id === id);
    if (reportIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Scheduled report not found",
      });
    }

    // Remove from storage
    global.scheduledReports.splice(reportIndex, 1);
    console.log(`📋 Removed report. Remaining reports: ${global.scheduledReports.length}`);

    // Remove from scheduler
    const removed = scheduledReportsService.removeScheduledJob(id);

    res.json({
      success: true,
      message: "Scheduled report deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting scheduled report:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete scheduled report",
    });
  }
});

// Test email configuration
router.post("/test-email", async (req, res) => {
  try {
    console.log("📧 Testing email configuration...");
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email address is required",
      });
    }

    // Send test email
    await scheduledReportsService.sendReportEmail({
      recipients: [email],
      subject: "Test Email Configuration",
      reportType: "test",
      dateRange: { startDate: "2024-01-01", endDate: "2024-01-01" },
      fileName: "test.txt",
      fileBuffer: Buffer.from(
        "This is a test email from BITS PAY Admin Dashboard."
      ),
      mimeType: "text/plain",
      recordCount: 1,
    });

    res.json({
      success: true,
      message: "Test email sent successfully",
    });
  } catch (error) {
    console.error("Error sending test email:", error);
    res.status(500).json({
      success: false,
      message: "Failed to send test email: " + error.message,
    });
  }
});

// Trigger manual report generation
router.post("/:id/run", async (req, res) => {
  try {
    console.log(`📋 Manually triggering report: ${req.params.id}`);
    const { id } = req.params;

    // Mock schedule config for manual run
    const scheduleConfig = {
      id,
      name: "Manual Report",
      reportType: "transactions",
      frequency: "daily",
      recipients: ["admin@bits.edu"],
      format: "xlsx",
    };

    // Generate and send report
    await scheduledReportsService.generateAndSendReport(scheduleConfig);

    res.json({
      success: true,
      message: "Report generated and sent successfully",
    });
  } catch (error) {
    console.error("Error running manual report:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate report: " + error.message,
    });
  }
});

// Get available recipients
router.get('/recipients', async (req, res) => {
  try {
    console.log('📋 Fetching available recipients...');
    
    // Return predefined recipients for accounts staff
    const recipients = [
      {
        id: 'accounts-head',
        name: 'Accounts Head',
        email: 'accounts.head@bits.edu',
        department: 'Accounts',
        role: 'Head'
      },
      {
        id: 'accounts-manager',
        name: 'Accounts Manager',
        email: 'accounts.manager@bits.edu',
        department: 'Accounts',
        role: 'Manager'
      },
      {
        id: 'finance-controller',
        name: 'Finance Controller',
        email: 'finance.controller@bits.edu',
        department: 'Finance',
        role: 'Controller'
      },
      {
        id: 'admin-officer',
        name: 'Administrative Officer',
        email: 'admin.officer@bits.edu',
        department: 'Administration',
        role: 'Officer'
      },
      {
        id: 'registrar',
        name: 'Registrar',
        email: 'registrar@bits.edu',
        department: 'Administration',
        role: 'Registrar'
      },
      {
        id: 'dean-admin',
        name: 'Dean Administration',
        email: 'dean.admin@bits.edu',
        department: 'Administration',
        role: 'Dean'
      },
      {
        id: 'it-support',
        name: 'IT Support Team',
        email: 'it.support@bits.edu',
        department: 'IT',
        role: 'Support'
      }
    ];

    res.json({
      success: true,
      recipients
    });
  } catch (error) {
    console.error('Error fetching recipients:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch recipients'
    });
  }
});

// Helper function to calculate next run delay
function getNextRunDelay(frequency) {
  switch (frequency) {
    case "daily":
      return 24 * 60 * 60 * 1000; // 24 hours
    case "weekly":
      return 7 * 24 * 60 * 60 * 1000; // 7 days
    case "monthly":
      return 30 * 24 * 60 * 60 * 1000; // 30 days
    default:
      return 24 * 60 * 60 * 1000;
  }
}

module.exports = router;
