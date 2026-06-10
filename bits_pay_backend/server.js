const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const logger = require("./utils/logger");

// Create correlation ID utility
const createCorrelationId = () => {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
  );
};

const authRoutes = require("./routes/auth");
const paymentRoutes = require("./routes/payments");
const queueRoutes = require("./routes/queue");
const studentRoutes = require("./routes/students");
const firebaseRoutes = require("./routes/firebase");
const adminRoutes = require("./routes/admin"); // Admin routes
const networkRoutes = require("./routes/network"); // Network diagnostics
const discoveryService = require("./services/discoveryService"); // UDP Discovery

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Compression middleware
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: "Too many requests from this IP, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/", limiter);

// Stricter rate limiting for payment endpoints
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 payment requests per 15 minutes
  message: {
    success: false,
    message: "Too many payment requests, please try again later.",
  },
});

// CORS configuration - Allow Flutter mobile app connections and admin dashboard
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",")
  : [
    "http://localhost:3000",
    "http://localhost:3001", // Admin dashboard
    "http://192.168.1.8:3000",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001", // Admin dashboard
    // Allow Flutter mobile app from any local network IP
    /^http:\/\/192\.168\.\d+\.\d+:\d+$/,
    /^http:\/\/10\.\d+\.\d+\.\d+:\d+$/,
    /^http:\/\/172\.(1[6-9]|2\d|3[01])\.\d+\.\d+:\d+$/,
  ];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, etc.)
      if (!origin) return callback(null, true);

      // For development, allow localhost on any port
      if (origin && origin.includes("localhost")) {
        console.log(`✅ CORS allowed localhost origin: ${origin}`);
        return callback(null, true);
      }

      // Check if origin matches any allowed pattern
      const isAllowed = corsOrigins.some((allowedOrigin) => {
        if (typeof allowedOrigin === "string") {
          return origin === allowedOrigin;
        } else if (allowedOrigin instanceof RegExp) {
          return allowedOrigin.test(origin);
        }
        return false;
      });

      if (isAllowed) {
        callback(null, true);
      } else {
        console.log(`🚫 CORS blocked origin: ${origin}`);
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "User-Agent",
    ],
  })
);

// Request correlation ID middleware
app.use((req, res, next) => {
  req.correlationId = createCorrelationId();
  res.setHeader("X-Correlation-ID", req.correlationId);
  next();
});

// Logging middleware
app.use(
  morgan("combined", {
    stream: {
      write: (message) => logger.info(message.trim(), { type: "http" }),
    },
  })
);

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    message: "BITS PAY API Server is running",
    timestamp: new Date().toISOString(),
    version: "1.0.0",
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/payments", paymentRoutes); // Remove blanket payment limiter
app.use("/api/queue", queueRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/firebase", firebaseRoutes);
app.use("/api/admin", adminRoutes); // Admin API routes
app.use("/api/network", networkRoutes); // Network diagnostics

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
    path: req.originalUrl,
  });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error("Unhandled error", {
    error: err.message,
    stack: err.stack,
    correlationId: req.correlationId,
    url: req.url,
    method: req.method,
    ip: req.ip,
  });

  res.status(500).json({
    success: false,
    message: "Internal server error",
    correlationId: req.correlationId,
    error:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Something went wrong",
  });
});

app.listen(PORT, "0.0.0.0", async () => {
  // Log network information for easier Flutter app configuration
  const os = require('os');
  const networkInterfaces = os.networkInterfaces();
  const serverIPs = [];

  Object.keys(networkInterfaces).forEach(interfaceName => {
    const interfaces = networkInterfaces[interfaceName];
    interfaces.forEach(interface => {
      if (interface.family === 'IPv4' && !interface.internal) {
        serverIPs.push(interface.address);
      }
    });
  });

  logger.info("BITS PAY API Server started", {
    port: PORT,
    environment: process.env.NODE_ENV,
    accessibleIPs: serverIPs,
    accessibleURLs: serverIPs.map(ip => `http://${ip}:${PORT}`),
    timestamp: new Date().toISOString(),
  });

  // Console output for easy Flutter configuration
  console.log('\n🚀 BITS PAY SERVER READY!');
  console.log('📱 Flutter App Configuration:');
  serverIPs.forEach(ip => {
    console.log(`   API Base URL: http://${ip}:${PORT}/api`);
    console.log(`   Health URL: http://${ip}:${PORT}/health`);
  });
  console.log(`\n🔧 Network Diagnostics: http://localhost:${PORT}/api/network/info`);
  console.log(`⚡ Fast Ping: http://localhost:${PORT}/api/network/ping`);
  console.log('');

  // Initialize scheduled reports service
  try {
    const scheduledReportsService = require("./services/scheduledReports");
    const firebaseService = require("./services/firebaseService");

    // Load existing scheduled reports from database and schedule them
    const schedulesQuery = await firebaseService.db
      .collection("scheduledReports")
      .where("enabled", "==", true)
      .get();

    schedulesQuery.forEach((doc) => {
      const scheduleConfig = {
        id: doc.id,
        ...doc.data(),
      };
      scheduledReportsService.scheduleReport(scheduleConfig);
    });

    logger.info("Scheduled reports service initialized", {
      scheduledJobs: scheduledReportsService.getScheduledJobs().length,
    });
  } catch (error) {
    logger.error("Failed to initialize scheduled reports service", {
      error: error.message,
    });
  }

  console.log(`🚀 BITS PAY API Server running on port ${PORT}`);
  console.log(`📱 Health check: http://localhost:${PORT}/health`);
  console.log(`📱 Mobile access: http://192.168.1.8:${PORT}/health`);
  console.log(`🔐 Auth endpoints: http://localhost:${PORT}/api/auth/*`);
  console.log(`💳 Payment endpoints: http://localhost:${PORT}/api/payments/*`);
  console.log(`⏳ Queue endpoints: http://localhost:${PORT}/api/queue/*`);
  console.log(`👨‍🎓 Student endpoints: http://localhost:${PORT}/api/students/*`);
  console.log(`🔥 Firebase endpoints: http://localhost:${PORT}/api/firebase/*`);
  console.log(`\n🔗 Flutter App Configuration:`);
  console.log(`   API Base URL: http://192.168.1.8:${PORT}/api`);
  console.log(`   Health URL: http://192.168.1.8:${PORT}/health`);

  // Start UDP Discovery Service
  discoveryService.start();
});

module.exports = app;
