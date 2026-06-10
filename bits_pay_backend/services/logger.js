const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');

// Create logs directory if it doesn't exist
const fs = require('fs');
const logDir = 'logs';
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir);
}

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    return JSON.stringify({
      timestamp,
      level,
      message,
      ...meta
    });
  })
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'bits-pay-backend' },
  transports: [
    // Console transport for development
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
          return `${timestamp} [${level}]: ${message} ${metaStr}`;
        })
      )
    }),

    // File transport for all logs
    new DailyRotateFile({
      filename: path.join(logDir, 'application-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      format: logFormat
    }),

    // Separate file for errors
    new DailyRotateFile({
      filename: path.join(logDir, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat
    }),

    // Payment-specific logs
    new DailyRotateFile({
      filename: path.join(logDir, 'payments-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '90d', // Keep payment logs longer for audit
      format: logFormat,
      level: 'info'
    })
  ]
});

// Create payment-specific logger
const paymentLogger = winston.createLogger({
  level: 'info',
  format: logFormat,
  defaultMeta: { service: 'bits-pay-payments' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          return `💰 ${timestamp} [${level}]: ${message} ${JSON.stringify(meta)}`;
        })
      )
    }),
    new DailyRotateFile({
      filename: path.join(logDir, 'payments-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '90d',
      format: logFormat
    })
  ]
});

// Helper functions for structured logging
const createCorrelationId = () => {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

const maskSensitiveData = (data) => {
  const sensitiveFields = ['password', 'secret', 'key', 'token', 'signature'];
  const masked = { ...data };
  
  for (const field of sensitiveFields) {
    if (masked[field]) {
      masked[field] = '***MASKED***';
    }
  }
  
  return masked;
};

// Export loggers and utilities
module.exports = {
  logger,
  paymentLogger,
  createCorrelationId,
  maskSensitiveData,
  
  // Convenience methods
  info: (message, meta = {}) => logger.info(message, maskSensitiveData(meta)),
  error: (message, meta = {}) => logger.error(message, maskSensitiveData(meta)),
  warn: (message, meta = {}) => logger.warn(message, maskSensitiveData(meta)),
  debug: (message, meta = {}) => logger.debug(message, maskSensitiveData(meta)),
  
  // Payment-specific logging
  paymentInfo: (message, meta = {}) => paymentLogger.info(message, maskSensitiveData(meta)),
  paymentError: (message, meta = {}) => paymentLogger.error(message, maskSensitiveData(meta))
};