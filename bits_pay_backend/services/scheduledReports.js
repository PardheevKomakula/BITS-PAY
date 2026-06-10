// Scheduled Reports Service - BITS PAY Admin Dashboard
const cron = require('node-cron');
const nodemailer = require('nodemailer');
const ExcelJS = require('exceljs');
const json2csv = require('json2csv').parse;

class ScheduledReportsService {
  constructor() {
    this.jobs = new Map();
    this.transporter = null;
    this.initializeEmailTransporter();
  }

  // Initialize email transporter
  initializeEmailTransporter() {
    try {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: process.env.SMTP_PORT || 587,
        secure: false,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      console.log('📧 Email transporter initialized');
    } catch (error) {
      console.error('❌ Failed to initialize email transporter:', error);
    }
  }

  // Schedule a new report
  scheduleReport(scheduleConfig) {
    const { id, name, reportType, frequency, recipients, format, enabled } = scheduleConfig;
    
    if (!enabled) {
      console.log(`📋 Report schedule ${name} is disabled`);
      return;
    }

    // Remove existing job if it exists
    if (this.jobs.has(id)) {
      this.jobs.get(id).destroy();
      this.jobs.delete(id);
    }

    // Create cron expression based on frequency
    let cronExpression;
    switch (frequency) {
      case 'daily':
        cronExpression = '0 8 * * *'; // 8 AM daily
        break;
      case 'weekly':
        cronExpression = '0 8 * * 1'; // 8 AM every Monday
        break;
      case 'monthly':
        cronExpression = '0 8 1 * *'; // 8 AM on 1st of every month
        break;
      default:
        console.error(`❌ Invalid frequency: ${frequency}`);
        return;
    }

    // Schedule the job
    const job = cron.schedule(cronExpression, async () => {
      console.log(`📋 Running scheduled report: ${name}`);
      await this.generateAndSendReport(scheduleConfig);
    }, {
      scheduled: true,
      timezone: 'Asia/Kolkata'
    });

    this.jobs.set(id, job);
    console.log(`✅ Scheduled report "${name}" created with frequency: ${frequency}`);
  }

  // Generate and send report via email
  async generateAndSendReport(scheduleConfig) {
    try {
      const { name, reportType, recipients, format } = scheduleConfig;
      
      // Calculate date range based on frequency
      const dateRange = this.getDateRangeForFrequency(scheduleConfig.frequency);
      
      // Generate report data
      const reportData = await this.generateReportData(reportType, dateRange.startDate, dateRange.endDate);
      
      if (reportData.length === 0) {
        console.log(`📋 No data found for report: ${name}`);
        return;
      }

      // Generate file buffer
      let fileBuffer;
      let fileName;
      let mimeType;

      if (format === 'xlsx') {
        fileBuffer = await this.generateExcelBuffer(reportData, reportType);
        fileName = `${reportType}_report_${dateRange.startDate}_to_${dateRange.endDate}.xlsx`;
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      } else {
        fileBuffer = Buffer.from(this.generateCSV(reportData));
        fileName = `${reportType}_report_${dateRange.startDate}_to_${dateRange.endDate}.csv`;
        mimeType = 'text/csv';
      }

      // Send email with attachment
      await this.sendReportEmail({
        recipients,
        subject: `${name} - ${dateRange.startDate} to ${dateRange.endDate}`,
        reportType,
        dateRange,
        fileName,
        fileBuffer,
        mimeType,
        recordCount: reportData.length
      });

      console.log(`✅ Successfully sent scheduled report: ${name}`);
      
    } catch (error) {
      console.error(`❌ Failed to generate/send scheduled report:`, error);
    }
  }

  // Get date range based on frequency
  getDateRangeForFrequency(frequency) {
    const now = new Date();
    let startDate, endDate;

    switch (frequency) {
      case 'daily':
        // Yesterday's data
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 1);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate);
        endDate.setHours(23, 59, 59, 999);
        break;
      
      case 'weekly':
        // Last week's data (Monday to Sunday)
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - startDate.getDay() - 6); // Last Monday
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + 6); // Last Sunday
        endDate.setHours(23, 59, 59, 999);
        break;
      
      case 'monthly':
        // Last month's data
        startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        break;
      
      default:
        // Default to yesterday
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 1);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate);
        endDate.setHours(23, 59, 59, 999);
    }

    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0]
    };
  }

  // Generate report data (reuse existing functions from reports.js)
  async generateReportData(reportType, startDate, endDate) {
    const firebaseService = require('./firebaseService');
    
    switch (reportType) {
      case 'transactions':
        return await this.generateTransactionReport(firebaseService, startDate, endDate);
      case 'settlements':
        return await this.generateSettlementReport(firebaseService, startDate, endDate);
      case 'dues_aging':
        return await this.generateDuesAgingReport(firebaseService, startDate, endDate);
      case 'refunds':
        return await this.generateRefundReport(firebaseService, startDate, endDate);
      default:
        return [];
    }
  }

  // Generate transaction report (copied from reports.js)
  async generateTransactionReport(firebaseService, startDate, endDate) {
    try {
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
        
        if (transactionTime >= startTime && transactionTime <= endTime) {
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

  // Generate settlement report (mock data for now)
  async generateSettlementReport(firebaseService, startDate, endDate) {
    return [
      {
        "Settlement ID": "SETL_001",
        "Settlement Date": startDate,
        Amount: 500000,
        Fees: 15000,
        Tax: 2700,
        "Net Amount": 482300,
        Status: "Processed",
        "Transaction Count": 45,
      }
    ];
  }

  // Generate dues aging report
  async generateDuesAgingReport(firebaseService, startDate, endDate) {
    try {
      const feeHeadsQuery = await firebaseService.db
        .collection("feeHeads")
        .where("dueAmount", ">", 0)
        .get();

      const reportData = [];

      for (const doc of feeHeadsQuery.docs) {
        const feeHead = doc.data();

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

  // Generate refund report (mock data for now)
  async generateRefundReport(firebaseService, startDate, endDate) {
    return [
      {
        "Refund ID": "RFD_001",
        "Original Payment ID": "pay_123456",
        "Hall Ticket": "23C31A0594",
        "Student Name": "Sample Student",
        "Refund Amount": 25000,
        Reason: "Duplicate Payment",
        Status: "Processed",
        "Initiated At": startDate + "T10:30:00Z",
        "Processed At": startDate + "T11:45:00Z",
      }
    ];
  }

  // Generate Excel buffer
  async generateExcelBuffer(data, reportType) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(
      reportType.charAt(0).toUpperCase() + reportType.slice(1)
    );

    if (data.length > 0) {
      const headers = Object.keys(data[0]);
      worksheet.addRow(headers);

      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE6F3FF" },
      };

      data.forEach((row) => {
        worksheet.addRow(Object.values(row));
      });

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

  // Generate CSV
  generateCSV(data) {
    if (data.length === 0) {
      return "No data available";
    }
    return json2csv(data);
  }

  // Send report email
  async sendReportEmail({ recipients, subject, reportType, dateRange, fileName, fileBuffer, mimeType, recordCount }) {
    if (!this.transporter) {
      throw new Error('Email transporter not initialized');
    }

    const mailOptions = {
      from: process.env.SMTP_FROM || 'noreply@bitspay.edu',
      to: recipients.join(', '),
      subject: `BITS PAY - ${subject}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1890ff;">BITS PAY - Scheduled Report</h2>
          
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0;">Report Details</h3>
            <p><strong>Report Type:</strong> ${reportType.replace('_', ' ').toUpperCase()}</p>
            <p><strong>Date Range:</strong> ${dateRange.startDate} to ${dateRange.endDate}</p>
            <p><strong>Records Found:</strong> ${recordCount}</p>
            <p><strong>Generated At:</strong> ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
          </div>
          
          <p>Please find the attached report file. This is an automated email from the BITS PAY Admin Dashboard.</p>
          
          <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666;">
            <p>This email was sent automatically by the BITS PAY system. Please do not reply to this email.</p>
          </div>
        </div>
      `,
      attachments: [
        {
          filename: fileName,
          content: fileBuffer,
          contentType: mimeType
        }
      ]
    };

    await this.transporter.sendMail(mailOptions);
  }

  // Get all scheduled jobs
  getScheduledJobs() {
    return Array.from(this.jobs.keys());
  }

  // Remove a scheduled job
  removeScheduledJob(id) {
    if (this.jobs.has(id)) {
      this.jobs.get(id).destroy();
      this.jobs.delete(id);
      console.log(`🗑️ Removed scheduled report: ${id}`);
      return true;
    }
    return false;
  }

  // Update email configuration
  updateEmailConfig(config) {
    process.env.SMTP_HOST = config.host;
    process.env.SMTP_PORT = config.port;
    process.env.SMTP_USER = config.user;
    process.env.SMTP_PASS = config.pass;
    process.env.SMTP_FROM = config.from;
    
    this.initializeEmailTransporter();
  }
}

module.exports = new ScheduledReportsService();