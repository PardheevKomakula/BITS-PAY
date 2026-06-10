const nodemailer = require("nodemailer");
const config = require("../config");

class NodemailerService {
  static transporter = null;

  static initialize() {
    if (!this.transporter) {
      console.log("📧 [Nodemailer] Initializing Nodemailer service...");

      const emailUser = process.env.EMAIL_USER;
      const emailPass = process.env.EMAIL_PASS;

      if (!emailUser || !emailPass) {
        console.error("❌ [Nodemailer] EMAIL_USER and EMAIL_PASS are required");
        throw new Error("EMAIL_USER and EMAIL_PASS are required");
      }

      this.transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: emailUser,
          pass: emailPass,
        },
      });

      console.log(
        "✅ [Nodemailer] Nodemailer service initialized successfully"
      );
    }
  }

  static async sendOTPEmail(to, otp, fullName, hallTicket) {
    console.log("📧 [Nodemailer] Starting OTP email send process...");
    console.log("📧 [Nodemailer] Recipient:", to);
    console.log("📧 [Nodemailer] OTP:", otp);
    console.log("📧 [Nodemailer] Full Name:", fullName);
    console.log("📧 [Nodemailer] Hall Ticket:", hallTicket);

    try {
      this.initialize();

      const fromEmail = process.env.EMAIL_USER;
      const subject = `BITS PAY - Your OTP for Registration (${otp})`;

      console.log("📧 [Nodemailer] From Email:", fromEmail);
      console.log("📧 [Nodemailer] Subject:", subject);

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>BITS PAY - OTP Verification</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f4f4f4;
            }
            .container {
              background: linear-gradient(135deg, #0A2647 0%, #2C74B3 100%);
              border-radius: 15px;
              padding: 30px;
              box-shadow: 0 10px 30px rgba(0,0,0,0.1);
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
            }
            .logo {
              width: 80px;
              height: 80px;
              background: white;
              border-radius: 50%;
              display: inline-block;
              margin-bottom: 15px;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 24px;
              font-weight: bold;
              color: #0A2647;
            }
            .title {
              color: white;
              font-size: 28px;
              font-weight: bold;
              margin: 0;
            }
            .subtitle {
              color: #E0E0E0;
              font-size: 16px;
              margin: 5px 0 0 0;
            }
            .content {
              background: white;
              border-radius: 10px;
              padding: 30px;
              margin: 20px 0;
            }
            .otp-box {
              background: linear-gradient(135deg, #0A2647, #2C74B3);
              color: white;
              padding: 20px;
              border-radius: 10px;
              text-align: center;
              margin: 20px 0;
            }
            .otp-code {
              font-size: 36px;
              font-weight: bold;
              letter-spacing: 8px;
              margin: 10px 0;
            }
            .info-box {
              background: #f8f9fa;
              border-left: 4px solid #2C74B3;
              padding: 15px;
              margin: 20px 0;
            }
            .footer {
              text-align: center;
              color: #E0E0E0;
              font-size: 14px;
              margin-top: 30px;
            }
            .button {
              display: inline-block;
              background: linear-gradient(135deg, #0A2647, #2C74B3);
              color: white;
              padding: 12px 30px;
              text-decoration: none;
              border-radius: 25px;
              font-weight: bold;
              margin: 20px 0;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">₹</div>
              <h1 class="title">BITS PAY</h1>
              <p class="subtitle">Online Fee Management System</p>
            </div>
            
            <div class="content">
              <h2 style="color: #0A2647; margin-top: 0;">Welcome to BITS PAY, ${fullName}!</h2>
              
              <p>Thank you for registering with BITS PAY. To complete your registration, please use the OTP below:</p>
              
              <div class="otp-box">
                <p style="margin: 0 0 10px 0; font-size: 16px;">Your Verification Code</p>
                <div class="otp-code">${otp}</div>
                <p style="margin: 10px 0 0 0; font-size: 14px;">Valid for 10 minutes</p>
              </div>
              
              <div class="info-box">
                <strong>Registration Details:</strong><br>
                <strong>Name:</strong> ${fullName}<br>
                <strong>Hall Ticket:</strong> ${hallTicket}<br>
                <strong>Email:</strong> ${to}
              </div>
              
              <p><strong>Important:</strong></p>
              <ul>
                <li>This OTP is valid for 10 minutes only</li>
                <li>Do not share this code with anyone</li>
                <li>If you didn't request this, please ignore this email</li>
              </ul>
              
              <p>Once verified, you'll be able to:</p>
              <ul>
                <li>✅ View your fee details</li>
                <li>✅ Make secure payments</li>
                <li>✅ Download receipts</li>
                <li>✅ Track payment history</li>
              </ul>
            </div>
            
            <div class="footer">
              <p>This is an automated message from BITS PAY system.</p>
              <p>© 2024 BITS PAY - Secure Fee Management</p>
            </div>
          </div>
        </body>
        </html>
      `;

      const mailOptions = {
        from: {
          name: "BITS PAY",
          address: fromEmail,
        },
        to: to,
        subject: subject,
        html: htmlContent,
        replyTo: fromEmail,
      };

      console.log("📧 [Nodemailer] Sending email via Gmail...");
      const result = await this.transporter.sendMail(mailOptions);

      console.log("✅ [Nodemailer] Email sent successfully!");
      console.log("✅ [Nodemailer] Message ID:", result.messageId);
      console.log("✅ [Nodemailer] Response:", result.response);

      return {
        success: true,
        messageId: result.messageId,
        response: result.response,
      };
    } catch (error) {
      console.error("❌ [Nodemailer] Error sending OTP email:");
      console.error("❌ [Nodemailer] Error name:", error.name);
      console.error("❌ [Nodemailer] Error message:", error.message);
      console.error("❌ [Nodemailer] Error code:", error.code);
      console.error("❌ [Nodemailer] Error stack:", error.stack);

      // Handle specific Gmail errors
      if (error.code === "EAUTH") {
        throw new Error(
          "Gmail authentication failed. Check your email and app password."
        );
      } else if (error.code === "EMESSAGE") {
        throw new Error("Invalid email message format.");
      } else if (error.code === "ECONNECTION") {
        throw new Error("Connection to Gmail failed.");
      }

      throw new Error(`Failed to send OTP email: ${error.message}`);
    }
  }

  static async sendWelcomeEmail(to, fullName, hallTicket) {
    console.log("📧 [Nodemailer] Starting welcome email send process...");
    console.log("📧 [Nodemailer] Recipient:", to);
    console.log("📧 [Nodemailer] Full Name:", fullName);
    console.log("📧 [Nodemailer] Hall Ticket:", hallTicket);

    try {
      this.initialize();

      const fromEmail = process.env.EMAIL_USER;
      const subject = `Welcome to BITS PAY, ${fullName}!`;

      console.log("📧 [Nodemailer] From Email:", fromEmail);
      console.log("📧 [Nodemailer] Subject:", subject);

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Welcome to BITS PAY</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f4f4f4;
            }
            .container {
              background: linear-gradient(135deg, #0A2647 0%, #2C74B3 100%);
              border-radius: 15px;
              padding: 30px;
              box-shadow: 0 10px 30px rgba(0,0,0,0.1);
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
            }
            .logo {
              width: 80px;
              height: 80px;
              background: white;
              border-radius: 50%;
              display: inline-block;
              margin-bottom: 15px;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 24px;
              font-weight: bold;
              color: #0A2647;
            }
            .title {
              color: white;
              font-size: 28px;
              font-weight: bold;
              margin: 0;
            }
            .subtitle {
              color: #E0E0E0;
              font-size: 16px;
              margin: 5px 0 0 0;
            }
            .content {
              background: white;
              border-radius: 10px;
              padding: 30px;
              margin: 20px 0;
            }
            .welcome-box {
              background: linear-gradient(135deg, #0A2647, #2C74B3);
              color: white;
              padding: 20px;
              border-radius: 10px;
              text-align: center;
              margin: 20px 0;
            }
            .features {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 15px;
              margin: 20px 0;
            }
            .feature {
              background: #f8f9fa;
              padding: 15px;
              border-radius: 8px;
              text-align: center;
            }
            .footer {
              text-align: center;
              color: #E0E0E0;
              font-size: 14px;
              margin-top: 30px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">₹</div>
              <h1 class="title">BITS PAY</h1>
              <p class="subtitle">Online Fee Management System</p>
            </div>
            
            <div class="content">
              <div class="welcome-box">
                <h2 style="margin: 0; font-size: 24px;">🎉 Welcome to BITS PAY!</h2>
                <p style="margin: 10px 0 0 0; font-size: 16px;">Your account has been successfully created</p>
              </div>
              
              <h3 style="color: #0A2647;">Hello ${fullName}!</h3>
              
              <p>Congratulations! Your BITS PAY account has been successfully created and verified. You can now access all the features of our secure fee management system.</p>
              
              <div class="info-box" style="background: #f8f9fa; border-left: 4px solid #2C74B3; padding: 15px; margin: 20px 0;">
                <strong>Your Account Details:</strong><br>
                <strong>Name:</strong> ${fullName}<br>
                <strong>Hall Ticket:</strong> ${hallTicket}<br>
                <strong>Email:</strong> ${to}
              </div>
              
              <h4 style="color: #0A2647;">What you can do now:</h4>
              
              <div class="features">
                <div class="feature">
                  <h5 style="margin: 0 0 10px 0; color: #0A2647;">💰 View Fees</h5>
                  <p style="margin: 0; font-size: 14px;">Check your current fee balance and pending payments</p>
                </div>
                <div class="feature">
                  <h5 style="margin: 0 0 10px 0; color: #0A2647;">💳 Make Payments</h5>
                  <p style="margin: 0; font-size: 14px;">Pay fees securely using UPI, cards, or net banking</p>
                </div>
                <div class="feature">
                  <h5 style="margin: 0 0 10px 0; color: #0A2647;">📄 Download Receipts</h5>
                  <p style="margin: 0; font-size: 14px;">Get instant receipts for all your transactions</p>
                </div>
                <div class="feature">
                  <h5 style="margin: 0 0 10px 0; color: #0A2647;">📊 Track History</h5>
                  <p style="margin: 0; font-size: 14px;">View complete payment history and status</p>
                </div>
              </div>
              
              <p><strong>Next Steps:</strong></p>
              <ol>
                <li>Log in to your BITS PAY account</li>
                <li>Check your current fee balance</li>
                <li>Make your first payment</li>
                <li>Download your receipt</li>
              </ol>
              
              <p>If you have any questions or need assistance, please don't hesitate to contact our support team.</p>
            </div>
            
            <div class="footer">
              <p>Thank you for choosing BITS PAY!</p>
              <p>© 2024 BITS PAY - Secure Fee Management</p>
            </div>
          </div>
        </body>
        </html>
      `;

      const mailOptions = {
        from: {
          name: "BITS PAY",
          address: fromEmail,
        },
        to: to,
        subject: subject,
        html: htmlContent,
        replyTo: fromEmail,
      };

      console.log("📧 [Nodemailer] Sending welcome email via Gmail...");
      const result = await this.transporter.sendMail(mailOptions);

      console.log("✅ [Nodemailer] Welcome email sent successfully!");
      console.log("✅ [Nodemailer] Message ID:", result.messageId);
      console.log("✅ [Nodemailer] Response:", result.response);

      return {
        success: true,
        messageId: result.messageId,
        response: result.response,
      };
    } catch (error) {
      console.error("❌ [Nodemailer] Error sending welcome email:");
      console.error("❌ [Nodemailer] Error name:", error.name);
      console.error("❌ [Nodemailer] Error message:", error.message);
      console.error("❌ [Nodemailer] Error code:", error.code);
      console.error("❌ [Nodemailer] Error stack:", error.stack);

      throw new Error(`Failed to send welcome email: ${error.message}`);
    }
  }

  static async testConfiguration() {
    console.log("🧪 [Nodemailer] Testing Nodemailer configuration...");

    try {
      this.initialize();

      const emailUser = process.env.EMAIL_USER;
      const emailPass = process.env.EMAIL_PASS;

      console.log("🔧 [Nodemailer] Configuration check:");
      console.log("🔧 [Nodemailer] EMAIL_USER:", emailUser || "❌ NOT SET");
      console.log(
        "🔧 [Nodemailer] EMAIL_PASS:",
        emailPass ? "✅ SET" : "❌ NOT SET"
      );

      const configStatus = {
        emailUser: emailUser || "NOT SET",
        hasEmailPass: !!emailPass,
        allConfigured: !!(emailUser && emailPass),
      };

      if (!configStatus.allConfigured) {
        return {
          success: false,
          message: "Nodemailer configuration incomplete",
          config: configStatus,
        };
      }

      // Test with a simple email to the from address
      console.log("🧪 [Nodemailer] Testing email sending...");
      const testResult = await this.sendOTPEmail(
        emailUser, // Send to self for testing
        "123456",
        "Test User",
        "TEST001"
      );

      return {
        success: true,
        message: "Nodemailer configuration test successful",
        config: configStatus,
        testResult,
      };
    } catch (error) {
      console.error("❌ [Nodemailer] Nodemailer test failed:", error);
      return {
        success: false,
        message: "Nodemailer configuration test failed",
        error: error.message,
      };
    }
  }

  static async sendPasswordResetOTP(to, otp, fullName) {
    console.log(
      "📧 [Nodemailer] Starting password reset OTP email send process..."
    );
    console.log("📧 [Nodemailer] Recipient:", to);
    console.log("📧 [Nodemailer] OTP:", otp);
    console.log("📧 [Nodemailer] Full Name:", fullName);

    try {
      // Initialize transporter if not already done
      this.initialize();

      const fromEmail = process.env.EMAIL_USER;
      const subject = `BITS PAY - Password Reset OTP (${otp})`;

      console.log("📧 [Nodemailer] From Email:", fromEmail);
      console.log("📧 [Nodemailer] Subject:", subject);

      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Password Reset - BITS Pay</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f4f4f4;
            }
            .container {
              background: linear-gradient(135deg, #0A2647 0%, #2C74B3 100%);
              border-radius: 15px;
              padding: 30px;
              box-shadow: 0 10px 30px rgba(0,0,0,0.1);
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
            }
            .logo {
              width: 80px;
              height: 80px;
              background: white;
              border-radius: 50%;
              display: inline-block;
              margin-bottom: 15px;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 24px;
              font-weight: bold;
              color: #0A2647;
            }
            .title {
              color: white;
              font-size: 28px;
              font-weight: bold;
              margin: 0;
            }
            .subtitle {
              color: #E0E0E0;
              font-size: 16px;
              margin: 5px 0 0 0;
            }
            .content {
              background: white;
              border-radius: 10px;
              padding: 30px;
              margin: 20px 0;
            }
            .otp-box {
              background: linear-gradient(135deg, #0A2647, #2C74B3);
              color: white;
              padding: 20px;
              border-radius: 10px;
              text-align: center;
              margin: 20px 0;
            }
            .otp-code {
              font-size: 36px;
              font-weight: bold;
              letter-spacing: 8px;
              margin: 10px 0;
            }
            .info-box {
              background: #f8f9fa;
              border-left: 4px solid #2C74B3;
              padding: 15px;
              margin: 20px 0;
            }
            .footer {
              text-align: center;
              color: #E0E0E0;
              font-size: 14px;
              margin-top: 30px;
            }
            .warning {
              background: #fff3cd;
              border: 1px solid #ffeaa7;
              color: #856404;
              padding: 15px;
              border-radius: 8px;
              margin: 20px 0;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🔒</div>
              <h1 class="title">BITS PAY</h1>
              <p class="subtitle">Password Reset Verification</p>
            </div>
            
            <div class="content">
              <h2 style="color: #0A2647; margin-top: 0;">Hello ${fullName}!</h2>
              
              <p>You have requested to reset your password for your BITS Pay account. To complete the password reset process, please use the verification code below:</p>
              
              <div class="otp-box">
                <p style="margin: 0 0 10px 0; font-size: 16px;">Your Password Reset Code</p>
                <div class="otp-code">${otp}</div>
                <p style="margin: 10px 0 0 0; font-size: 14px;">Valid for 10 minutes</p>
              </div>
              
              <div class="info-box">
                <strong>Important Security Information:</strong>
                <ul style="margin: 10px 0; padding-left: 20px;">
                  <li>This code will expire in 10 minutes</li>
                  <li>Do not share this code with anyone</li>
                  <li>If you didn't request this reset, please ignore this email</li>
                  <li>Use this code in the BITS Pay app to set your new password</li>
                </ul>
              </div>
              
              <div class="warning">
                <strong>Security Notice:</strong> If you didn't request a password reset, please contact our support team immediately. Your account security is important to us.
              </div>
              
              <p style="margin-top: 30px; color: #666;">
                If you have any questions or need assistance, please contact our support team.
              </p>
            </div>
            
            <div class="footer">
              <p>This is an automated message from BITS PAY system.</p>
              <p>© 2024 BITS PAY - Secure Fee Management</p>
            </div>
          </div>
        </body>
        </html>
      `;

      const mailOptions = {
        from: {
          name: "BITS PAY",
          address: fromEmail,
        },
        to: to,
        subject: subject,
        html: emailHtml,
        replyTo: fromEmail,
      };

      console.log("📧 [Nodemailer] Sending password reset OTP email...");
      const result = await this.transporter.sendMail(mailOptions);

      console.log(
        "✅ [Nodemailer] Password reset OTP email sent successfully!"
      );
      console.log("✅ [Nodemailer] Message ID:", result.messageId);
      console.log("✅ [Nodemailer] Response:", result.response);

      return {
        success: true,
        messageId: result.messageId,
        response: result.response,
        message: "Password reset OTP email sent successfully",
      };
    } catch (error) {
      console.error(
        "❌ [Nodemailer] Failed to send password reset OTP email:",
        error
      );
      throw new Error(
        `Failed to send password reset OTP email: ${error.message}`
      );
    }
  }
}

module.exports = NodemailerService;
