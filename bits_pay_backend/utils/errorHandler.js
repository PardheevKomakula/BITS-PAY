const logger = require('./logger');

class ErrorHandler {
  static categorize(error) {
    // Network and connectivity errors
    if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT' || error.code === 'ENOTFOUND') {
      return {
        category: 'network',
        retryable: true,
        userMessage: 'Connection issue. Please check your internet connection and try again.',
        technicalMessage: error.message,
        errorCode: 'NETWORK_ERROR',
        httpStatus: 503
      };
    }

    // Database errors
    if (error.code === 'ECONNRESET' || error.message?.includes('firestore') || error.message?.includes('database')) {
      return {
        category: 'database',
        retryable: true,
        userMessage: 'Database temporarily unavailable. Please try again in a moment.',
        technicalMessage: error.message,
        errorCode: 'DATABASE_ERROR',
        httpStatus: 503
      };
    }

    // Payment gateway errors
    if (error.message?.includes('razorpay') || error.message?.includes('payment')) {
      return {
        category: 'payment_gateway',
        retryable: true,
        userMessage: 'Payment gateway issue. Please try again or use a different payment method.',
        technicalMessage: error.message,
        errorCode: 'GATEWAY_ERROR',
        httpStatus: 502
      };
    }

    // Validation errors
    if (error.name === 'ValidationError' || error.message?.includes('validation')) {
      return {
        category: 'validation',
        retryable: false,
        userMessage: 'Please check your information and try again.',
        technicalMessage: error.message,
        errorCode: 'VALIDATION_ERROR',
        httpStatus: 400
      };
    }

    // Authentication errors
    if (error.name === 'UnauthorizedError' || error.message?.includes('unauthorized') || error.message?.includes('token')) {
      return {
        category: 'authentication',
        retryable: false,
        userMessage: 'Authentication failed. Please login again.',
        technicalMessage: error.message,
        errorCode: 'AUTH_ERROR',
        httpStatus: 401
      };
    }

    // Rate limiting errors
    if (error.message?.includes('rate limit') || error.message?.includes('too many requests')) {
      return {
        category: 'rate_limit',
        retryable: true,
        userMessage: 'Too many requests. Please wait a moment and try again.',
        technicalMessage: error.message,
        errorCode: 'RATE_LIMIT_ERROR',
        httpStatus: 429
      };
    }

    // File/Resource not found
    if (error.code === 'ENOENT' || error.message?.includes('not found')) {
      return {
        category: 'not_found',
        retryable: false,
        userMessage: 'Requested resource not found.',
        technicalMessage: error.message,
        errorCode: 'NOT_FOUND_ERROR',
        httpStatus: 404
      };
    }

    // Default fallback
    return {
      category: 'unknown',
      retryable: true,
      userMessage: 'Something went wrong. Please try again.',
      technicalMessage: error.message,
      errorCode: 'UNKNOWN_ERROR',
      httpStatus: 500
    };
  }

  static handleError(error, req, res, context = 'Unknown') {
    const categorizedError = this.categorize(error);
    
    // Log with proper structure
    logger.error(`${context} failed`, {
      category: categorizedError.category,
      retryable: categorizedError.retryable,
      errorCode: categorizedError.errorCode,
      technicalMessage: categorizedError.technicalMessage,
      userId: req.user?.id,
      correlationId: req.correlationId,
      url: req.url,
      method: req.method,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
      stack: error.stack
    });

    // Return user-friendly response
    res.status(categorizedError.httpStatus).json({
      success: false,
      message: categorizedError.userMessage,
      errorCode: categorizedError.errorCode,
      retryable: categorizedError.retryable,
      correlationId: req.correlationId,
      timestamp: new Date().toISOString()
    });
  }

  static createPaymentError(errorCode, errorDescription, retryCount = 0) {
    const errorInfo = this.getPaymentErrorInfo(errorCode, errorDescription);
    
    return {
      category: errorInfo.category,
      retryable: this.canRetryPayment(errorCode, errorDescription, retryCount),
      userMessage: errorInfo.message,
      actionText: errorInfo.actionText,
      errorCode: errorCode,
      errorDescription: errorDescription,
      retryCount: retryCount
    };
  }

  static getPaymentErrorInfo(errorCode, errorDescription) {
    // Payment-specific error mapping
    const errorMappings = {
      'BAD_REQUEST_ERROR': {
        message: 'Invalid payment details. Please check your information and try again.',
        category: 'validation',
        actionText: 'Verify your payment details and try again'
      },
      'CARD_DECLINED': {
        message: 'Your card was declined. Please try a different card or payment method.',
        category: 'card',
        actionText: 'Use a different card or payment method'
      },
      'INSUFFICIENT_FUNDS': {
        message: 'Insufficient funds in your account. Please try a different payment method.',
        category: 'funds',
        actionText: 'Add funds to your account or use a different payment method'
      },
      'NETWORK_ERROR': {
        message: 'Network connection issue. Please check your internet connection and try again.',
        category: 'network',
        actionText: 'Check your internet connection and retry'
      }
    };

    return errorMappings[errorCode] || {
      message: 'Payment could not be processed. Please try again.',
      category: 'generic',
      actionText: 'Try again or use a different payment method'
    };
  }

  static canRetryPayment(errorCode, errorDescription, retryCount = 0) {
    // Don't allow more than 3 retry attempts
    if (retryCount >= 3) return false;

    // Non-retryable error codes
    const nonRetryableErrors = [
      'CARD_DECLINED',
      'INSUFFICIENT_FUNDS',
      'CARD_EXPIRED',
      'INVALID_CARD',
      'AUTHENTICATION_FAILED'
    ];

    if (nonRetryableErrors.includes(errorCode)) return false;

    // Check error description for non-retryable patterns
    if (errorDescription) {
      const description = errorDescription.toLowerCase();
      const nonRetryablePatterns = [
        'insufficient',
        'declined by bank',
        'card blocked',
        'expired',
        'invalid card',
        'authentication failed'
      ];

      for (const pattern of nonRetryablePatterns) {
        if (description.includes(pattern)) return false;
      }
    }

    return true;
  }
}

module.exports = ErrorHandler;