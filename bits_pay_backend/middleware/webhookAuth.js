const PaymentValidator = require('../utils/paymentValidation');
const logger = require('../utils/logger');

/**
 * Middleware to authenticate Razorpay webhooks
 */
const authenticateWebhook = (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    
    if (!signature) {
      logger.warn('Webhook request missing signature header');
      return res.status(400).json({
        success: false,
        message: 'Missing Razorpay signature'
      });
    }
    
    if (!webhookSecret || webhookSecret === 'your_webhook_secret_here') {
      logger.error('Webhook secret not configured properly');
      return res.status(500).json({
        success: false,
        message: 'Webhook configuration error'
      });
    }
    
    // Get raw body for signature verification
    const body = req.rawBody || req.body;
    
    if (!body) {
      logger.warn('Webhook request missing body');
      return res.status(400).json({
        success: false,
        message: 'Missing request body'
      });
    }
    
    // Validate webhook signature
    const isValid = PaymentValidator.validateWebhookSignature(
      body,
      signature,
      webhookSecret
    );
    
    if (!isValid) {
      logger.warn('Invalid webhook signature received', {
        signature: signature.substring(0, 10) + '...',
        bodyLength: body.length
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid webhook signature'
      });
    }
    
    logger.info('Webhook signature validated successfully');
    next();
    
  } catch (error) {
    logger.error('Error in webhook authentication:', error);
    res.status(500).json({
      success: false,
      message: 'Webhook authentication failed'
    });
  }
};

/**
 * Middleware to capture raw body for webhook signature verification
 */
const captureRawBody = (req, res, next) => {
  // If body is already parsed by Express, use it
  if (req.body) {
    req.rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    return next();
  }
  
  // Otherwise, capture raw body
  let data = '';
  
  req.on('data', (chunk) => {
    data += chunk;
  });
  
  req.on('end', () => {
    req.rawBody = data;
    next();
  });
  
  req.on('error', (error) => {
    logger.error('Error reading request body:', error);
    res.status(400).json({
      success: false,
      message: 'Error reading request body'
    });
  });
};

module.exports = {
  authenticateWebhook,
  captureRawBody
};