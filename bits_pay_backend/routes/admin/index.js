// Main Admin Router
const express = require('express');
const router = express.Router();

// Import admin route modules
const adminAuthRoutes = require('./adminAuth');
const dashboardRoutes = require('./dashboard');
// Import additional admin route modules
const paymentsRoutes = require('./payments');
const settlementsRoutes = require('./settlements');
const studentsRoutes = require('./students');
const queuesRoutes = require('./queues');
const reportsRoutes = require('./reports');
const scheduledReportsRoutes = require('./scheduledReports');
// TODO: Add other admin routes as they are created
// const transactionsRoutes = require('./transactions');
// const feesRoutes = require('./fees');
// const notificationsRoutes = require('./notifications');
// const settingsRoutes = require('./settings');

// Mount admin routes
router.use('/auth', adminAuthRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/payments', paymentsRoutes);
router.use('/settlements', settlementsRoutes);
router.use('/students', studentsRoutes);
router.use('/queues', queuesRoutes);
router.use('/reports', reportsRoutes);
router.use('/scheduled-reports', scheduledReportsRoutes);

// TODO: Mount other admin routes
// router.use('/transactions', transactionsRoutes);
// router.use('/fees', feesRoutes);
// router.use('/notifications', notificationsRoutes);
// router.use('/settings', settingsRoutes);

// Admin API health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Admin API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

module.exports = router;