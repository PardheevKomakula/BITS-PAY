const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const { students, users, otpStorage } = require("../data/mockData");
const NodemailerService = require("../services/nodemailerService");
const FirebaseService = require("../services/firebaseService");
const { admin } = require("../config/firebase");

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "bits_pay_secret_key_2024";

// Helper function to generate OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Helper function to hash OTP
function hashOTP(otp) {
  try {
    return bcrypt.hashSync(otp, 10);
  } catch (error) {
    console.error("Error hashing OTP:", error);
    throw error;
  }
}

// Helper function to verify OTP
function verifyOTP(otp, hash) {
  try {
    return bcrypt.compareSync(otp, hash);
  } catch (error) {
    console.error("Error verifying OTP:", error);
    throw error;
  }
}

// Health check endpoint for auth service
router.get("/health", (req, res) => {
  res.json({
    message: "Auth service is working",
    students: students.length,
    users: users.length,
    activeOTPs: otpStorage.size,
  });
});

// Test Nodemailer configuration
router.get("/test-nodemailer", async (req, res) => {
  console.log("🧪 [Auth] Testing Nodemailer configuration...");
  try {
    const testResult = await NodemailerService.testConfiguration();

    if (testResult.success) {
      res.json(testResult);
    } else {
      res.status(400).json(testResult);
    }
  } catch (error) {
    console.error("❌ [Auth] Nodemailer test failed:", error);
    res.status(500).json({
      success: false,
      message: "Nodemailer configuration test failed",
      error: error.message,
    });
  }
});

// Test OTP sending (bypasses user existence check)
router.post("/test-send-otp", async (req, res) => {
  try {
    console.log("🧪 [Auth] Test OTP request received:", req.body);
    const { fullName, hallTicket, email } = req.body;

    // Validation
    if (!fullName || !hallTicket || !email) {
      console.log("Validation failed: missing fields");
      return res.status(400).json({
        success: false,
        message: "Full name, hall ticket, and email are required",
      });
    }

    console.log("Generating OTP...");
    // Generate OTP
    const otp = generateOTP();
    console.log("OTP generated:", otp);
    const hashedOTP = hashOTP(otp);
    console.log("OTP hashed successfully");
    const requestId = uuidv4();
    console.log("Request ID generated:", requestId);

    // Store OTP
    otpStorage.set(requestId, {
      hallTicket: hallTicket.toUpperCase(),
      email: email.toLowerCase(),
      otpHash: hashedOTP,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      attempts: 0,
      verified: false,
    });

    // Send OTP via Nodemailer
    console.log("📧 [Auth] Attempting to send OTP email...");
    try {
      const emailResult = await NodemailerService.sendOTPEmail(
        email,
        otp,
        fullName,
        hallTicket
      );
      console.log(`✅ [Auth] OTP sent successfully to ${email}`);
      console.log(`✅ [Auth] Nodemailer result:`, emailResult);
    } catch (emailError) {
      console.error("❌ [Auth] Failed to send OTP email:");
      console.error("❌ [Auth] Error details:", emailError.message);
      console.error("❌ [Auth] Error stack:", emailError.stack);
      console.log("⚠️ [Auth] Continuing with test despite email failure...");
    }

    res.json({
      success: true,
      message: "Test OTP sent successfully",
      requestId,
      otp: otp, // Include OTP in response for testing
      resendAfterSeconds: 60,
    });
  } catch (error) {
    console.error("❌ [Auth] Test OTP send failed:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: "Something went wrong",
    });
  }
});

// Send OTP for registration
router.post("/register/send-otp", async (req, res) => {
  try {
    console.log("OTP request received:", req.body);
    const { fullName, hallTicket, email } = req.body;

    // Validation
    if (!fullName || !hallTicket || !email) {
      console.log("Validation failed: missing fields");
      return res.status(400).json({
        success: false,
        message: "Full name, hall ticket, and email are required",
      });
    }

    console.log(
      "Looking for student with hall ticket:",
      hallTicket.toUpperCase()
    );
    // Check if hall ticket exists in Firebase student master
    console.log(
      "🔍 [Auth] Checking student in Firebase:",
      hallTicket.toUpperCase()
    );
    const student = await FirebaseService.getStudentByHallTicket(hallTicket);
    if (!student) {
      console.log(
        "❌ [Auth] Student not found for hall ticket:",
        hallTicket.toUpperCase()
      );
      return res.status(404).json({
        success: false,
        message: "Hall ticket not found in college records",
      });
    }
    console.log("✅ [Auth] Student found:", student.name);

    // Check if user already exists in Firebase
    console.log(
      "🔍 [Auth] Checking existing user in Firebase:",
      hallTicket.toUpperCase()
    );
    const existingUser = await FirebaseService.getUserByHallTicket(hallTicket);
    if (existingUser) {
      console.log("❌ [Auth] User already exists");
      return res.status(409).json({
        success: false,
        message: "Account exists—go to Login",
      });
    }
    console.log(
      "✅ [Auth] No existing user found, proceeding with registration"
    );

    // Store student data for later use (including original email)
    const studentData = {
      ...student,
      originalEmail: student.email, // Keep original email from student DB
    };

    console.log("Generating OTP...");
    // Generate OTP
    const otp = generateOTP();
    console.log("OTP generated:", otp);
    const hashedOTP = hashOTP(otp);
    console.log("OTP hashed successfully");
    const requestId = uuidv4();
    console.log("Request ID generated:", requestId);

    // Store OTP with student data
    otpStorage.set(requestId, {
      hallTicket: hallTicket.toUpperCase(),
      email: email.toLowerCase(),
      fullName,
      otpHash: hashedOTP,
      studentData: studentData, // Store student data for later use
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      attempts: 0,
      verified: false,
    });

    // Send OTP via Nodemailer
    console.log("📧 [Auth] Attempting to send OTP email...");
    try {
      const emailResult = await NodemailerService.sendOTPEmail(
        email,
        otp,
        fullName,
        hallTicket
      );
      console.log(`✅ [Auth] OTP sent successfully to ${email}`);
      console.log(`✅ [Auth] Nodemailer result:`, emailResult);
    } catch (emailError) {
      console.error("❌ [Auth] Failed to send OTP email:");
      console.error("❌ [Auth] Error details:", emailError.message);
      console.error("❌ [Auth] Error stack:", emailError.stack);

      // Still return success as OTP is generated and stored
      // In production, you might want to handle this differently
      console.log(
        "⚠️ [Auth] Continuing with registration despite email failure..."
      );
    }

    res.json({
      success: true,
      message:
        "OTP sent successfully. Please check your Spam folder if you don't receive the email.",
      requestId,
      resendAfterSeconds: 60,
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    console.error("Error stack:", error.stack);
    res.status(500).json({
      success: false,
      message: "Failed to send OTP",
      error: error.message,
    });
  }
});

// Verify OTP
router.post("/register/verify-otp", async (req, res) => {
  try {
    const { hallTicket, email, otp, requestId } = req.body;

    if (!hallTicket || !email || !otp || !requestId) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Get OTP data
    const otpData = otpStorage.get(requestId);
    if (!otpData) {
      return res.status(404).json({
        success: false,
        message: "Invalid or expired OTP request",
      });
    }

    // Check if OTP is expired
    if (new Date() > otpData.expiresAt) {
      otpStorage.delete(requestId);
      return res.status(400).json({
        success: false,
        message: "OTP has expired",
      });
    }

    // Check attempts
    if (otpData.attempts >= 5) {
      otpStorage.delete(requestId);
      return res.status(400).json({
        success: false,
        message: "Too many attempts—please request a new OTP",
      });
    }

    // Verify OTP
    if (!verifyOTP(otp, otpData.otpHash)) {
      otpData.attempts++;
      const attemptsRemaining = 5 - otpData.attempts;
      return res.status(400).json({
        success: false,
        message: `Invalid OTP. ${
          attemptsRemaining > 0
            ? `${attemptsRemaining} attempts remaining.`
            : "No attempts remaining."
        } Please check your Spam folder if you didn't receive the email.`,
        attemptsRemaining: attemptsRemaining,
      });
    }

    // Mark as verified
    otpData.verified = true;

    res.json({
      success: true,
      message: "OTP verified successfully",
      verified: true,
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify OTP",
    });
  }
});

// Complete registration
router.post("/register/complete", async (req, res) => {
  try {
    const { fullName, hallTicket, email, password, termsAccepted, requestId } =
      req.body;

    if (
      !fullName ||
      !hallTicket ||
      !email ||
      !password ||
      !termsAccepted ||
      !requestId
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Get OTP data
    const otpData = otpStorage.get(requestId);
    if (!otpData || !otpData.verified) {
      return res.status(400).json({
        success: false,
        message: "OTP not verified",
      });
    }

    // Check if user already exists in Firebase
    console.log(
      "🔍 [Auth] Checking existing user in Firebase for completion:",
      hallTicket.toUpperCase()
    );
    const existingUser = await FirebaseService.getUserByHallTicket(hallTicket);
    if (existingUser) {
      console.log("❌ [Auth] User already exists in Firebase");
      return res.status(409).json({
        success: false,
        message: "User already exists",
      });
    }

    // Hash password
    const hashedPassword = bcrypt.hashSync(password, 10);

    // Get student data from OTP storage
    const studentData = otpData.studentData;

    // Update student record with registration details (name and email)
    console.log(
      "📝 [Auth] Updating student record with registration details..."
    );

    // Find the student document by hallTicket field and get its document ID
    const studentQuery = await FirebaseService.db
      .collection("students")
      .where("hallTicket", "==", hallTicket.toUpperCase())
      .limit(1)
      .get();

    if (!studentQuery.empty) {
      const studentDoc = studentQuery.docs[0];
      const currentStudentData = studentDoc.data();
      console.log("📝 [Auth] Found student document with ID:", studentDoc.id);
      console.log(
        "📝 [Auth] Current student name:",
        currentStudentData.fullName || currentStudentData.name
      );
      console.log("📝 [Auth] Current student email:", currentStudentData.email);
      console.log("📝 [Auth] New registration name:", fullName);
      console.log("📝 [Auth] New registration email:", email.toLowerCase());

      // Update student record in Firebase with new name and email
      const updateData = {
        fullName: fullName,
        name: fullName, // Update both fullName and name fields for compatibility
        email: email.toLowerCase(),
        updatedAt: admin.firestore.Timestamp.fromDate(new Date()),
      };

      await studentDoc.ref.update(updateData);
      console.log(
        "✅ [Auth] Student record updated in Firebase with new name and email"
      );
    } else {
      console.log(
        "❌ [Auth] Student document not found for hallTicket:",
        hallTicket.toUpperCase()
      );
    }

    // Create user data
    const userData = {
      hallTicket: hallTicket.toUpperCase(),
      email: email.toLowerCase(),
      password: hashedPassword,
      fullName,
      emailVerified: true,
    };

    // Add user to Firebase
    console.log("📝 [Auth] Adding user to Firebase:", hallTicket.toUpperCase());
    const userId = await FirebaseService.addUser(userData);
    console.log("✅ [Auth] User added to Firebase with ID:", userId);

    // Clean up OTP
    otpStorage.delete(requestId);

    // Send welcome email
    try {
      await NodemailerService.sendWelcomeEmail(email, fullName, hallTicket);
      console.log(`✅ Welcome email sent to ${email}`);
    } catch (emailError) {
      console.error("❌ Failed to send welcome email:", emailError.message);
      // Continue with registration even if welcome email fails
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: userId,
        hallTicket: userData.hallTicket,
        email: userData.email,
      },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    // Get student profile from Firebase
    const studentProfile = await FirebaseService.getStudentByHallTicket(
      hallTicket
    );

    res.json({
      success: true,
      message: "Registration completed successfully",
      token,
      user: {
        id: userId,
        hallTicket: userData.hallTicket,
        email: userData.email,
        fullName: userData.fullName,
      },
      studentProfile: studentProfile,
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { hallTicket, password } = req.body;

    if (!hallTicket || !password) {
      return res.status(400).json({
        success: false,
        message: "Hall ticket and password are required",
      });
    }

    // Find user in Firebase
    console.log(
      "🔍 [Auth] Looking for user in Firebase:",
      hallTicket.toUpperCase()
    );
    const user = await FirebaseService.getUserByHallTicket(hallTicket);
    if (!user) {
      console.log("❌ [Auth] User not found in Firebase");
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }
    console.log("✅ [Auth] User found in Firebase:", user.fullName);

    // Verify password
    if (!bcrypt.compareSync(password, user.password)) {
      console.log("❌ [Auth] Invalid password");
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }
    console.log("✅ [Auth] Password verified");

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user.id,
        hallTicket: user.hallTicket,
        email: user.email,
      },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    // Get student profile from Firebase
    console.log(
      "🔍 [Auth] Getting student profile from Firebase:",
      user.hallTicket
    );
    const student = await FirebaseService.getStudentByHallTicket(
      user.hallTicket
    );
    console.log(
      "✅ [Auth] Student profile retrieved:",
      student ? student.name : "Not found"
    );

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        hallTicket: user.hallTicket,
        email: user.email,
        fullName: user.fullName,
      },
      studentProfile: student,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
});

// Verify token middleware
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access token required",
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

// Get current user profile
router.get("/profile", verifyToken, async (req, res) => {
  try {
    console.log(
      "🔍 [Auth] Getting user profile from Firebase:",
      req.user.userId
    );

    // Get user from Firebase
    const user = await FirebaseService.getUserByHallTicket(req.user.hallTicket);
    if (!user) {
      console.log("❌ [Auth] User not found in Firebase");
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    console.log("✅ [Auth] User found in Firebase:", user.fullName);

    // Get student profile from Firebase
    console.log(
      "🔍 [Auth] Getting student profile from Firebase:",
      user.hallTicket
    );
    const student = await FirebaseService.getStudentByHallTicket(
      user.hallTicket
    );
    console.log(
      "✅ [Auth] Student profile retrieved:",
      student ? student.name : "Not found"
    );

    res.json({
      success: true,
      user: {
        id: user.id,
        hallTicket: user.hallTicket,
        email: user.email,
        fullName: user.fullName,
      },
      studentProfile: student,
    });
  } catch (error) {
    console.error("❌ [Auth] Get profile error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get profile",
    });
  }
});

// Forgot Password - Send Reset OTP
router.post("/forgot-password/send-otp", async (req, res) => {
  try {
    const { hallTicket, email } = req.body;

    console.log(
      `🔍 [Auth] Forgot password request for hall ticket: ${hallTicket}`
    );

    if (!hallTicket || !email) {
      return res.status(400).json({
        success: false,
        message: "Hall ticket and email are required",
      });
    }

    // Find student by hall ticket
    const studentQuery = await FirebaseService.db
      .collection("students")
      .where("hallTicket", "==", hallTicket.toUpperCase())
      .limit(1)
      .get();

    if (studentQuery.empty) {
      return res.status(404).json({
        success: false,
        message: "Student not found with this hall ticket",
      });
    }

    const studentDoc = studentQuery.docs[0];
    const studentData = studentDoc.data();

    // Verify email matches
    if (studentData.email.toLowerCase() !== email.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "Email does not match the hall ticket",
      });
    }

    // Generate OTP
    const otp = generateOTP();
    const hashedOTP = hashOTP(otp);

    // Store OTP with expiration (10 minutes)
    const requestId = uuidv4();
    otpStorage.set(requestId, {
      otp: hashedOTP,
      hallTicket: hallTicket.toUpperCase(),
      email: email.toLowerCase(),
      type: "password_reset",
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      attempts: 0,
    });

    // Send OTP via email
    try {
      await NodemailerService.sendPasswordResetOTP(
        email,
        otp,
        studentData.name
      );
      console.log(`✅ [Auth] Password reset OTP sent to ${email}`);
    } catch (emailError) {
      console.error("❌ [Auth] Failed to send password reset OTP:", emailError);
      return res.status(500).json({
        success: false,
        message: "Failed to send OTP. Please try again later.",
      });
    }

    res.json({
      success: true,
      message: "Password reset OTP sent to your email",
      requestId: requestId,
    });
  } catch (error) {
    console.error("❌ [Auth] Forgot password send OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process password reset request",
    });
  }
});

// Forgot Password - Verify OTP and Reset Password
router.post("/forgot-password/reset", async (req, res) => {
  try {
    const { hallTicket, email, otp, requestId, newPassword } = req.body;

    console.log(
      `🔍 [Auth] Password reset request for hall ticket: ${hallTicket}`
    );

    if (!hallTicket || !email || !otp || !requestId || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Validate password strength
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long",
      });
    }

    // Get stored OTP data
    const otpData = otpStorage.get(requestId);
    if (!otpData) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP. Please request a new one.",
      });
    }

    // Check if OTP is expired
    if (new Date() > otpData.expiresAt) {
      otpStorage.delete(requestId);
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }

    // Verify OTP
    if (!verifyOTP(otp, otpData.otp)) {
      otpData.attempts += 1;
      if (otpData.attempts >= 3) {
        otpStorage.delete(requestId);
        return res.status(400).json({
          success: false,
          message: "Too many failed attempts. Please request a new OTP.",
        });
      }
      return res.status(400).json({
        success: false,
        message: `Invalid OTP. ${
          3 - otpData.attempts
        } attempts remaining. Please check your Spam folder if you didn't receive the email.`,
      });
    }

    // Verify hall ticket and email match
    if (
      otpData.hallTicket !== hallTicket.toUpperCase() ||
      otpData.email !== email.toLowerCase()
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid hall ticket or email",
      });
    }

    // Hash new password
    const hashedPassword = bcrypt.hashSync(newPassword, 10);

    // Update user password in Firebase
    const userQuery = await FirebaseService.db
      .collection("users")
      .where("hallTicket", "==", hallTicket.toUpperCase())
      .limit(1)
      .get();

    if (userQuery.empty) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    const userDoc = userQuery.docs[0];
    await userDoc.ref.update({
      password: hashedPassword,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Clear OTP from storage
    otpStorage.delete(requestId);

    console.log(
      `✅ [Auth] Password reset successful for hall ticket: ${hallTicket}`
    );

    res.json({
      success: true,
      message:
        "Password reset successfully. You can now login with your new password.",
    });
  } catch (error) {
    console.error("❌ [Auth] Password reset error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to reset password",
    });
  }
});

module.exports = router;
