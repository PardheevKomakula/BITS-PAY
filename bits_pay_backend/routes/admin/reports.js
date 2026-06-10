// Admin Reports Routes - BITS PAY Reporting System
const express = require("express");
const router = express.Router();
const { verifyAdminToken } = require("../../middleware/admin/adminAuth");
const ExcelJS = require("exceljs");
const json2csv = require("json2csv").parse;

// Get Report Statistics
router.get("/stats", verifyAdminToken, async (req, res) => {
  try {
    console.log("📊 Fetching report statistics...");
    const firebaseService = require("../../services/firebaseService");
    const { reportType, startDate, endDate } = req.query;

    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999); // End of day

    let stats = {};

    switch (reportType) {
      case "transactions":
        stats = await getTransactionStats(firebaseService, start, end);
        break;
      case "settlements":
        stats = await getSettlementStats(firebaseService, start, end);
        break;
      case "dues_aging":
        stats = await getDuesAgingStats(firebaseService, start, end);
        break;
      case "refunds":
        stats = await getRefundStats(firebaseService, start, end);
        break;
      default:
        stats = {
          totalRecords: 0,
          totalAmount: 0,
          successRate: 0,
          completeness: 100,
        };
    }

    res.json({
      success: true,
      stats: stats,
    });
  } catch (error) {
    console.error("Report stats error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch report statistics",
    });
  }
});

// Generate Report
router.get("/generate", verifyAdminToken, async (req, res) => {
  try {
    console.log("📋 Generating report...");
    const firebaseService = require("../../services/firebaseService");
    const { reportType, startDate, endDate, format } = req.query;

    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    let reportData = [];
    let fileName = "";

    switch (reportType) {
      case "transactions":
        reportData = await generateTransactionReport(
          firebaseService,
          start,
          end
        );
        fileName = `transactions_report_${startDate}_to_${endDate}`;
        break;
      case "settlements":
        reportData = await generateSettlementReport(
          firebaseService,
          start,
          end
        );
        fileName = `settlements_report_${startDate}_to_${endDate}`;
        break;
      case "dues_aging":
        reportData = await generateDuesAgingReport(firebaseService, start, end);
        fileName = `dues_aging_report_${startDate}_to_${endDate}`;
        break;
      case "refunds":
        reportData = await generateRefundReport(firebaseService, start, end);
        fileName = `refunds_report_${startDate}_to_${endDate}`;
        break;
      default:
        throw new Error("Invalid report type");
    }

    if (format === "xlsx") {
      const buffer = await generateExcelReport(reportData, reportType);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}.xlsx"`
      );
      res.send(buffer);
    } else {
      const csv = generateCSVReport(reportData);
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}.csv"`
      );
      res.send(csv);
    }
  } catch (error) {
    console.error("Report generation error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate report: " + error.message,
    });
  }
});

// Helper Functions

async function getTransactionStats(firebaseService, startDate, endDate) {
  try {
    // Get all transactions and filter in memory to avoid composite index requirement
    const transactionsQuery = await firebaseService.db
      .collection("transactions")
      .get();

    let totalRecords = 0;
    let totalAmount = 0;
    let successfulTransactions = 0;

    const startTime = new Date(startDate).getTime();
    const endTime = new Date(endDate).getTime();

    transactionsQuery.forEach((doc) => {
      const transaction = doc.data();
      const transactionTime = transaction.createdAt?.toDate?.()?.getTime() || 
                             new Date(transaction.createdAt).getTime();
      
      // Filter by date range
      if (transactionTime >= startTime && transactionTime <= endTime) {
        totalRecords++;
        totalAmount += parseFloat(transaction.amount) || 0;
        if (transaction.status === "captured") {
          successfulTransactions++;
        }
      }
    });

    return {
      totalRecords,
      totalAmount,
      successRate:
        totalRecords > 0
          ? Math.round((successfulTransactions / totalRecords) * 100)
          : 0,
      completeness: 100,
    };
  } catch (error) {
    console.error("Error getting transaction stats:", error);
    return {
      totalRecords: 0,
      totalAmount: 0,
      successRate: 0,
      completeness: 100,
    };
  }
}

async function getSettlementStats(firebaseService, startDate, endDate) {
  try {
    // For now, return mock data since settlements might not be implemented yet
    return {
      totalRecords: 15,
      totalAmount: 2500000,
      successRate: 95,
      completeness: 98,
    };
  } catch (error) {
    console.error("Error getting settlement stats:", error);
    return {
      totalRecords: 0,
      totalAmount: 0,
      successRate: 0,
      completeness: 100,
    };
  }
}

async function getDuesAgingStats(firebaseService, startDate, endDate) {
  try {
    const feeHeadsQuery = await firebaseService.db
      .collection("feeHeads")
      .where("dueAmount", ">", 0)
      .get();

    let totalRecords = 0;
    let totalAmount = 0;

    feeHeadsQuery.forEach((doc) => {
      const feeHead = doc.data();
      totalRecords++;
      totalAmount += parseFloat(feeHead.dueAmount) || 0;
    });

    return {
      totalRecords,
      totalAmount,
      successRate: 0, // Not applicable for dues aging
      completeness: 100,
    };
  } catch (error) {
    console.error("Error getting dues aging stats:", error);
    return {
      totalRecords: 0,
      totalAmount: 0,
      successRate: 0,
      completeness: 100,
    };
  }
}

async function getRefundStats(firebaseService, startDate, endDate) {
  try {
    // For now, return mock data since refunds might not be implemented yet
    return {
      totalRecords: 5,
      totalAmount: 125000,
      successRate: 100,
      completeness: 100,
    };
  } catch (error) {
    console.error("Error getting refund stats:", error);
    return {
      totalRecords: 0,
      totalAmount: 0,
      successRate: 0,
      completeness: 100,
    };
  }
}

async function generateTransactionReport(firebaseService, startDate, endDate) {
  try {
    // Get all transactions and filter in memory
    const transactionsQuery = await firebaseService.db
      .collection("transactions")
      .get();

    const reportData = [];
    const startTime = new Date(startDate).getTime();
    const endTime = new Date(endDate).getTime();

    for (const doc of transactionsQuery.docs) {
      const transaction = doc.data();
      const transactionTime = transaction.createdAt?.toDate?.()?.getTime() || 
                             new Date(transaction.createdAt).getTime();
      
      // Filter by date range
      if (transactionTime >= startTime && transactionTime <= endTime) {
        // Get student name
        let studentName = "Unknown Student";
        try {
          const studentQuery = await firebaseService.db
            .collection("students")
            .where("hallTicket", "==", transaction.hallTicket)
            .limit(1)
            .get();

          if (!studentQuery.empty) {
            const student = studentQuery.docs[0].data();
            studentName = student.fullName || student.name || studentName;
          }
        } catch (error) {
          console.log("Error fetching student name:", error.message);
        }

        reportData.push({
          "Transaction ID": doc.id,
          "Payment ID": transaction.paymentId || "",
          "Hall Ticket": transaction.hallTicket || "",
          "Student Name": studentName,
          Amount: transaction.amount || 0,
          Method: transaction.method || "",
          Status: transaction.status || "",
          "Created At": transaction.createdAt?.toDate()?.toISOString() || "",
          "Captured At": transaction.capturedAt?.toDate()?.toISOString() || "",
          Email: transaction.email || "",
          Phone: transaction.phone || "",
        });
      }
    }

    return reportData;
  } catch (error) {
    console.error("Error generating transaction report:", error);
    return [];
  }
}

async function generateSettlementReport(firebaseService, startDate, endDate) {
  // Mock settlement data for now
  return [
    {
      "Settlement ID": "SETL_001",
      "Settlement Date": "2024-11-13",
      Amount: 500000,
      Fees: 15000,
      Tax: 2700,
      "Net Amount": 482300,
      Status: "Processed",
      "Transaction Count": 45,
    },
    {
      "Settlement ID": "SETL_002",
      "Settlement Date": "2024-11-12",
      Amount: 750000,
      Fees: 22500,
      Tax: 4050,
      "Net Amount": 723450,
      Status: "Processed",
      "Transaction Count": 67,
    },
  ];
}

async function generateDuesAgingReport(firebaseService, startDate, endDate) {
  try {
    const feeHeadsQuery = await firebaseService.db
      .collection("feeHeads")
      .where("dueAmount", ">", 0)
      .get();

    const reportData = [];

    for (const doc of feeHeadsQuery.docs) {
      const feeHead = doc.data();

      // Get student details
      let studentName = "Unknown Student";
      let studentEmail = "";
      let studentPhone = "";

      try {
        const studentQuery = await firebaseService.db
          .collection("students")
          .where("hallTicket", "==", feeHead.hallTicket)
          .limit(1)
          .get();

        if (!studentQuery.empty) {
          const student = studentQuery.docs[0].data();
          studentName = student.fullName || student.name || studentName;
          studentEmail = student.email || "";
          studentPhone = student.phone || "";
        }
      } catch (error) {
        console.log("Error fetching student details:", error.message);
      }

      // Calculate aging
      const dueDate = feeHead.dueDate?.toDate() || new Date();
      const today = new Date();
      const daysPastDue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));

      let agingBucket = "0-30 days";
      if (daysPastDue > 90) agingBucket = "90+ days";
      else if (daysPastDue > 60) agingBucket = "60-90 days";
      else if (daysPastDue > 30) agingBucket = "30-60 days";

      reportData.push({
        "Hall Ticket": feeHead.hallTicket || "",
        "Student Name": studentName,
        Email: studentEmail,
        Phone: studentPhone,
        "Fee Head": feeHead.name || "",
        "Total Amount": feeHead.totalAmount || 0,
        "Paid Amount": feeHead.paidAmount || 0,
        "Due Amount": feeHead.dueAmount || 0,
        "Due Date": dueDate.toISOString().split("T")[0],
        "Days Past Due": daysPastDue,
        "Aging Bucket": agingBucket,
      });
    }

    return reportData;
  } catch (error) {
    console.error("Error generating dues aging report:", error);
    return [];
  }
}

async function generateRefundReport(firebaseService, startDate, endDate) {
  // Mock refund data for now
  return [
    {
      "Refund ID": "RFD_001",
      "Original Payment ID": "pay_123456",
      "Hall Ticket": "23C31A0594",
      "Student Name": "Komakula Pardheev",
      "Refund Amount": 25000,
      Reason: "Duplicate Payment",
      Status: "Processed",
      "Initiated At": "2024-11-13T10:30:00Z",
      "Processed At": "2024-11-13T11:45:00Z",
    },
  ];
}

async function generateExcelReport(data, reportType) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(
    reportType.charAt(0).toUpperCase() + reportType.slice(1)
  );

  if (data.length > 0) {
    // Add headers
    const headers = Object.keys(data[0]);
    worksheet.addRow(headers);

    // Style headers
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE6F3FF" },
    };

    // Add data rows
    data.forEach((row) => {
      worksheet.addRow(Object.values(row));
    });

    // Auto-fit columns
    worksheet.columns.forEach((column) => {
      let maxLength = 0;
      column.eachCell({ includeEmpty: true }, (cell) => {
        const columnLength = cell.value ? cell.value.toString().length : 10;
        if (columnLength > maxLength) {
          maxLength = columnLength;
        }
      });
      column.width = Math.min(maxLength + 2, 50);
    });
  }

  return await workbook.xlsx.writeBuffer();
}

function generateCSVReport(data) {
  if (data.length === 0) {
    return "No data available";
  }

  return json2csv(data);
}

module.exports = router;
