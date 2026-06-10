const express = require("express");
const rateLimit = require("express-rate-limit");
const { v4: uuidv4 } = require("uuid");
const { students, feeHeads, paymentTransactions } = require("../data/mockData");
const { razorpay, razorpayConfig } = require("../config/razorpay");
const FirebaseService = require("../services/firebaseService");
const EmailService = require("../services/emailService");
const logger = require("../utils/logger");
const PaymentValidator = require("../utils/paymentValidation");
const {
  authenticateWebhook,
  captureRawBody,
} = require("../middleware/webhookAuth");
const jwt = require("jsonwebtoken");

const router = express.Router();

// Strict rate limiting for payment creation endpoints only
const paymentCreationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 payment creation requests per 15 minutes
  message: {
    success: false,
    message: "Too many payment requests, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Lenient rate limiting for payment history and other read operations
const paymentReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 read requests per 15 minutes
  message: {
    success: false,
    message: "Too many requests, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Error code mapping for user-friendly messages
const ERROR_MESSAGES = {
  // Network and connectivity errors
  'NETWORK_ERROR': {
    message: 'Network connection issue. Please check your internet connection and try again.',
    category: 'network',
    retryable: true,
    actionText: 'Check your internet connection and retry'
  },
  'TIMEOUT_ERROR': {
    message: 'Payment timed out. Please try again.',
    category: 'network',
    retryable: true,
    actionText: 'Try again with a stable internet connection'
  },
  'SERVER_ERROR': {
    message: 'Temporary server issue. Please try again in a few minutes.',
    category: 'server',
    retryable: true,
    actionText: 'Wait a few minutes and try again'
  },
  'GATEWAY_ERROR': {
    message: 'Payment gateway error. Please try a different payment method.',
    category: 'gateway',
    retryable: true,
    actionText: 'Try a different payment method or retry later'
  },

  // Card and payment method errors
  'BAD_REQUEST_ERROR': {
    message: 'Invalid payment details. Please check your information and try again.',
    category: 'validation',
    retryable: true,
    actionText: 'Verify your payment details and try again'
  },
  'CARD_DECLINED': {
    message: 'Your card was declined. Please try a different card or payment method.',
    category: 'card',
    retryable: true,
    actionText: 'Use a different card or payment method'
  },
  'INSUFFICIENT_FUNDS': {
    message: 'Insufficient funds in your account. Please try a different payment method.',
    category: 'funds',
    retryable: true,
    actionText: 'Add funds to your account or use a different payment method'
  },
  'CARD_EXPIRED': {
    message: 'Your card has expired. Please use a different card.',
    category: 'card',
    retryable: true,
    actionText: 'Use a valid, non-expired card'
  },
  'INVALID_CARD': {
    message: 'Invalid card details. Please check your card information.',
    category: 'card',
    retryable: true,
    actionText: 'Verify your card details and try again'
  },

  // Authentication and security errors
  'AUTHENTICATION_ERROR': {
    message: 'Payment authentication failed. Please try again.',
    category: 'auth',
    retryable: true,
    actionText: 'Complete the authentication process and try again'
  },
  'AUTHENTICATION_FAILED': {
    message: 'Card authentication failed. Please try again or use a different card.',
    category: 'auth',
    retryable: true,
    actionText: 'Try again or use a different payment method'
  },

  // Bank and issuer errors
  'ISSUER_DECLINED': {
    message: 'Your bank declined the transaction. Please contact your bank or try a different card.',
    category: 'bank',
    retryable: false,
    actionText: 'Contact your bank or use a different payment method'
  },
  'BANK_ERROR': {
    message: 'Bank processing error. Please try again or contact your bank.',
    category: 'bank',
    retryable: true,
    actionText: 'Try again or contact your bank'
  },

  // Generic and fallback errors
  'PAYMENT_FAILED': {
    message: 'Payment could not be processed. Please try again.',
    category: 'generic',
    retryable: true,
    actionText: 'Try again or use a different payment method'
  },
  'PAYMENT_CANCELLED': {
    message: 'Payment was cancelled by user.',
    category: 'cancellation',
    retryable: true,
    actionText: 'Try again when ready'
  },
  'ORDER_NOT_FOUND': {
    message: 'Order not found. Please try creating a new payment.',
    category: 'system',
    retryable: false,
    actionText: 'Create a new payment order'
  },
  'UNKNOWN_ERROR': {
    message: 'An unexpected error occurred. Please try again.',
    category: 'generic',
    retryable: true,
    actionText: 'Try again or contact support if the issue persists'
  }
};

// Utility function to get user-friendly error message
const getErrorMessage = (errorCode, errorDescription) => {
  // First try to match exact error code
  if (errorCode && ERROR_MESSAGES[errorCode]) {
    return ERROR_MESSAGES[errorCode];
  }

  // Try to match based on error description keywords
  if (errorDescription) {
    const description = errorDescription.toLowerCase();

    if (description.includes('insufficient') || description.includes('balance')) {
      return ERROR_MESSAGES['INSUFFICIENT_FUNDS'];
    }
    if (description.includes('declined') || description.includes('reject')) {
      return ERROR_MESSAGES['CARD_DECLINED'];
    }
    if (description.includes('expired')) {
      return ERROR_MESSAGES['CARD_EXPIRED'];
    }
    if (description.includes('invalid') || description.includes('incorrect')) {
      return ERROR_MESSAGES['INVALID_CARD'];
    }
    if (description.includes('network') || description.includes('connection')) {
      return ERROR_MESSAGES['NETWORK_ERROR'];
    }
    if (description.includes('timeout') || description.includes('time out')) {
      return ERROR_MESSAGES['TIMEOUT_ERROR'];
    }
    if (description.includes('authentication') || description.includes('auth')) {
      return ERROR_MESSAGES['AUTHENTICATION_ERROR'];
    }
    if (description.includes('bank') || description.includes('issuer')) {
      return ERROR_MESSAGES['BANK_ERROR'];
    }
    if (description.includes('server') || description.includes('gateway')) {
      return ERROR_MESSAGES['GATEWAY_ERROR'];
    }
  }

  // Fallback to generic error
  return ERROR_MESSAGES['PAYMENT_FAILED'];
};

// Utility function to determine if payment can be retried
const canRetryPayment = (errorCode, errorDescription, retryCount = 0) => {
  // Don't allow more than 3 retry attempts
  if (retryCount >= 3) {
    return false;
  }

  const errorInfo = getErrorMessage(errorCode, errorDescription);

  // Check if error is retryable based on our mapping
  if (!errorInfo.retryable) {
    return false;
  }

  // Additional logic for specific error types that should never be retried
  const nonRetryableErrors = [
    'ISSUER_DECLINED',
    'CARD_DECLINED',
    'INSUFFICIENT_FUNDS',
    'CARD_EXPIRED',
    'INVALID_CARD',
    'AUTHENTICATION_FAILED'
  ];

  if (nonRetryableErrors.includes(errorCode)) {
    return false; // These errors require user action (different card, etc.)
  }

  // Check error description for non-retryable patterns
  if (errorDescription) {
    const description = errorDescription.toLowerCase();
    const nonRetryablePatterns = [
      'insufficient',
      'declined by bank',
      'card blocked',
      'expired',
      'invalid card',
      'authentication failed',
      'do not honor'
    ];

    for (const pattern of nonRetryablePatterns) {
      if (description.includes(pattern)) {
        return false;
      }
    }
  }

  // Implement exponential backoff for network errors
  if (errorInfo.category === 'network' && retryCount > 0) {
    // Allow network retries but with increasing delays
    return retryCount < 2; // Max 2 retries for network errors
  }

  return true;
};

// Utility function to categorize errors for analytics
const categorizeError = (errorCode, errorDescription) => {
  const errorInfo = getErrorMessage(errorCode, errorDescription);
  return {
    category: errorInfo.category,
    retryable: errorInfo.retryable,
    userMessage: errorInfo.message,
    actionText: errorInfo.actionText
  };
};

// Webhook event handlers
const handlePaymentCaptured = async (payment) => {
  try {
    logger.info("Processing payment.captured webhook", {
      paymentId: payment.id,
      amount: payment.amount,
      orderId: payment.order_id,
    });

    // Extract fee allocation data from payment notes
    if (payment.notes && payment.notes.feeAllocations) {
      const hallTicket = payment.notes.hallTicket;
      const feeAllocations = JSON.parse(payment.notes.feeAllocations);

      logger.info("Updating fee payments from webhook", {
        hallTicket,
        allocationsCount: feeAllocations.length,
      });

      // Update each fee head
      for (const allocation of feeAllocations) {
        const updateResult = await FirebaseService.updateFeePayment(
          hallTicket,
          allocation.feeHeadId,
          allocation.amount
        );

        if (updateResult) {
          logger.info("Fee updated via webhook", {
            feeHead: allocation.feeHeadName,
            amount: allocation.amount,
          });
        } else {
          logger.error("Failed to update fee via webhook", {
            feeHeadId: allocation.feeHeadId,
            amount: allocation.amount,
          });
        }
      }

      // Store successful transaction record
      const transaction = {
        paymentId: payment.notes.paymentId || payment.id,
        razorpayPaymentId: payment.id,
        orderId: payment.order_id,
        hallTicket: hallTicket,
        method: payment.method,
        amount: payment.amount / 100, // Convert from paise
        allocations: feeAllocations,
        status: "success",
        source: "webhook",
        createdAt: new Date(payment.created_at * 1000),
        completedAt: new Date(),
      };

      // Store transaction in Firebase
      try {
        const firebaseId = await FirebaseService.saveTransaction(transaction);
        transaction.firebaseId = firebaseId;
        logger.info("Transaction saved to Firebase via webhook", {
          paymentId: payment.id,
          firebaseId,
          hallTicket,
        });
      } catch (firebaseError) {
        logger.error("Failed to save transaction to Firebase via webhook", {
          paymentId: payment.id,
          error: firebaseError.message,
        });
      }

      // Also store in memory for backward compatibility
      global.completedTransactions = global.completedTransactions || [];
      global.completedTransactions.push(transaction);

      logger.info("Payment processed successfully via webhook", {
        paymentId: payment.id,
        amount: payment.amount / 100,
      });

      // Send email receipt in background (don't block webhook response)
      setImmediate(async () => {
        try {
          // Get student information from Firebase
          let studentData = null;
          let studentEmail = null;
          let studentName = "Student";

          try {
            // Get registered user email from users collection (this is the verified email)
            const userData = await FirebaseService.getUserByHallTicket(
              hallTicket
            );
            if (userData) {
              studentEmail = userData.email; // This is the verified registered email
              studentName = userData.fullName || "Student";
            }

            // Get additional student info from student profile
            studentData = await FirebaseService.getStudentByHallTicket(
              hallTicket
            );
            if (studentData) {
              // Use student name if not found in user data
              if (!studentName || studentName === "Student") {
                studentName =
                  studentData.name || studentData.fullName || "Student";
              }
            }
          } catch (firebaseError) {
            logger.warn(
              "Could not fetch user/student data from Firebase for webhook email",
              {
                hallTicket: hallTicket,
                error: firebaseError.message,
              }
            );
          }

          // Fallback email if not found in Firebase (should rarely happen)
          if (!studentEmail) {
            logger.error("No registered email found for student in webhook", {
              hallTicket: hallTicket,
            });
            studentEmail = `${hallTicket}@student.bits.edu`;
          }

          const emailData = {
            receiptNumber: transaction.receiptNumber || `RCP${Date.now()}`,
            paymentId: transaction.paymentId,
            studentName: studentName,
            hallTicket: hallTicket,
            amount: transaction.amount,
            method: transaction.method,
            completedAt: transaction.completedAt,
            allocations: transaction.allocations,
          };

          logger.info("Sending receipt email via webhook", {
            paymentId: payment.id,
            hallTicket: hallTicket,
            email: studentEmail,
            studentName: studentName,
          });

          const emailResult = await EmailService.sendPaymentReceipt(
            studentEmail,
            emailData
          );

          if (emailResult.success) {
            logger.info("Receipt email sent successfully via webhook", {
              paymentId: payment.id,
              email: studentEmail,
            });

            // Update transaction to mark email as sent
            const transactionIndex = global.completedTransactions.findIndex(
              (t) => t.paymentId === transaction.paymentId
            );
            if (transactionIndex !== -1) {
              global.completedTransactions[transactionIndex].emailSent = true;
            }
          } else {
            logger.error("Failed to send receipt email via webhook", {
              paymentId: payment.id,
              error: emailResult.error,
            });
          }
        } catch (emailError) {
          logger.error(
            "Exception while sending receipt email via webhook",
            emailError
          );
        }
      });
    }
  } catch (error) {
    logger.error("Error processing payment.captured webhook:", error);
  }
};

const handlePaymentFailed = async (payment) => {
  try {
    logger.warn("Processing payment.failed webhook", {
      paymentId: payment.id,
      amount: payment.amount,
      orderId: payment.order_id,
      errorCode: payment.error_code,
      errorDescription: payment.error_description,
    });

    // Update pending order status to failed
    global.pendingOrders = global.pendingOrders || new Map();
    const orderDetails = global.pendingOrders.get(payment.order_id);

    if (orderDetails) {
      orderDetails.status = 'failed';
      orderDetails.failureReason = payment.error_description || 'Payment failed';
      orderDetails.errorCode = payment.error_code || 'PAYMENT_FAILED';
      orderDetails.failedAt = new Date();

      logger.info("Updated pending order status to failed", {
        orderId: payment.order_id,
        reason: orderDetails.failureReason,
        code: orderDetails.errorCode
      });
    }

    // Get error information and determine retry capability
    const errorInfo = categorizeError(payment.error_code, payment.error_description);
    const canRetry = canRetryPayment(payment.error_code, payment.error_description, 0);

    // Store failed transaction record
    const transaction = {
      paymentId: payment.notes?.paymentId || payment.id,
      razorpayPaymentId: payment.id,
      orderId: payment.order_id,
      hallTicket: payment.notes?.hallTicket,
      method: payment.method,
      amount: payment.amount / 100,
      allocations: orderDetails?.feeAllocations || [],
      status: "failed",
      source: "webhook",
      errorCode: payment.error_code,
      errorDescription: payment.error_description,
      userFriendlyMessage: errorInfo.userMessage,
      errorCategory: errorInfo.category,
      actionText: errorInfo.actionText,
      canRetry: canRetry,
      retryCount: 0,
      createdAt: new Date(payment.created_at * 1000),
      failedAt: new Date(),
    };

    // Store failed transaction in Firebase
    try {
      const firebaseId = await FirebaseService.saveTransaction(transaction);
      transaction.firebaseId = firebaseId;

      logger.info("Failed transaction saved to Firebase via webhook", {
        paymentId: payment.id,
        firebaseId,
        canRetry: canRetry
      });
    } catch (firebaseError) {
      logger.error("Failed to save failed transaction to Firebase via webhook", {
        paymentId: payment.id,
        error: firebaseError.message,
      });
    }

    // Store failed transaction in memory as fallback
    global.failedTransactions = global.failedTransactions || [];
    global.failedTransactions.push(transaction);

    logger.warn("Payment failure recorded via webhook", {
      paymentId: payment.id,
      errorCode: payment.error_code,
      errorDescription: payment.error_description,
      canRetry: canRetry
    });

  } catch (error) {
    logger.error("Error processing payment.failed webhook:", error);
  }
};

// Helper functions for payment validation
const sanitizePaymentInput = (input) => {
  return {
    hallTicket: input.hallTicket?.toString().trim().toUpperCase(),
    totalAmount: parseFloat(input.totalAmount) || 0,
    feeAllocations: Array.isArray(input.feeAllocations)
      ? input.feeAllocations
      : [],
  };
};

const validatePaymentOrderRequest = async (req) => {
  const { hallTicket, feeAllocations, totalAmount } = req.body;
  const errors = [];

  // Basic validation
  if (!hallTicket) {
    errors.push("Hall ticket is required");
  }

  if (!totalAmount || totalAmount <= 0) {
    errors.push("Valid payment amount is required");
  }

  if (!Array.isArray(feeAllocations) || feeAllocations.length === 0) {
    errors.push("Fee allocations are required");
  }

  // Get student fees from Firebase
  let studentFees = [];
  try {
    console.log(`🔍 Fetching fees for hallTicket: ${hallTicket}`);
    const feesResponse = await FirebaseService.getStudentFees(hallTicket);
    studentFees = feesResponse || [];
    console.log(`✅ Found ${studentFees.length} fee heads`);
    console.log(
      "Fee heads:",
      studentFees.map((f) => ({ id: f.id, name: f.name, due: f.due }))
    );
  } catch (error) {
    console.error("❌ Error fetching fees:", error);
    errors.push("Unable to fetch student fee details");
  }

  // Validate allocations
  const validatedAllocations = [];
  let calculatedTotal = 0;

  for (const allocation of feeAllocations) {
    const feeHead = studentFees.find((f) => f.id === allocation.feeHeadId);
    if (!feeHead) {
      errors.push(`Invalid fee head: ${allocation.feeHeadId}`);
      continue;
    }

    if (allocation.amount <= 0) {
      errors.push(`Invalid amount for ${feeHead.name}`);
      continue;
    }

    if (allocation.amount > feeHead.due) {
      errors.push(`Amount exceeds due balance for ${feeHead.name}`);
      continue;
    }

    validatedAllocations.push({
      feeHeadId: allocation.feeHeadId,
      feeHeadName: feeHead.name,
      amount: allocation.amount,
    });

    calculatedTotal += allocation.amount;
  }

  // Check total amount matches
  if (Math.abs(calculatedTotal - totalAmount) > 0.01) {
    errors.push("Total amount does not match fee allocations");
  }

  return {
    isValid: errors.length === 0,
    errors,
    studentFees,
    validatedAllocations,
  };
};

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
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "bits_pay_secret_key_2024"
    );
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid token",
    });
  }
};

// Get student fee details
router.get("/fees/:hallTicket", verifyToken, (req, res) => {
  try {
    const { hallTicket } = req.params;

    const student = students.find(
      (s) => s.hallTicket === hallTicket.toUpperCase()
    );
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    // Get fee heads for the student
    const studentFees = feeHeads.map((fee) => ({
      ...fee,
      // Calculate remaining amount based on student's payment history
      remainingAmount: fee.dueAmount,
    }));

    res.json({
      success: true,
      student: {
        hallTicket: student.hallTicket,
        name: student.name,
        course: student.course,
        year: student.year,
        section: student.section,
      },
      feeHeads: studentFees,
      summary: {
        totalOutstanding: student.totalOutstanding,
        totalPaid: student.totalPaid,
        totalAmount: student.totalOutstanding + student.totalPaid,
      },
    });
  } catch (error) {
    console.error("Get fees error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get fee details",
    });
  }
});

// Create payment order with Razorpay
router.post("/create-order", paymentCreationLimiter, verifyToken, async (req, res) => {
  try {
    logger.info("Payment order creation initiated", {
      correlationId: req.correlationId,
      userId: req.user?.id,
      requestBody: req.body,
    });

    // Sanitize input data
    const sanitizedInput = sanitizePaymentInput(req.body);
    req.body = { ...req.body, ...sanitizedInput };

    // Comprehensive validation
    const validation = await validatePaymentOrderRequest(req);

    if (!validation.isValid) {
      logger.warn("Payment order validation failed", {
        correlationId: req.correlationId,
        userId: req.user?.id,
        errors: validation.errors,
      });

      return res.status(400).json({
        success: false,
        message: "Payment validation failed",
        errors: validation.errors,
        correlationId: req.correlationId,
      });
    }

    const { hallTicket, feeAllocations, totalAmount } = req.body;
    const studentFees = validation.studentFees;
    const validatedAllocations = validation.validatedAllocations;

    logger.info("Payment validation successful, creating Razorpay order", {
      correlationId: req.correlationId,
      hallTicket,
      totalAmount,
      allocationsCount: validatedAllocations.length,
    });

    // Create Razorpay order
    const paymentId = uuidv4();
    const receiptId = `BITS_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 8)}`;

    // Check amount limits (Razorpay test mode has limits)
    const amountInPaise = Math.round(totalAmount * 100);
    const maxTestAmount = 50000 * 100; // 50,000 INR in paise

    if (amountInPaise > maxTestAmount) {
      logger.warn("Payment amount exceeds test mode limit", {
        requestedAmount: totalAmount,
        maxAllowed: 50000,
        isTestMode: process.env.NODE_ENV !== "production",
      });

      return res.status(400).json({
        success: false,
        message: `Payment amount ₹${totalAmount} exceeds maximum limit of ₹50,000 in test mode`,
        maxAmount: 50000,
        requestedAmount: totalAmount,
      });
    }

    const orderOptions = {
      amount: amountInPaise, // Convert to paise
      currency: "INR",
      receipt: receiptId,
      notes: {
        hallTicket: hallTicket.toUpperCase(),
        paymentId: paymentId,
        description: "BITS PAY - College Fee Payment",
        feeAllocations: JSON.stringify(validatedAllocations),
        app_callback_success: `${process.env.FRONTEND_URL || 'bitspay://payment'}/payment-success`,
        app_callback_failure: `${process.env.FRONTEND_URL || 'bitspay://payment'}/payment-failure`,
      },
    };

    logger.info("Creating Razorpay order", {
      amount: orderOptions.amount,
      currency: orderOptions.currency,
      receipt: orderOptions.receipt,
    });
    const razorpayOrder = await razorpay.orders.create(orderOptions);
    logger.info("Razorpay order created successfully", {
      orderId: razorpayOrder.id,
    });

    // Store order details in memory (in production, store in database)
    global.pendingOrders = global.pendingOrders || new Map();
    global.pendingOrders.set(razorpayOrder.id, {
      orderId: razorpayOrder.id,
      paymentId,
      hallTicket: hallTicket.toUpperCase(),
      feeAllocations: validatedAllocations,
      totalAmount,
      status: "created",
      createdAt: new Date(),
    });

    res.json({
      success: true,
      orderId: razorpayOrder.id,
      paymentId,
      amount: totalAmount,
      currency: "INR",
      receipt: receiptId,
      razorpayKeyId: razorpayConfig.key_id,
      notes: {
        hallTicket,
        description: "BITS PAY - Fee Payment",
      },
    });
  } catch (error) {
    console.error("❌ [Payment] Create order error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create payment order",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : "Internal server error",
    });
  }
});

// Verify payment with Razorpay
router.post("/verify", verifyToken, async (req, res) => {
  try {
    logger.info(
      "Payment verification requested",
      PaymentValidator.sanitizeForLogging(req.body)
    );
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;

    if (!razorpay_order_id || !razorpay_payment_id) {
      return res.status(400).json({
        success: false,
        message: "Payment verification data incomplete",
      });
    }

    // Get order details from memory
    global.pendingOrders = global.pendingOrders || new Map();
    const orderDetails = global.pendingOrders.get(razorpay_order_id);

    if (!orderDetails) {
      return res.status(400).json({
        success: false,
        message: "Order not found",
      });
    }

    // Verify Razorpay signature
    const crypto = require("crypto");
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET || "3f8O3TT8ittAyqvjYYDoMMoM"
      )
      .update(body.toString())
      .digest("hex");

    const isSignatureValid = expectedSignature === razorpay_signature;
    logger.info("Payment signature verification completed", {
      isValid: isSignatureValid,
    });

    if (!isSignatureValid) {
      return res.status(400).json({
        success: false,
        message: "Payment signature verification failed",
      });
    }

    // Get payment details from Razorpay
    let razorpayPayment;
    try {
      razorpayPayment = await razorpay.payments.fetch(razorpay_payment_id);
      logger.info("Razorpay payment details fetched", {
        status: razorpayPayment.status,
      });
    } catch (error) {
      logger.error("Error fetching payment from Razorpay", error);
      return res.status(400).json({
        success: false,
        message: "Failed to verify payment with Razorpay",
      });
    }

    // Check if payment is successful
    if (razorpayPayment.status !== "captured") {
      return res.status(400).json({
        success: false,
        message: `Payment not captured successfully. Status: ${razorpayPayment.status}`,
      });
    }

    // Update student fees in Firebase
    logger.info("Updating student fees in Firebase");
    try {
      for (const allocation of orderDetails.feeAllocations) {
        await FirebaseService.updateFeePayment(
          orderDetails.hallTicket,
          allocation.feeHeadId,
          allocation.amount
        );
        logger.info("Fee payment updated", {
          feeHead: allocation.feeHeadName,
          amount: allocation.amount,
        });
      }
    } catch (error) {
      logger.error("Error updating fees in Firebase", error);
      // Continue with transaction creation even if Firebase update fails
    }

    // Create transaction record
    const receiptNumber = `BITS-${new Date().getFullYear()}-${String(
      Date.now()
    ).slice(-6)}`;
    const transaction = {
      paymentId: orderDetails.paymentId,
      orderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      hallTicket: orderDetails.hallTicket,
      method: razorpayPayment.method || "upi",
      amount: razorpayPayment.amount / 100, // Convert from paise to rupees
      allocations: orderDetails.feeAllocations,
      status: "success",
      createdAt: new Date(razorpayPayment.created_at * 1000),
      completedAt: new Date(),
      receiptNumber: receiptNumber,
      emailSent: false,
    };

    // Store transaction in Firebase
    try {
      const firebaseId = await FirebaseService.saveTransaction(transaction);
      transaction.firebaseId = firebaseId;
      logger.info("Transaction saved to Firebase", {
        paymentId: transaction.paymentId,
        firebaseId,
        receiptNumber,
      });
    } catch (firebaseError) {
      logger.error("Failed to save transaction to Firebase", {
        paymentId: transaction.paymentId,
        error: firebaseError.message,
      });
    }

    // Store transaction in memory for backward compatibility
    global.completedTransactions = global.completedTransactions || [];
    global.completedTransactions.push(transaction);

    // Remove from pending orders
    global.pendingOrders.delete(razorpay_order_id);

    logger.info("Payment verified successfully", { receiptNumber });

    // Send email receipt in background (don't block response)
    setImmediate(async () => {
      try {
        // Get student information from Firebase
        let studentData = null;
        let studentEmail = null;
        let studentName = "Student";

        try {
          // Get registered user email from users collection (this is the verified email)
          const userData = await FirebaseService.getUserByHallTicket(
            orderDetails.hallTicket
          );
          if (userData) {
            studentEmail = userData.email; // This is the verified registered email
            studentName = userData.fullName || "Student";
          }

          // Get additional student info from student profile
          studentData = await FirebaseService.getStudentByHallTicket(
            orderDetails.hallTicket
          );
          if (studentData) {
            // Use student name if not found in user data
            if (!studentName || studentName === "Student") {
              studentName =
                studentData.name || studentData.fullName || "Student";
            }
          }
        } catch (firebaseError) {
          logger.warn("Could not fetch user/student data from Firebase", {
            hallTicket: orderDetails.hallTicket,
            error: firebaseError.message,
          });
        }

        // Fallback email if not found in Firebase (should rarely happen)
        if (!studentEmail) {
          logger.error("No registered email found for student", {
            hallTicket: orderDetails.hallTicket,
          });
          studentEmail = `${orderDetails.hallTicket}@student.bits.edu`;
        }

        const emailData = {
          receiptNumber: transaction.receiptNumber,
          paymentId: transaction.paymentId,
          studentName: studentName,
          hallTicket: transaction.hallTicket,
          amount: transaction.amount,
          method: transaction.method,
          completedAt: transaction.completedAt,
          allocations: transaction.allocations,
        };

        logger.info("Sending receipt email", {
          receiptNumber: transaction.receiptNumber,
          hallTicket: transaction.hallTicket,
          email: studentEmail,
          studentName: studentName,
        });

        const emailResult = await EmailService.sendPaymentReceipt(
          studentEmail,
          emailData
        );

        if (emailResult.success) {
          logger.info("Receipt email sent successfully", {
            receiptNumber: transaction.receiptNumber,
            email: studentEmail,
          });

          // Update transaction to mark email as sent
          const transactionIndex = global.completedTransactions.findIndex(
            (t) => t.paymentId === transaction.paymentId
          );
          if (transactionIndex !== -1) {
            global.completedTransactions[transactionIndex].emailSent = true;
          }
        } else {
          logger.error("Failed to send receipt email", {
            receiptNumber: transaction.receiptNumber,
            error: emailResult.error,
          });
        }
      } catch (emailError) {
        logger.error("Exception while sending receipt email", emailError);
      }
    });

    res.json({
      success: true,
      message: "Payment verified successfully",
      transaction: {
        paymentId: transaction.paymentId,
        receiptNumber: transaction.receiptNumber,
        amount: transaction.amount,
        status: transaction.status,
        completedAt: transaction.completedAt,
        allocations: transaction.allocations,
      },
    });
  } catch (error) {
    logger.error("Payment verification failed", error);
    res.status(500).json({
      success: false,
      message: "Payment verification failed",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : "Internal server error",
    });
  }
});

// Razorpay webhook handler
router.post(
  "/webhook",
  captureRawBody,
  authenticateWebhook,
  async (req, res) => {
    try {
      const event = JSON.parse(req.rawBody);
      const eventId = event.id || `${event.event}_${event.payload?.payment?.entity?.id}_${Date.now()}`;

      logger.info("Razorpay webhook event received", {
        event: event.event,
        eventId: eventId,
        paymentId: event.payload?.payment?.entity?.id
      });

      console.log("🔔 Webhook event received:", event.event);
      console.log("📋 Event payload:", JSON.stringify(event, null, 2));

      // Prevent duplicate webhook processing
      global.processedWebhooks = global.processedWebhooks || new Set();

      if (global.processedWebhooks.has(eventId)) {
        logger.info("Duplicate webhook event ignored", {
          event: event.event,
          eventId: eventId
        });
        return res.json({ success: true, message: "Duplicate event ignored" });
      }

      // Mark webhook as processed
      global.processedWebhooks.add(eventId);

      // Clean up old webhook IDs (keep only last 1000 to prevent memory leak)
      if (global.processedWebhooks.size > 1000) {
        const webhookArray = Array.from(global.processedWebhooks);
        global.processedWebhooks = new Set(webhookArray.slice(-500));
      }

      // Handle different webhook events
      switch (event.event) {
        case "payment.captured":
          await handlePaymentCaptured(event.payload.payment.entity);
          break;

        case "payment.failed":
          await handlePaymentFailed(event.payload.payment.entity);
          break;

        default:
          logger.warn("Unhandled webhook event", { event: event.event });
      }

      res.json({ success: true });
    } catch (error) {
      logger.error("Webhook processing error", error);
      res.status(500).json({
        success: false,
        message: "Webhook processing failed",
      });
    }
  }
);

// 🚀 NEW: Record payment failure endpoint (for manual failure recording)
router.post("/record-failure", verifyToken, async (req, res) => {
  try {
    logger.info("Manual payment failure recording requested", {
      correlationId: req.correlationId,
      userId: req.user?.id,
      requestBody: req.body,
    });

    const { orderId, errorCode, errorMessage, razorpayPaymentId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required",
      });
    }

    // Get order details from memory
    global.pendingOrders = global.pendingOrders || new Map();
    const orderDetails = global.pendingOrders.get(orderId);

    if (!orderDetails) {
      logger.warn("Order not found for failure recording", { orderId });
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // Get error information and determine retry capability
    const errorInfo = categorizeError(errorCode, errorMessage);
    const canRetry = canRetryPayment(errorCode, errorMessage, 0);

    // Create failed transaction record
    const transaction = {
      paymentId: orderDetails.paymentId,
      razorpayPaymentId: razorpayPaymentId || null,
      orderId: orderId,
      hallTicket: orderDetails.hallTicket,
      method: 'unknown', // Will be updated if razorpayPaymentId is provided
      amount: orderDetails.totalAmount,
      allocations: orderDetails.feeAllocations || [],
      status: "failed",
      source: "manual_recording",
      errorCode: errorCode || 'PAYMENT_FAILED',
      errorDescription: errorMessage || 'Payment failed',
      userFriendlyMessage: errorInfo.userMessage,
      errorCategory: errorInfo.category,
      actionText: errorInfo.actionText,
      canRetry: canRetry,
      retryCount: 0,
      createdAt: orderDetails.createdAt || new Date(),
      failedAt: new Date(),
    };

    // If razorpayPaymentId is provided, try to get payment details
    if (razorpayPaymentId) {
      try {
        const razorpayPayment = await razorpay.payments.fetch(razorpayPaymentId);
        transaction.method = razorpayPayment.method || 'unknown';
        transaction.errorCode = razorpayPayment.error_code || errorCode;
        transaction.errorDescription = razorpayPayment.error_description || errorMessage;

        // Re-evaluate error info with Razorpay data
        const updatedErrorInfo = categorizeError(transaction.errorCode, transaction.errorDescription);
        transaction.userFriendlyMessage = updatedErrorInfo.userMessage;
        transaction.errorCategory = updatedErrorInfo.category;
        transaction.actionText = updatedErrorInfo.actionText;
        transaction.canRetry = canRetryPayment(transaction.errorCode, transaction.errorDescription, 0);

        logger.info("Enhanced failure record with Razorpay payment details", {
          paymentId: razorpayPaymentId,
          method: transaction.method,
          errorCode: transaction.errorCode
        });
      } catch (razorpayError) {
        logger.warn("Could not fetch Razorpay payment details for failure recording", {
          paymentId: razorpayPaymentId,
          error: razorpayError.message
        });
      }
    }

    // Store failed transaction in Firebase
    try {
      const firebaseId = await FirebaseService.saveTransaction(transaction);
      transaction.firebaseId = firebaseId;

      logger.info("Failed transaction saved to Firebase via manual recording", {
        orderId: orderId,
        paymentId: transaction.paymentId,
        firebaseId,
        canRetry: canRetry
      });
    } catch (firebaseError) {
      logger.error("Failed to save failed transaction to Firebase via manual recording", {
        orderId: orderId,
        error: firebaseError.message,
      });

      // Continue without Firebase - store in memory as fallback
    }

    // Store failed transaction in memory as fallback
    global.failedTransactions = global.failedTransactions || [];
    global.failedTransactions.push(transaction);

    // Update order status
    orderDetails.status = 'failed';
    orderDetails.failureReason = transaction.errorDescription;
    orderDetails.errorCode = transaction.errorCode;
    orderDetails.failedAt = new Date();

    logger.info("Payment failure recorded successfully", {
      orderId: orderId,
      paymentId: transaction.paymentId,
      errorCode: transaction.errorCode,
      canRetry: canRetry
    });

    res.json({
      success: true,
      message: "Payment failure recorded successfully",
      transaction: {
        paymentId: transaction.paymentId,
        orderId: transaction.orderId,
        status: transaction.status,
        errorCode: transaction.errorCode,
        userFriendlyMessage: transaction.userFriendlyMessage,
        canRetry: transaction.canRetry,
        failedAt: transaction.failedAt
      }
    });

  } catch (error) {
    logger.error("Error recording payment failure:", error);
    res.status(500).json({
      success: false,
      message: "Failed to record payment failure",
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

// Get payment history (from JWT token)
router.get("/history", verifyToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, status = "all" } = req.query;
    const hallTicket = req.user.hallTicket;
    logger.info("Payment history requested", {
      hallTicket,
      page,
      limit,
      status,
    });

    // Initialize arrays
    let transactions = [];
    let feeHeads = [];

    // Get transactions from Firebase with error handling
    try {
      const result = await FirebaseService.getTransactionsByHallTicket(hallTicket, {
        page: parseInt(page),
        limit: parseInt(limit),
        status
      });
      transactions = result.transactions || [];
      logger.info("Firebase transactions retrieved", { count: transactions.length });
    } catch (firebaseError) {
      logger.warn("Failed to get transactions from Firebase", {
        error: firebaseError.message,
        hallTicket,
      });
      transactions = []; // Continue with empty array
    }

    // Also include in-memory transactions (for recent payments not yet saved)
    const memoryTransactions = paymentTransactions.filter(
      (t) => t.hallTicket === hallTicket
    );

    // Also check global.completedTransactions for backward compatibility
    if (global.completedTransactions) {
      const globalTransactions = global.completedTransactions.filter(
        (t) => t.hallTicket === hallTicket
      );
      globalTransactions.forEach((globalTx) => {
        if (
          !memoryTransactions.find((tx) => tx.paymentId === globalTx.paymentId)
        ) {
          memoryTransactions.push(globalTx);
        }
      });
    }

    // Also include failed transactions from global.failedTransactions
    if (global.failedTransactions) {
      const globalFailedTransactions = global.failedTransactions.filter(
        (t) => t.hallTicket === hallTicket
      );
      globalFailedTransactions.forEach((failedTx) => {
        if (
          !memoryTransactions.find((tx) => tx.paymentId === failedTx.paymentId)
        ) {
          memoryTransactions.push(failedTx);
        }
      });
    }

    // Normalize dates in memory transactions before merging
    const normalizedMemoryTransactions = memoryTransactions.map(tx => {
      const normalizedTx = { ...tx };

      // Normalize createdAt
      if (normalizedTx.createdAt && typeof normalizedTx.createdAt === 'string') {
        normalizedTx.createdAt = new Date(normalizedTx.createdAt);
      }

      // Normalize completedAt
      if (normalizedTx.completedAt && typeof normalizedTx.completedAt === 'string') {
        normalizedTx.completedAt = new Date(normalizedTx.completedAt);
      }

      return normalizedTx;
    });

    // Merge and deduplicate transactions
    const allTransactions = [...transactions];
    normalizedMemoryTransactions.forEach((memTx) => {
      if (!allTransactions.find((tx) => tx.paymentId === memTx.paymentId)) {
        allTransactions.push(memTx);
      }
    });

    // Filter by status if specified
    let filteredTransactions = allTransactions;
    if (status !== "all") {
      filteredTransactions = allTransactions.filter((t) => t.status === status);
    }

    // MOVED SORTING TO AFTER ENRICHMENT - see below

    // Get fee heads for name resolution with error handling
    try {
      feeHeads = await FirebaseService.getFeeHeadsByHallTicket(hallTicket);
      logger.info("Fee heads retrieved for name resolution", { count: feeHeads.length });
    } catch (feeHeadError) {
      logger.warn("Failed to get fee heads from Firebase", {
        error: feeHeadError.message,
        hallTicket,
      });
      feeHeads = []; // Continue with empty array
    }

    // Enrich transactions with fee head names (with error handling)
    const enrichedTransactions = filteredTransactions.map(transaction => {
      try {
        if (transaction.allocations && Array.isArray(transaction.allocations)) {
          const enrichedAllocations = transaction.allocations.map(allocation => {
            const feeHead = feeHeads.find(f => f.id === allocation.feeHeadId);
            return {
              ...allocation,
              feeHeadName: feeHead ? feeHead.name : allocation.feeHeadName || "Unknown Fee",
              feeHeadCategory: feeHead ? feeHead.category : allocation.feeHeadCategory || "Unknown",
            };
          });

          return {
            ...transaction,
            allocations: enrichedAllocations,
          };
        }
        return transaction;
      } catch (enrichError) {
        logger.warn("Error enriching transaction", {
          paymentId: transaction.paymentId,
          error: enrichError.message,
        });
        return transaction; // Return original transaction if enrichment fails
      }
    });

    // FINAL SORTING: Sort enriched transactions by date (newest first) - THIS IS THE FIX!
    enrichedTransactions.sort((a, b) => {
      try {
        // Get the most recent date available for each transaction
        let dateA = a.completedAt || a.createdAt;
        let dateB = b.completedAt || b.createdAt;

        // Handle different date formats with enhanced Firebase support
        if (typeof dateA === 'string') {
          dateA = new Date(dateA);
        } else if (dateA && typeof dateA === 'object') {
          if (dateA._seconds) {
            // Firebase Timestamp format
            dateA = new Date(dateA._seconds * 1000);
          } else if (dateA.toDate && typeof dateA.toDate === 'function') {
            // Firebase Timestamp object with toDate method
            dateA = dateA.toDate();
          } else if (dateA instanceof Date) {
            // Already a Date object
            dateA = dateA;
          } else {
            // Try to parse as Date
            dateA = new Date(dateA);
          }
        } else if (!dateA) {
          dateA = new Date(0);
        }

        if (typeof dateB === 'string') {
          dateB = new Date(dateB);
        } else if (dateB && typeof dateB === 'object') {
          if (dateB._seconds) {
            // Firebase Timestamp format
            dateB = new Date(dateB._seconds * 1000);
          } else if (dateB.toDate && typeof dateB.toDate === 'function') {
            // Firebase Timestamp object with toDate method
            dateB = dateB.toDate();
          } else if (dateB instanceof Date) {
            // Already a Date object
            dateB = dateB;
          } else {
            // Try to parse as Date
            dateB = new Date(dateB);
          }
        } else if (!dateB) {
          dateB = new Date(0);
        }

        // Ensure we have valid dates
        if (isNaN(dateA.getTime())) dateA = new Date(0);
        if (isNaN(dateB.getTime())) dateB = new Date(0);

        // Sort newest first (descending order)
        const result = dateB.getTime() - dateA.getTime();

        return result;
      } catch (sortError) {
        logger.warn("Error in final sorting", {
          error: sortError.message,
          transactionA: a.paymentId,
          transactionB: b.paymentId
        });
        return 0;
      }
    });

    // Log final sorting result with detailed transaction info
    if (enrichedTransactions.length > 0) {
      logger.info("Final sorting completed", {
        totalCount: enrichedTransactions.length,
        firstTransactionDate: enrichedTransactions[0].completedAt || enrichedTransactions[0].createdAt,
        firstTransactionAmount: enrichedTransactions[0].amount,
        lastTransactionDate: enrichedTransactions[enrichedTransactions.length - 1].completedAt || enrichedTransactions[enrichedTransactions.length - 1].createdAt,
        lastTransactionAmount: enrichedTransactions[enrichedTransactions.length - 1].amount
      });

      // Log all transaction dates for debugging
      console.log("🔍 [SORTING DEBUG] All transactions after final sort:");
      enrichedTransactions.forEach((tx, index) => {
        const date = tx.completedAt || tx.createdAt;
        console.log(`   ${index + 1}. ${date} - ₹${tx.amount} (${tx.paymentId})`);
      });
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedTransactions = enrichedTransactions.slice(
      startIndex,
      endIndex
    );

    // Calculate pagination info
    const totalTransactions = filteredTransactions.length;
    const totalPages = Math.ceil(totalTransactions / limit);
    const hasNextPage = endIndex < totalTransactions;
    const hasPrevPage = page > 1;

    logger.info("Payment history response", {
      hallTicket,
      totalFromFirebase: transactions.length,
      totalFromMemory: memoryTransactions.length,
      totalFiltered: filteredTransactions.length,
      returned: paginatedTransactions.length,
    });

    res.json({
      success: true,
      data: {
        transactions: paginatedTransactions,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalTransactions,
          hasNextPage,
          hasPrevPage,
          limit: parseInt(limit),
        },
      },
    });
  } catch (error) {
    logger.error("Payment history error", {
      error: error.message,
      stack: error.stack,
      hallTicket: req.user?.hallTicket,
      query: req.query,
    });

    // Return a more helpful error response
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment history",
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
      data: {
        transactions: [],
        pagination: {
          currentPage: parseInt(req.query.page || 1),
          totalPages: 0,
          totalTransactions: 0,
          hasNextPage: false,
          hasPrevPage: false,
          limit: parseInt(req.query.limit || 10),
        },
      },
    });
  }
});

// Get payment history (legacy endpoint with hall ticket in URL)
router.get("/history/:hallTicket", verifyToken, (req, res) => {
  try {
    const { hallTicket } = req.params;
    const { page = 1, limit = 10, status } = req.query;

    // Get real completed transactions from memory (no demo data)
    global.completedTransactions = global.completedTransactions || [];

    // Filter transactions for the specific student
    let studentTransactions = global.completedTransactions.filter(
      (t) => t.hallTicket === hallTicket.toUpperCase()
    );

    // Filter by status if provided
    if (status && status !== "all") {
      studentTransactions = studentTransactions.filter(
        (t) => t.status === status
      );
    }

    // Sort by date (newest first)
    studentTransactions.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedTransactions = studentTransactions.slice(
      startIndex,
      endIndex
    );

    logger.info("Payment history retrieved", {
      hallTicket,
      totalTransactions: studentTransactions.length,
      returnedTransactions: paginatedTransactions.length,
    });

    res.json({
      success: true,
      transactions: paginatedTransactions,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(studentTransactions.length / limit),
        totalTransactions: studentTransactions.length,
        hasNext: endIndex < studentTransactions.length,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Get payment history error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get payment history",
    });
  }
});

// Get transaction details
router.get("/transaction/:paymentId", verifyToken, (req, res) => {
  try {
    const { paymentId } = req.params;

    const transaction = paymentTransactions.find(
      (t) => t.paymentId === paymentId
    );
    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Get fee head details for allocations
    const detailedAllocations = transaction.allocations.map((allocation) => {
      const feeHead = feeHeads.find((f) => f.id === allocation.feeHeadId);
      return {
        ...allocation,
        feeHeadName: feeHead ? feeHead.name : "Unknown",
        feeHeadCategory: feeHead ? feeHead.category : "Unknown",
      };
    });

    res.json({
      success: true,
      transaction: {
        ...transaction,
        allocations: detailedAllocations,
      },
    });
  } catch (error) {
    console.error("Get transaction details error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get transaction details",
    });
  }
});

// Generate receipt status (JSON response for app)
router.get("/receipt/:paymentId", verifyToken, async (req, res) => {
  try {
    const { paymentId } = req.params;

    // Check both mock data and completed transactions
    let transaction = paymentTransactions.find(
      (t) => t.paymentId === paymentId
    );

    if (!transaction && global.completedTransactions) {
      transaction = global.completedTransactions.find(
        (t) => t.paymentId === paymentId
      );
    }

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Return JSON response for app
    res.json({
      success: true,
      message: "Receipt is ready",
      receiptData: {
        receiptNumber: transaction.receiptNumber || `RCP${Date.now()}`,
        paymentId: transaction.paymentId,
        hallTicket: transaction.hallTicket,
        amount: transaction.amount,
        method: transaction.method || "Online",
        completedAt: transaction.completedAt || transaction.createdAt,
        status: transaction.status,
        allocations: transaction.allocations || [],
      },
      receiptUrl: `/api/payments/receipt-html/${paymentId}`,
    });
  } catch (error) {
    console.error("Generate receipt error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate receipt",
    });
  }
});

// Generate receipt HTML (for browser viewing)
router.get("/receipt-html/:paymentId", verifyToken, async (req, res) => {
  try {
    const { paymentId } = req.params;

    // Check both mock data and completed transactions
    let transaction = paymentTransactions.find(
      (t) => t.paymentId === paymentId
    );

    if (!transaction && global.completedTransactions) {
      transaction = global.completedTransactions.find(
        (t) => t.paymentId === paymentId
      );
    }

    if (!transaction) {
      return res.status(404).send(`
        <html>
          <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
            <h2>Transaction Not Found</h2>
            <p>The requested receipt could not be found.</p>
          </body>
        </html>
      `);
    }

    // Get student information for receipt
    let studentData = null;
    let studentName = "Student";
    try {
      studentData = await FirebaseService.getStudentProfile(
        transaction.hallTicket
      );
      if (studentData) {
        studentName = studentData.name || studentData.fullName || "Student";
      }
    } catch (firebaseError) {
      logger.warn("Could not fetch student data for receipt", {
        hallTicket: transaction.hallTicket,
        error: firebaseError.message,
      });
    }

    const receiptData = {
      receiptNumber: transaction.receiptNumber || `RCP${Date.now()}`,
      paymentId: transaction.paymentId,
      studentName: studentName,
      hallTicket: transaction.hallTicket,
      amount: transaction.amount,
      method: transaction.method || "Online",
      completedAt: transaction.completedAt || transaction.createdAt,
      allocations: transaction.allocations || [],
    };

    const htmlReceipt = EmailService.generateReceiptHTML(receiptData);

    res.setHeader("Content-Type", "text/html");
    res.send(htmlReceipt);
  } catch (error) {
    console.error("Generate receipt HTML error:", error);
    res.status(500).send(`
      <html>
        <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
          <h2>Error Generating Receipt</h2>
          <p>There was an error generating the receipt. Please try again later.</p>
        </body>
      </html>
    `);
  }
});

// Download receipt as PDF
router.get("/receipt-pdf/:paymentId", verifyToken, async (req, res) => {
  try {
    const { paymentId } = req.params;

    logger.info("PDF receipt download requested", { paymentId });

    // Check Firebase first, then memory arrays
    let transaction = await FirebaseService.getTransactionByPaymentId(
      paymentId
    );
    if (!transaction) {
      // Fallback to memory arrays
      transaction = paymentTransactions.find((t) => t.paymentId === paymentId);
      if (!transaction && global.completedTransactions) {
        transaction = global.completedTransactions.find(
          (t) => t.paymentId === paymentId
        );
      }
    }

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Get student information for receipt
    let studentData = null;
    let studentName = "Student";
    try {
      studentData = await FirebaseService.getStudentProfile(
        transaction.hallTicket
      );
      if (studentData) {
        studentName = studentData.name || studentData.fullName || "Student";
      }
    } catch (firebaseError) {
      logger.warn("Could not fetch student data for PDF receipt", {
        hallTicket: transaction.hallTicket,
        error: firebaseError.message,
      });
    }

    // Fix date handling
    let completedDate = new Date();
    if (transaction.completedAt) {
      try {
        completedDate = new Date(transaction.completedAt);
        if (isNaN(completedDate.getTime())) {
          completedDate = new Date(transaction.createdAt || Date.now());
        }
      } catch (dateError) {
        completedDate = new Date(transaction.createdAt || Date.now());
      }
    } else if (transaction.createdAt) {
      try {
        completedDate = new Date(transaction.createdAt);
        if (isNaN(completedDate.getTime())) {
          completedDate = new Date();
        }
      } catch (dateError) {
        completedDate = new Date();
      }
    }

    const receiptData = {
      receiptNumber: transaction.receiptNumber || `RCP${Date.now()}`,
      paymentId: transaction.paymentId,
      studentName: studentName,
      hallTicket: transaction.hallTicket,
      amount: transaction.amount,
      method: transaction.method || "Online",
      completedAt: completedDate,
      allocations: transaction.allocations || [],
    };

    // Generate PDF
    const pdfData = await EmailService.generateReceiptPDF(receiptData);

    if (!pdfData) {
      return res.status(500).json({
        success: false,
        message: "Failed to generate PDF receipt",
      });
    }

    // Convert to proper Buffer if it's a Uint8Array
    const pdfBuffer = Buffer.isBuffer(pdfData) ? pdfData : Buffer.from(pdfData);

    // Create student-friendly filename
    const cleanStudentName = studentName
      .replace(/[^a-zA-Z0-9\s]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .substring(0, 20); // Limit length

    const filename = `${cleanStudentName}-Receipt-${receiptData.receiptNumber}.pdf`;

    // Set headers for PDF download
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );
    res.setHeader("Content-Length", pdfBuffer.length);

    logger.info("PDF receipt download requested", {
      paymentId,
      receiptNumber: receiptData.receiptNumber,
      fileSize: pdfBuffer.length,
      bufferType: pdfData.constructor.name,
    });

    // Send PDF
    res.send(pdfBuffer);

    logger.info("PDF receipt downloaded successfully", {
      paymentId,
      receiptNumber: receiptData.receiptNumber,
      fileSize: pdfBuffer.length,
    });
  } catch (error) {
    console.error("Download receipt PDF error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to download receipt PDF",
    });
  }
});

// Verify token middleware with query parameter support (for PDF downloads)
const verifyTokenWithQuery = (req, res, next) => {
  let token = req.headers.authorization?.split(" ")[1];

  // Also check query parameter for browser downloads
  if (!token && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access token required",
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "bits_pay_secret_key_2024"
    );
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid token",
    });
  }
};

// Generate receipt PDF (for download)
router.get(
  "/receipt-pdf/:paymentId",
  verifyTokenWithQuery,
  async (req, res) => {
    try {
      const { paymentId } = req.params;

      // Check both mock data and completed transactions
      let transaction = paymentTransactions.find(
        (t) => t.paymentId === paymentId
      );

      if (!transaction && global.completedTransactions) {
        transaction = global.completedTransactions.find(
          (t) => t.paymentId === paymentId
        );
      }

      if (!transaction) {
        return res.status(404).json({
          success: false,
          message: "Transaction not found",
        });
      }

      logger.info("Generating PDF receipt for download", {
        paymentId: transaction.paymentId,
        receiptNumber: transaction.receiptNumber,
      });

      // Get student information from Firebase with better error handling
      let studentData = null;
      let studentName = "Student";

      try {
        logger.info("Fetching student data for PDF generation", {
          hallTicket: transaction.hallTicket,
          paymentId: transaction.paymentId,
        });

        // Try to get registered user data first
        try {
          const userData = await FirebaseService.getUserByHallTicket(
            transaction.hallTicket
          );
          if (userData && userData.fullName) {
            studentName = userData.fullName;
            logger.info("Got student name from user data", { studentName });
          }
        } catch (userError) {
          logger.warn("Could not fetch user data", { error: userError.message });
        }

        // Try to get student profile data as fallback
        try {
          studentData = await FirebaseService.getStudentByHallTicket(
            transaction.hallTicket
          );
          if (studentData) {
            // Use student name if not found in user data
            if (!studentName || studentName === "Student") {
              studentName = studentData.name || studentData.fullName || studentData.studentName || "Student";
            }
            logger.info("Got student data from student profile", {
              studentName,
              availableFields: Object.keys(studentData)
            });
          }
        } catch (studentError) {
          logger.warn("Could not fetch student profile data", { error: studentError.message });
        }

        // Final fallback - use hall ticket as name if nothing else works
        if (!studentName || studentName === "Student") {
          studentName = transaction.hallTicket;
          logger.warn("Using hall ticket as student name fallback", { studentName });
        }

      } catch (firebaseError) {
        logger.error("Error fetching student data for PDF", {
          hallTicket: transaction.hallTicket,
          error: firebaseError.message,
          stack: firebaseError.stack,
        });
        // Use hall ticket as final fallback
        studentName = transaction.hallTicket;
      }

      // Prepare transaction data for PDF generation with proper date handling
      let completedDate = new Date();

      // Try to get the actual completion date
      if (transaction.completedAt) {
        try {
          completedDate = new Date(transaction.completedAt);
          if (isNaN(completedDate.getTime())) {
            throw new Error("Invalid completedAt date");
          }
        } catch (dateError) {
          logger.warn("Invalid completedAt date, using createdAt", {
            completedAt: transaction.completedAt,
            error: dateError.message
          });
          completedDate = new Date(transaction.createdAt || Date.now());
        }
      } else if (transaction.createdAt) {
        try {
          completedDate = new Date(transaction.createdAt);
          if (isNaN(completedDate.getTime())) {
            throw new Error("Invalid createdAt date");
          }
        } catch (dateError) {
          logger.warn("Invalid createdAt date, using current date", {
            createdAt: transaction.createdAt,
            error: dateError.message
          });
          completedDate = new Date();
        }
      }

      const transactionData = {
        receiptNumber: transaction.receiptNumber || `RCP${Date.now()}`,
        paymentId: transaction.paymentId,
        studentName: studentName,
        hallTicket: transaction.hallTicket,
        amount: transaction.amount,
        method: transaction.method || "upi",
        completedAt: completedDate,
        allocations: transaction.allocations || [],
      };

      logger.info("Transaction data prepared for PDF", {
        studentName: transactionData.studentName,
        completedAt: transactionData.completedAt.toISOString(),
        receiptNumber: transactionData.receiptNumber,
      });

      // Generate PDF using EmailService
      const pdfBuffer = await EmailService.generateReceiptPDF(transactionData);

      if (!pdfBuffer) {
        return res.status(500).json({
          success: false,
          message: "Failed to generate PDF receipt",
        });
      }

      // Create student-friendly filename
      const cleanStudentName = studentName
        .replace(/[^a-zA-Z0-9\s]/g, '') // Remove special characters
        .replace(/\s+/g, '-') // Replace spaces with hyphens
        .substring(0, 20); // Limit length

      const filename = `${cleanStudentName}-Receipt-${transactionData.receiptNumber}.pdf`;

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
      res.setHeader("Content-Length", pdfBuffer.length);

      logger.info("PDF receipt generated successfully for download", {
        paymentId: transaction.paymentId,
        filename: filename,
        size: pdfBuffer.length,
      });

      // Send PDF buffer
      res.send(pdfBuffer);
    } catch (error) {
      logger.error("PDF receipt generation error", {
        paymentId: req.params.paymentId,
        error: error.message,
        stack: error.stack,
      });

      res.status(500).json({
        success: false,
        message: "Failed to generate PDF receipt",
        error:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Internal server error",
      });
    }
  }
);

// Payment callback endpoint - handles Razorpay redirects for both success and failure
router.get("/callback", async (req, res) => {
  try {
    logger.info("Payment callback received", {
      query: req.query,
      userAgent: req.get('User-Agent'),
      timestamp: new Date().toISOString()
    });

    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      error
    } = req.query;

    // Check if this is a successful payment callback
    if (razorpay_payment_id && razorpay_signature && razorpay_order_id) {
      logger.info("Processing successful payment callback", {
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id
      });

      // Verify Razorpay signature for successful payments
      const crypto = require("crypto");
      const body = razorpay_order_id + "|" + razorpay_payment_id;
      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "3f8O3TT8ittAyqvjYYDoMMoM")
        .update(body.toString())
        .digest("hex");

      const isSignatureValid = expectedSignature === razorpay_signature;

      if (isSignatureValid) {
        logger.info("Payment signature verified successfully", {
          paymentId: razorpay_payment_id,
          orderId: razorpay_order_id
        });

        // Get order details to retrieve app callback URL
        global.pendingOrders = global.pendingOrders || new Map();
        const orderDetails = global.pendingOrders.get(razorpay_order_id);

        // Redirect to success page with payment details
        const successUrl = `${process.env.FRONTEND_URL}/payment-success?payment_id=${razorpay_payment_id}&order_id=${razorpay_order_id}`;
        logger.info("Redirecting to success page", { successUrl });
        return res.redirect(successUrl);
      } else {
        logger.warn("Payment signature verification failed", {
          paymentId: razorpay_payment_id,
          orderId: razorpay_order_id,
          expectedSignature: expectedSignature.substring(0, 10) + "...",
          receivedSignature: razorpay_signature?.substring(0, 10) + "..."
        });

        // Redirect to failure page with signature error
        const failureUrl = `${process.env.FRONTEND_URL}/payment-failure?order_id=${razorpay_order_id}&reason=${encodeURIComponent('Payment verification failed')}`;
        return res.redirect(failureUrl);
      }
    }

    // Handle payment failure callback
    if (razorpay_order_id) {
      logger.info("Processing payment failure callback", {
        orderId: razorpay_order_id,
        error: error
      });

      // Extract error information
      const errorReason = error?.description || error?.reason || req.query.error_description || 'Payment failed';
      const errorCode = error?.code || req.query.error_code || 'PAYMENT_FAILED';

      // Get user-friendly error information
      const errorInfo = categorizeError(errorCode, errorReason);
      const canRetry = canRetryPayment(errorCode, errorReason, 0);

      // Update order status to failed if we have order details
      global.pendingOrders = global.pendingOrders || new Map();
      const orderDetails = global.pendingOrders.get(razorpay_order_id);

      if (orderDetails) {
        orderDetails.status = 'failed';
        orderDetails.failureReason = errorReason;
        orderDetails.errorCode = errorCode;
        orderDetails.userFriendlyMessage = errorInfo.userMessage;
        orderDetails.canRetry = canRetry;
        orderDetails.failedAt = new Date();

        logger.info("Updated order status to failed", {
          orderId: razorpay_order_id,
          reason: errorReason,
          code: errorCode
        });
      }

      // Redirect to failure page with enhanced error details
      const failureUrl = `${process.env.FRONTEND_URL}/payment-failure?order_id=${razorpay_order_id}&reason=${encodeURIComponent(errorInfo.userMessage)}&code=${encodeURIComponent(errorCode)}&can_retry=${canRetry}&action=${encodeURIComponent(errorInfo.actionText)}&category=${errorInfo.category}`;
      logger.info("Redirecting to failure page", {
        failureUrl: failureUrl.substring(0, 100) + "...",
        userMessage: errorInfo.userMessage,
        canRetry: canRetry
      });
      return res.redirect(failureUrl);
    }

    // Fallback for unknown callback scenarios
    logger.warn("Unknown payment callback scenario", {
      query: req.query,
      hasPaymentId: !!razorpay_payment_id,
      hasOrderId: !!razorpay_order_id,
      hasSignature: !!razorpay_signature,
      hasError: !!error
    });

    // Redirect to a generic failure page
    const fallbackUrl = `${process.env.FRONTEND_URL}/payment-failure?reason=${encodeURIComponent('Unknown payment status')}`;
    return res.redirect(fallbackUrl);

  } catch (error) {
    logger.error("Payment callback processing error", {
      error: error.message,
      stack: error.stack,
      query: req.query
    });

    // Redirect to failure page with system error
    const errorUrl = `${process.env.FRONTEND_URL}/payment-failure?reason=${encodeURIComponent('System error during payment processing')}`;
    return res.redirect(errorUrl);
  }
});

// Retry payment endpoint
router.post("/retry-order", paymentCreationLimiter, verifyToken, async (req, res) => {
  try {
    logger.info("Payment retry initiated", {
      correlationId: req.correlationId,
      userId: req.user?.id,
      requestBody: req.body,
    });

    const { originalOrderId, hallTicket, feeAllocations, totalAmount } = req.body;

    // Validate input
    if (!originalOrderId || !hallTicket || !feeAllocations || !totalAmount) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields for retry payment",
        errors: ["originalOrderId, hallTicket, feeAllocations, and totalAmount are required"],
      });
    }

    // Get original order details to check retry eligibility
    global.pendingOrders = global.pendingOrders || new Map();
    global.failedTransactions = global.failedTransactions || [];

    let originalOrder = global.pendingOrders.get(originalOrderId);
    let failedTransaction = null;

    // If not in pending orders, check failed transactions
    if (!originalOrder) {
      failedTransaction = global.failedTransactions.find(
        (tx) => tx.orderId === originalOrderId && tx.hallTicket === hallTicket
      );

      if (failedTransaction) {
        originalOrder = {
          orderId: failedTransaction.orderId,
          hallTicket: failedTransaction.hallTicket,
          feeAllocations: failedTransaction.allocations || feeAllocations,
          totalAmount: failedTransaction.amount || totalAmount,
          status: 'failed',
          retryCount: failedTransaction.retryCount || 0,
        };
      }
    }

    if (!originalOrder) {
      return res.status(404).json({
        success: false,
        message: "Original order not found",
      });
    }

    // Check retry eligibility
    const currentRetryCount = originalOrder.retryCount || 0;
    if (currentRetryCount >= 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum retry attempts (3) exceeded",
        retryCount: currentRetryCount,
      });
    }

    // Check if payment can be retried based on error type
    if (failedTransaction) {
      const canRetry = canRetryPayment(
        failedTransaction.errorCode,
        failedTransaction.errorDescription,
        currentRetryCount
      );

      if (!canRetry) {
        return res.status(400).json({
          success: false,
          message: "Payment cannot be retried due to error type",
          errorCode: failedTransaction.errorCode,
          errorCategory: failedTransaction.errorCategory,
        });
      }
    }

    // Validate fee allocations (reuse existing validation)
    const sanitizedInput = sanitizePaymentInput({
      hallTicket,
      feeAllocations,
      totalAmount,
    });

    const validation = await validatePaymentOrderRequest({
      body: sanitizedInput,
    });

    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: "Retry payment validation failed",
        errors: validation.errors,
      });
    }

    // Create new Razorpay order for retry
    const paymentId = uuidv4();
    const receiptId = `BITS_RETRY_${currentRetryCount + 1}_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 8)}`;

    const amountInPaise = Math.round(totalAmount * 100);
    const maxTestAmount = 50000 * 100; // 50,000 INR in paise

    if (amountInPaise > maxTestAmount) {
      return res.status(400).json({
        success: false,
        message: `Retry payment amount ₹${totalAmount} exceeds maximum limit of ₹50,000 in test mode`,
        maxAmount: 50000,
        requestedAmount: totalAmount,
      });
    }

    const orderOptions = {
      amount: amountInPaise,
      currency: "INR",
      receipt: receiptId,
      notes: {
        hallTicket: hallTicket.toUpperCase(),
        paymentId: paymentId,
        description: `BITS PAY - Fee Payment Retry #${currentRetryCount + 1}`,
        feeAllocations: JSON.stringify(validation.validatedAllocations),
        originalOrderId: originalOrderId,
        retryCount: currentRetryCount + 1,
        app_callback_success: `${process.env.FRONTEND_URL}/payment-success`,
        app_callback_failure: `${process.env.FRONTEND_URL}/payment-failure`,
      },
    };

    logger.info("Creating Razorpay retry order", {
      amount: orderOptions.amount,
      currency: orderOptions.currency,
      receipt: orderOptions.receipt,
      retryCount: currentRetryCount + 1,
      originalOrderId: originalOrderId,
    });

    const razorpayOrder = await razorpay.orders.create(orderOptions);
    logger.info("Razorpay retry order created successfully", {
      orderId: razorpayOrder.id,
      originalOrderId: originalOrderId,
      retryCount: currentRetryCount + 1,
    });

    // Store new order details
    global.pendingOrders.set(razorpayOrder.id, {
      orderId: razorpayOrder.id,
      paymentId,
      hallTicket: hallTicket.toUpperCase(),
      feeAllocations: validation.validatedAllocations,
      totalAmount,
      status: "created",
      createdAt: new Date(),
      originalOrderId: originalOrderId,
      retryCount: currentRetryCount + 1,
      isRetry: true,
    });

    // Update retry count in original order/transaction
    if (originalOrder && global.pendingOrders.has(originalOrderId)) {
      originalOrder.retryCount = currentRetryCount + 1;
    }

    if (failedTransaction) {
      failedTransaction.retryCount = currentRetryCount + 1;
      failedTransaction.lastRetryAt = new Date();
    }

    logger.info("Payment retry order created successfully", {
      originalOrderId: originalOrderId,
      newOrderId: razorpayOrder.id,
      retryCount: currentRetryCount + 1,
      hallTicket: hallTicket,
    });

    res.json({
      success: true,
      orderId: razorpayOrder.id,
      paymentId,
      amount: totalAmount,
      currency: "INR",
      receipt: receiptId,
      razorpayKeyId: razorpayConfig.key_id,
      retryCount: currentRetryCount + 1,
      originalOrderId: originalOrderId,
      notes: {
        hallTicket,
        description: `BITS PAY - Fee Payment Retry #${currentRetryCount + 1}`,
      },
    });
  } catch (error) {
    logger.error("Payment retry error", {
      error: error.message,
      stack: error.stack,
      correlationId: req.correlationId,
      userId: req.user?.id,
    });

    res.status(500).json({
      success: false,
      message: "Failed to create retry payment order",
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

// Get order details endpoint (for retry functionality)
router.get("/order-details/:orderId", verifyToken, async (req, res) => {
  try {
    const { orderId } = req.params;

    // Check pending orders first
    global.pendingOrders = global.pendingOrders || new Map();
    const pendingOrder = global.pendingOrders.get(orderId);

    if (pendingOrder) {
      return res.json({
        success: true,
        data: {
          orderId: pendingOrder.orderId,
          amount: pendingOrder.totalAmount,
          allocations: pendingOrder.feeAllocations,
          status: pendingOrder.status,
          retryCount: pendingOrder.retryCount || 0,
          createdAt: pendingOrder.createdAt,
        },
      });
    }

    // Check failed transactions
    global.failedTransactions = global.failedTransactions || [];
    const failedTransaction = global.failedTransactions.find(
      (tx) => tx.orderId === orderId
    );

    if (failedTransaction) {
      return res.json({
        success: true,
        data: {
          orderId: failedTransaction.orderId,
          amount: failedTransaction.amount,
          allocations: failedTransaction.allocations,
          status: 'failed',
          retryCount: failedTransaction.retryCount || 0,
          canRetry: failedTransaction.canRetry,
          errorCode: failedTransaction.errorCode,
          errorCategory: failedTransaction.errorCategory,
          userFriendlyMessage: failedTransaction.userFriendlyMessage,
          createdAt: failedTransaction.createdAt,
          failedAt: failedTransaction.failedAt,
        },
      });
    }

    // Check completed transactions
    global.completedTransactions = global.completedTransactions || [];
    const completedTransaction = global.completedTransactions.find(
      (tx) => tx.orderId === orderId
    );

    if (completedTransaction) {
      return res.json({
        success: true,
        data: {
          orderId: completedTransaction.orderId,
          amount: completedTransaction.amount,
          allocations: completedTransaction.allocations,
          status: 'completed',
          retryCount: 0,
          createdAt: completedTransaction.createdAt,
          completedAt: completedTransaction.completedAt,
        },
      });
    }

    // Order not found
    res.status(404).json({
      success: false,
      message: "Order not found",
    });
  } catch (error) {
    logger.error("Get order details error", {
      error: error.message,
      orderId: req.params.orderId,
    });

    res.status(500).json({
      success: false,
      message: "Failed to get order details",
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

// Check payment status endpoint - for Flutter app to poll payment status
router.get('/status/:orderId', verifyToken, async (req, res) => {
  try {
    const { orderId } = req.params;

    logger.info("Payment status check requested", {
      orderId,
      userId: req.user?.id
    });

    // Check pending orders first
    global.pendingOrders = global.pendingOrders || new Map();
    const orderDetails = global.pendingOrders.get(orderId);

    if (!orderDetails) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
        status: "not_found"
      });
    }

    // Check if order has been processed (success or failure)
    if (orderDetails.status === 'success') {
      return res.json({
        success: true,
        status: 'success',
        paymentId: orderDetails.razorpayPaymentId,
        orderId: orderId,
        amount: orderDetails.totalAmount,
        completedAt: orderDetails.completedAt
      });
    }

    if (orderDetails.status === 'failed') {
      const errorInfo = getErrorMessage(orderDetails.errorCode, orderDetails.failureReason);
      const canRetry = canRetryPayment(orderDetails.errorCode, orderDetails.failureReason, 0);

      return res.json({
        success: false,
        status: 'failed',
        orderId: orderId,
        errorCode: orderDetails.errorCode,
        errorDescription: orderDetails.failureReason,
        userFriendlyMessage: errorInfo.message,
        errorCategory: errorInfo.category,
        actionText: errorInfo.actionText,
        canRetry: canRetry,
        failedAt: orderDetails.failedAt
      });
    }

    // Try to get status from Razorpay if still pending
    try {
      const razorpayOrder = await razorpay.orders.fetch(orderId);

      if (razorpayOrder.status === 'paid') {
        // Order is paid but not yet processed by webhook
        return res.json({
          success: true,
          status: 'processing',
          message: 'Payment successful, processing transaction...'
        });
      }

      if (razorpayOrder.status === 'attempted') {
        // Payment was attempted but may have failed
        return res.json({
          success: false,
          status: 'attempted',
          message: 'Payment was attempted but not completed. Please try again.'
        });
      }

      // Order is still pending
      return res.json({
        success: true,
        status: 'pending',
        message: 'Payment is still in progress...'
      });

    } catch (razorpayError) {
      logger.error("Error fetching order from Razorpay", {
        orderId,
        error: razorpayError.message
      });

      // If we can't fetch from Razorpay, assume still pending
      return res.json({
        success: true,
        status: 'pending',
        message: 'Payment status check in progress...'
      });
    }

  } catch (error) {
    logger.error("Payment status check error", {
      error: error.message,
      orderId: req.params.orderId,
    });

    res.status(500).json({
      success: false,
      message: "Failed to check payment status",
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

// Payment callback endpoint - handles Razorpay redirects for both success and failure
router.get('/callback', async (req, res) => {
  try {
    logger.info("Payment callback received", {
      query: req.query,
      headers: req.headers,
    });

    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      error
    } = req.query;

    // Get order details
    global.pendingOrders = global.pendingOrders || new Map();
    const orderDetails = global.pendingOrders.get(razorpay_order_id);

    if (!orderDetails) {
      logger.error("Order not found in callback", { orderId: razorpay_order_id });
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3001'}/payment-failure?order_id=${razorpay_order_id}&reason=${encodeURIComponent('Order not found')}&code=ORDER_NOT_FOUND&category=system&can_retry=false`);
    }

    // Success case - payment completed successfully
    if (razorpay_payment_id && razorpay_signature) {
      try {
        // Verify payment signature
        const crypto = require("crypto");
        const body = razorpay_order_id + "|" + razorpay_payment_id;
        const expectedSignature = crypto
          .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "3f8O3TT8ittAyqvjYYDoMMoM")
          .update(body.toString())
          .digest("hex");

        const isSignatureValid = expectedSignature === razorpay_signature;

        if (isSignatureValid) {
          logger.info("Payment callback success - signature verified", {
            paymentId: razorpay_payment_id,
            orderId: razorpay_order_id
          });

          // Update order status
          orderDetails.status = 'success';
          orderDetails.razorpayPaymentId = razorpay_payment_id;
          orderDetails.completedAt = new Date();

          // Redirect to success page
          return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3001'}/payment-success?payment_id=${razorpay_payment_id}&order_id=${razorpay_order_id}`);
        } else {
          logger.error("Payment callback - signature verification failed", {
            paymentId: razorpay_payment_id,
            orderId: razorpay_order_id
          });

          // Treat as failure due to signature mismatch
          const errorInfo = getErrorMessage('AUTHENTICATION_ERROR', 'Payment signature verification failed');
          return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3001'}/payment-failure?order_id=${razorpay_order_id}&reason=${encodeURIComponent(errorInfo.message)}&code=AUTHENTICATION_ERROR&category=${errorInfo.category}&can_retry=${errorInfo.retryable}&action=${encodeURIComponent(errorInfo.actionText)}`);
        }
      } catch (signatureError) {
        logger.error("Error verifying payment signature in callback", signatureError);
        const errorInfo = getErrorMessage('SERVER_ERROR', 'Payment verification failed');
        return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3001'}/payment-failure?order_id=${razorpay_order_id}&reason=${encodeURIComponent(errorInfo.message)}&code=SERVER_ERROR&category=${errorInfo.category}&can_retry=${errorInfo.retryable}&action=${encodeURIComponent(errorInfo.actionText)}`);
      }
    }

    // Failure case - payment failed or was cancelled
    let errorCode = 'PAYMENT_FAILED';
    let errorDescription = 'Payment could not be completed';
    let errorCategory = 'generic';

    // Check if this was a user cancellation (no payment attempt made)
    if (!razorpay_payment_id && !error) {
      errorCode = 'PAYMENT_CANCELLED';
      errorDescription = 'Payment was cancelled by user';
      logger.info("Detected user cancellation", { orderId: razorpay_order_id });
    } else if (error) {
      // Extract error information from query parameters
      logger.info("Processing error parameter", { error, type: typeof error });
      try {
        const errorObj = typeof error === 'string' ? JSON.parse(error) : error;
        errorCode = errorObj.code || errorObj.reason || 'PAYMENT_FAILED';
        errorDescription = errorObj.description || errorObj.message || 'Payment failed';
        logger.info("Parsed error object", { errorCode, errorDescription, errorObj });
      } catch (parseError) {
        // If error is not JSON, use it as description
        errorDescription = error.toString();
        logger.warn("Error parsing failed, using as string", { error, parseError: parseError.message });
      }
    }

    // Get user-friendly error information
    const errorInfo = getErrorMessage(errorCode, errorDescription);
    const canRetry = canRetryPayment(errorCode, errorDescription, 0);

    logger.warn("Payment callback failure", {
      orderId: razorpay_order_id,
      errorCode,
      errorDescription,
      canRetry
    });

    // Update order status to failed
    orderDetails.status = 'failed';
    orderDetails.errorCode = errorCode;
    orderDetails.failureReason = errorDescription;
    orderDetails.failedAt = new Date();

    // For actual payment failures (not cancellations), create a failed transaction record
    if (errorCode !== 'PAYMENT_CANCELLED') {
      const failedTransaction = {
        paymentId: orderDetails.paymentId,
        razorpayPaymentId: null,
        orderId: razorpay_order_id,
        hallTicket: orderDetails.hallTicket,
        method: null,
        amount: orderDetails.totalAmount,
        allocations: orderDetails.feeAllocations,
        status: "failed",
        source: "callback",
        errorCode: errorCode,
        errorDescription: errorDescription,
        userFriendlyMessage: errorInfo.message,
        errorCategory: errorInfo.category,
        actionText: errorInfo.actionText,
        canRetry: canRetry,
        retryCount: 0,
        createdAt: orderDetails.createdAt,
        failedAt: new Date(),
      };

      // Store failed transaction in Firebase
      try {
        const firebaseId = await FirebaseService.saveTransaction(failedTransaction);
        failedTransaction.firebaseId = firebaseId;

        logger.info("Failed transaction saved to Firebase via callback", {
          orderId: razorpay_order_id,
          firebaseId,
          canRetry: canRetry
        });
      } catch (firebaseError) {
        logger.error("Failed to save failed transaction to Firebase via callback", {
          orderId: razorpay_order_id,
          error: firebaseError.message,
        });
      }

      // Store failed transaction in memory as fallback
      global.failedTransactions = global.failedTransactions || [];
      global.failedTransactions.push(failedTransaction);
    }

    // Redirect to failure page with error details
    const failureUrl = `${process.env.FRONTEND_URL || 'http://localhost:3001'}/payment-failure?order_id=${razorpay_order_id}&reason=${encodeURIComponent(errorInfo.message)}&code=${errorCode}&category=${errorInfo.category}&can_retry=${canRetry}&action=${encodeURIComponent(errorInfo.actionText)}`;

    logger.info("Redirecting to failure page", { url: failureUrl });
    return res.redirect(failureUrl);

  } catch (error) {
    logger.error("Error in payment callback handler", error);

    // Fallback redirect to generic failure page
    const fallbackUrl = `${process.env.FRONTEND_URL || 'http://localhost:3001'}/payment-failure?reason=${encodeURIComponent('An unexpected error occurred')}&code=SERVER_ERROR&category=server&can_retry=true&action=${encodeURIComponent('Try again or contact support')}`;
    return res.redirect(fallbackUrl);
  }
});

module.exports = router;
