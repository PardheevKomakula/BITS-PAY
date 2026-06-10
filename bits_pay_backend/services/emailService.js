const nodemailer = require("nodemailer");
const logger = require("../utils/logger");
const LogoService = require("./logoService");

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  // Generate enhanced HTML receipt template
  generateReceiptHTML(transactionData) {
    const {
      receiptNumber,
      paymentId,
      studentName,
      hallTicket,
      amount,
      method,
      completedAt,
      allocations,
    } = transactionData;

    const formatDate = (date) => {
      const d = new Date(date);
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    };

    const formatTime = (date) => {
      const d = new Date(date);
      return d.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    };

    const formatDateTime = (date) => {
      const d = new Date(date);
      return d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    };

    // Generate verification code
    const verificationCode = `BITS-PAY-${receiptNumber}-${formatDate(
      completedAt
    ).replace(/\//g, "")}-${Math.random()
      .toString(36)
      .substring(2, 10)
      .toUpperCase()}`;

    // Generate fee items HTML
    const feeItemsHTML = allocations
      .map(
        (item, index) => `
      <tr>
        <td style="text-align: center;">${index + 1}</td>
        <td>${item.feeHeadName}</td>
        <td class="amount-col">₹${item.amount.toLocaleString("en-IN")}</td>
      </tr>
    `
      )
      .join("");

    // Convert amount to words
    const amountInWords = this.numberToWords(amount) + " Rupees Only";

    // Format payment method
    const paymentModeDisplay =
      method === "upi"
        ? "UPI"
        : method === "card"
        ? "Credit/Debit Card"
        : method === "netbanking"
        ? "Net Banking"
        : method.toUpperCase();

    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>Payment Receipt - BITS PAY</title>
        <style>
            @page {
                size: A4;
                margin: 15mm;
            }
            body { 
                font-family: 'Arial', sans-serif; 
                margin: 0; 
                padding: 0; 
                background-color: white; 
                color: #000;
                font-size: 11px;
                line-height: 1.3;
            }
            .container { 
                max-width: 100%; 
                background: white; 
                border: 1px solid #333;
            }
            .header { 
                text-align: center; 
                padding: 12px; 
                border-bottom: 1px solid #333;
                background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
            }
            .header h1 { 
                margin: 0 0 3px 0; 
                font-size: 16px; 
                font-weight: bold;
                color: #2c3e50;
            }
            .header .subtitle {
                font-size: 13px;
                font-weight: bold;
                color: #34495e;
                margin: 2px 0;
            }
            .header p { 
                margin: 1px 0; 
                font-size: 9px;
                color: #555;
            }
            .content { 
                padding: 15px; 
            }
            .receipt-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 15px;
                padding: 8px;
                background-color: #f8f9fa;
                border: 1px solid #dee2e6;
            }
            .original-copy {
                font-size: 12px;
                font-weight: bold;
                color: #e74c3c;
            }
            .receipt-details {
                text-align: right;
                font-size: 10px;
            }
            .student-info { 
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 15px;
                margin-bottom: 15px;
                font-size: 11px;
                padding: 10px;
                background-color: #f8f9fa;
                border: 1px solid #dee2e6;
            }
            .fee-table { 
                width: 100%; 
                border-collapse: collapse; 
                margin: 15px 0;
                font-size: 11px;
            }
            .fee-table th, .fee-table td { 
                border: 1px solid #333; 
                padding: 6px; 
                text-align: left;
            }
            .fee-table th { 
                background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
                color: white;
                font-weight: bold;
                text-align: center;
            }
            .fee-table .amount-col {
                text-align: right;
                font-weight: bold;
            }
            .total-row {
                font-weight: bold;
                background: linear-gradient(135deg, #27ae60 0%, #229954 100%);
                color: white;
            }
            .amount-words {
                text-align: center;
                margin: 15px 0;
                padding: 8px;
                background-color: #fff3cd;
                border: 1px solid #ffeaa7;
                font-weight: bold;
                font-size: 12px;
            }
            .payment-info {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
                margin: 15px 0;
                padding: 10px;
                background-color: #e8f5e8;
                border: 1px solid #c3e6c3;
                font-size: 11px;
            }
            .verification-section {
                margin-top: 25px;
                padding: 15px;
                background-color: #f8f9fa;
                border: 1px solid #dee2e6;
                border-radius: 5px;
            }
            .verification-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 15px;
                font-size: 10px;
                margin-bottom: 15px;
            }
            .digital-stamp {
                text-align: center;
                padding: 12px;
                background: linear-gradient(135deg, #27ae60 0%, #229954 100%);
                color: white;
                border-radius: 5px;
                font-weight: bold;
                margin: 10px 0;
            }
            .footer-disclaimer {
                text-align: center;
                font-size: 9px;
                color: #666;
                line-height: 1.4;
                margin-top: 10px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>Balaji Institute of Technology and Science</h1>
                <div class="subtitle">(AUTONOMOUS)</div>
                <p>Laknepally(V), Narsampet(M), Warangal - 506331</p>
                <p>Accredited By NBA & NAAC A+ | Affiliated to JNTUH | Approved by AICTE</p>
                <p>www.bitswgl.ac.in | principal@bitswgl.ac.in | Ph: 98660-50044</p>
            </div>
            
            <div class="content">
                <div class="receipt-header">
                    <div class="original-copy">ORIGINAL COPY</div>
                    <div class="receipt-details">
                        <strong>Receipt No:</strong> ${receiptNumber}<br>
                        <strong>Date:</strong> ${formatDate(completedAt)}
                    </div>
                </div>
                
                <div class="student-info">
                    <div>
                        <strong>Student Name:</strong> ${studentName}
                    </div>
                    <div>
                        <strong>Roll Number:</strong> ${hallTicket}
                    </div>
                </div>

                <table class="fee-table">
                    <thead>
                        <tr>
                            <th style="width: 10%;">S.No</th>
                            <th style="width: 60%;">Fee Description</th>
                            <th style="width: 30%;">Amount (₹)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${feeItemsHTML}
                        <tr class="total-row">
                            <td colspan="2" style="text-align: center;"><strong>TOTAL AMOUNT</strong></td>
                            <td class="amount-col"><strong>₹${amount.toLocaleString(
                              "en-IN"
                            )}</strong></td>
                        </tr>
                    </tbody>
                </table>

                <div class="amount-words">
                    <strong>Amount in Words:</strong> ${amountInWords}
                </div>

                <div class="payment-info">
                    <div>
                        <strong>Payment Mode:</strong> ${paymentModeDisplay}<br>
                        <strong>Transaction ID:</strong> ${paymentId}
                    </div>
                    <div>
                        <strong>Payment Date:</strong> ${formatDate(
                          completedAt
                        )}<br>
                        <strong>Payment Time:</strong> ${formatTime(
                          completedAt
                        )}
                    </div>
                </div>

                <div class="verification-section">
                    <div class="verification-grid">
                        <div>
                            <div style="margin-bottom: 8px;"><strong>Payment Status:</strong> <span style="color: #27ae60;">VERIFIED ✓</span></div>
                            <div style="margin-bottom: 8px;"><strong>Processing System:</strong> BITS PAY</div>
                            <div><strong>Payment Gateway:</strong> Razorpay Secure</div>
                        </div>
                        <div>
                            <div style="margin-bottom: 8px;"><strong>Generated On:</strong> ${formatDateTime(
                              completedAt
                            )}</div>
                            <div style="margin-bottom: 8px;"><strong>Verification ID:</strong> ${verificationCode}</div>
                            <div><strong>Digital Receipt:</strong> <span style="color: #27ae60;">Authenticated</span></div>
                        </div>
                    </div>
                    
                    <div class="digital-stamp">
                        🏛️ DIGITALLY PROCESSED & VERIFIED 🏛️<br>
                        <small>Accounts Department - BITS Warangal</small>
                    </div>
                    
                    <div class="footer-disclaimer">
                        <strong>Important:</strong> This is a computer-generated receipt and does not require physical signatures.<br>
                        For verification, contact Accounts Department at accounts@bitswgl.ac.in or call 98660-50044.<br>
                        Keep this receipt for your records and future reference.
                    </div>
                </div>
            </div>
        </div>
    </body>
    </html>`;
  }

  // Convert number to words (Indian format)
  numberToWords(num) {
    const ones = [
      "",
      "One",
      "Two",
      "Three",
      "Four",
      "Five",
      "Six",
      "Seven",
      "Eight",
      "Nine",
    ];
    const teens = [
      "Ten",
      "Eleven",
      "Twelve",
      "Thirteen",
      "Fourteen",
      "Fifteen",
      "Sixteen",
      "Seventeen",
      "Eighteen",
      "Nineteen",
    ];
    const tens = [
      "",
      "",
      "Twenty",
      "Thirty",
      "Forty",
      "Fifty",
      "Sixty",
      "Seventy",
      "Eighty",
      "Ninety",
    ];

    if (num === 0) return "Zero";

    let result = "";

    // Handle crores
    if (num >= 10000000) {
      result += this.convertHundreds(Math.floor(num / 10000000)) + " Crore ";
      num %= 10000000;
    }

    // Handle lakhs
    if (num >= 100000) {
      result += this.convertHundreds(Math.floor(num / 100000)) + " Lakh ";
      num %= 100000;
    }

    // Handle thousands
    if (num >= 1000) {
      result += this.convertHundreds(Math.floor(num / 1000)) + " Thousand ";
      num %= 1000;
    }

    // Handle hundreds
    if (num >= 100) {
      result += ones[Math.floor(num / 100)] + " Hundred ";
      num %= 100;
    }

    // Handle tens and ones
    if (num >= 20) {
      result += tens[Math.floor(num / 10)] + " ";
      num %= 10;
    } else if (num >= 10) {
      result += teens[num - 10] + " ";
      num = 0;
    }

    if (num > 0) {
      result += ones[num] + " ";
    }

    return result.trim();
  }

  convertHundreds(num) {
    const ones = [
      "",
      "One",
      "Two",
      "Three",
      "Four",
      "Five",
      "Six",
      "Seven",
      "Eight",
      "Nine",
    ];
    const teens = [
      "Ten",
      "Eleven",
      "Twelve",
      "Thirteen",
      "Fourteen",
      "Fifteen",
      "Sixteen",
      "Seventeen",
      "Eighteen",
      "Nineteen",
    ];
    const tens = [
      "",
      "",
      "Twenty",
      "Thirty",
      "Forty",
      "Fifty",
      "Sixty",
      "Seventy",
      "Eighty",
      "Ninety",
    ];

    let result = "";

    if (num >= 100) {
      result += ones[Math.floor(num / 100)] + " Hundred ";
      num %= 100;
    }

    if (num >= 20) {
      result += tens[Math.floor(num / 10)] + " ";
      num %= 10;
    } else if (num >= 10) {
      result += teens[num - 10] + " ";
      num = 0;
    }

    if (num > 0) {
      result += ones[num] + " ";
    }

    return result.trim();
  }

  // Send payment receipt email
  async sendPaymentReceipt(studentEmail, transactionData) {
    try {
      logger.info("Attempting to send receipt email", {
        recipient: studentEmail,
        receiptNumber: transactionData.receiptNumber,
        paymentId: transactionData.paymentId,
      });

      const htmlContent = this.generateReceiptHTML(transactionData);

      // Generate PDF attachment
      const pdfBuffer = await this.generateReceiptPDF(transactionData);

      const mailOptions = {
        from: `"BITS PAY" <${process.env.EMAIL_USER}>`,
        to: studentEmail,
        subject: `Payment Receipt - ${transactionData.receiptNumber}`,
        html: htmlContent,
      };

      // Add PDF attachment if generation was successful
      if (pdfBuffer) {
        mailOptions.attachments = [
          {
            filename: `BITS-PAY-Receipt-${transactionData.receiptNumber}.pdf`,
            content: pdfBuffer,
            contentType: "application/pdf",
          },
        ];
        logger.info("PDF attachment added to email", {
          filename: `BITS-PAY-Receipt-${transactionData.receiptNumber}.pdf`,
          size: pdfBuffer.length,
        });
      } else {
        logger.warn("PDF generation failed, sending email without attachment", {
          receiptNumber: transactionData.receiptNumber,
        });
      }

      logger.info("Email options prepared, sending email...", {
        from: mailOptions.from,
        to: mailOptions.to,
        subject: mailOptions.subject,
      });

      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Receipt email sent successfully", {
        messageId: result.messageId,
        recipient: studentEmail,
        receiptNumber: transactionData.receiptNumber,
      });

      return { success: true, messageId: result.messageId };
    } catch (error) {
      logger.error("Failed to send receipt email", {
        error: error.message,
        stack: error.stack,
        recipient: studentEmail,
        receiptNumber: transactionData.receiptNumber,
      });
      return { success: false, error: error.message };
    }
  }

  // Generate PDF receipt using Puppeteer
  async generateReceiptPDF(transactionData) {
    try {
      const puppeteer = require("puppeteer");

      logger.info("Generating PDF receipt", {
        receiptNumber: transactionData.receiptNumber,
        paymentId: transactionData.paymentId,
      });

      // Generate HTML content
      const htmlContent = this.generateReceiptHTML(transactionData);

      // Launch puppeteer with more options for Windows
      const browser = await puppeteer.launch({
        headless: "new",
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-accelerated-2d-canvas",
          "--no-first-run",
          "--no-zygote",
          "--disable-gpu",
        ],
      });

      const page = await browser.newPage();

      // Set content and generate PDF
      await page.setContent(htmlContent, { waitUntil: "networkidle0" });

      const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: {
          top: "10mm",
          right: "10mm",
          bottom: "10mm",
          left: "10mm",
        },
      });

      await browser.close();

      logger.info("PDF receipt generated successfully", {
        receiptNumber: transactionData.receiptNumber,
        pdfSize: pdfBuffer.length,
      });

      return pdfBuffer;
    } catch (error) {
      logger.error("Failed to generate PDF receipt", {
        error: error.message,
        stack: error.stack,
        receiptNumber: transactionData.receiptNumber,
      });
      console.error("PDF Generation Error Details:", error);
      return null;
    }
  }

  // Send payment reminder email
  async sendPaymentReminder(studentEmail, studentData, outstandingFees) {
    try {
      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #0A2647;">Payment Reminder - BITS PAY</h2>
          <p>Dear ${studentData.name},</p>
          <p>This is a friendly reminder that you have outstanding fees:</p>
          <ul>
            ${outstandingFees
              .map(
                (fee) => `
              <li>${fee.name}: ₹${fee.due}</li>
            `
              )
              .join("")}
          </ul>
          <p><strong>Total Outstanding: ₹${outstandingFees.reduce(
            (sum, fee) => sum + fee.due,
            0
          )}</strong></p>
          <p>Please make your payment at your earliest convenience.</p>
          <p>Best regards,<br>BITS PAY Team</p>
        </div>
      `;

      const mailOptions = {
        from: `"BITS PAY" <${process.env.EMAIL_USER}>`,
        to: studentEmail,
        subject: "Payment Reminder - Outstanding Fees",
        html: htmlContent,
      };

      const result = await this.transporter.sendMail(mailOptions);
      logger.info("Reminder email sent successfully", {
        messageId: result.messageId,
        recipient: studentEmail,
      });

      return { success: true, messageId: result.messageId };
    } catch (error) {
      logger.error("Failed to send reminder email", error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new EmailService();
