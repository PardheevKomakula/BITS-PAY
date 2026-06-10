// BITS PAY Backend Configuration
module.exports = {
  // Server Configuration
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'bits_pay_secret_key_2024_development',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  },

  // Nodemailer Configuration (for OTP via Gmail)
  nodemailer: {
    emailUser: process.env.EMAIL_USER,
    emailPass: process.env.EMAIL_PASS
  },

  // Email Configuration (Legacy - for fallback)
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: process.env.EMAIL_PORT || 587,
    user: process.env.EMAIL_USER || 'fees@bitswgl.ac.in',
    pass: process.env.EMAIL_PASS || 'your_app_password_here'
  },

  // Razorpay Configuration
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_your_key_id',
    keySecret: process.env.RAZORPAY_KEY_SECRET || 'your_key_secret'
  },

  // CORS Configuration
  cors: {
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:8080',
      'http://127.0.0.1:8080'
    ],
    credentials: true
  },

  // Queue Configuration
  queue: {
    processingRate: 10, // tickets per minute
    maxQueueSize: 500
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info'
  }
};
