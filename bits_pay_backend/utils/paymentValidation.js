const logger = require('./logger');

class PaymentValidator {
  /**
   * Validate payment amount against fee head constraints
   * @param {number} amount - Payment amount
   * @param {Object} feeHead - Fee head object
   * @returns {Object} - Validation result
   */
  static validatePaymentAmount(amount, feeHead) {
    const errors = [];
    
    // Check if amount is a valid number
    if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
      errors.push('Payment amount must be a positive number');
    }
    
    // Check minimum payment amount (₹100)
    if (amount < 100) {
      errors.push('Minimum payment amount is ₹100');
    }
    
    // Check if amount exceeds due balance
    if (amount > feeHead.due) {
      errors.push(`Payment amount (₹${amount}) cannot exceed due amount (₹${feeHead.due})`);
    }
    
    // Check if fee head allows partial payments
    if (feeHead.isFullOnly && amount !== feeHead.due) {
      errors.push(`${feeHead.name} requires full payment of ₹${feeHead.due}`);
    }
    
    return {
      isValid: errors.length === 0,
      errors,
      amount: Math.round(amount * 100) / 100, // Round to 2 decimal places
    };
  }
  
  /**
   * Validate fee allocations array
   * @param {Array} feeAllocations - Array of fee allocations
   * @param {Array} studentFees - Student's fee heads
   * @returns {Object} - Validation result
   */
  static validateFeeAllocations(feeAllocations, studentFees) {
    const errors = [];
    const validatedAllocations = [];
    let totalAmount = 0;
    
    if (!Array.isArray(feeAllocations) || feeAllocations.length === 0) {
      errors.push('At least one fee allocation is required');
      return { isValid: false, errors, validatedAllocations, totalAmount };
    }
    
    for (const allocation of feeAllocations) {
      // Check required fields
      if (!allocation.feeHeadId || typeof allocation.amount !== 'number') {
        errors.push('Each allocation must have feeHeadId and amount');
        continue;
      }
      
      // Find corresponding fee head
      const feeHead = studentFees.find(f => f.id === allocation.feeHeadId);
      if (!feeHead) {
        errors.push(`Invalid fee head: ${allocation.feeHeadId}`);
        continue;
      }
      
      // Validate amount for this fee head
      const validation = this.validatePaymentAmount(allocation.amount, feeHead);
      if (!validation.isValid) {
        errors.push(...validation.errors.map(err => `${feeHead.name}: ${err}`));
        continue;
      }
      
      // Add to validated allocations
      validatedAllocations.push({
        feeHeadId: allocation.feeHeadId,
        feeHeadName: feeHead.name,
        amount: validation.amount,
      });
      
      totalAmount += validation.amount;
    }
    
    return {
      isValid: errors.length === 0,
      errors,
      validatedAllocations,
      totalAmount: Math.round(totalAmount * 100) / 100,
    };
  }
  
  /**
   * Validate Razorpay signature
   * @param {string} orderId - Razorpay order ID
   * @param {string} paymentId - Razorpay payment ID
   * @param {string} signature - Razorpay signature
   * @param {string} secret - Razorpay webhook secret
   * @returns {boolean} - Signature validity
   */
  static validateRazorpaySignature(orderId, paymentId, signature, secret) {
    try {
      const crypto = require('crypto');
      const body = orderId + "|" + paymentId;
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(body.toString())
        .digest('hex');
      
      const isValid = expectedSignature === signature;
      
      logger.info('Razorpay signature validation', {
        orderId,
        paymentId,
        isValid,
        expectedLength: expectedSignature.length,
        receivedLength: signature.length,
      });
      
      return isValid;
    } catch (error) {
      logger.error('Error validating Razorpay signature:', error);
      return false;
    }
  }
  
  /**
   * Validate webhook signature
   * @param {string} body - Request body
   * @param {string} signature - Webhook signature
   * @param {string} secret - Webhook secret
   * @returns {boolean} - Signature validity
   */
  static validateWebhookSignature(body, signature, secret) {
    try {
      const crypto = require('crypto');
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(body)
        .digest('hex');
      
      const isValid = expectedSignature === signature;
      
      logger.info('Webhook signature validation', {
        isValid,
        expectedLength: expectedSignature.length,
        receivedLength: signature.length,
      });
      
      return isValid;
    } catch (error) {
      logger.error('Error validating webhook signature:', error);
      return false;
    }
  }
  
  /**
   * Sanitize payment data for logging
   * @param {Object} data - Payment data
   * @returns {Object} - Sanitized data
   */
  static sanitizeForLogging(data) {
    const sanitized = { ...data };
    
    // Remove sensitive fields
    delete sanitized.razorpay_signature;
    delete sanitized.signature;
    
    // Mask sensitive IDs (show only first and last 4 characters)
    if (sanitized.razorpay_payment_id) {
      const id = sanitized.razorpay_payment_id;
      sanitized.razorpay_payment_id = id.length > 8 
        ? `${id.substring(0, 4)}****${id.substring(id.length - 4)}`
        : '****';
    }
    
    return sanitized;
  }
}

module.exports = PaymentValidator;