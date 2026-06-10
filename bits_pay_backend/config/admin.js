// BITS PAY Admin Configuration
module.exports = {
  // JWT Configuration for Admin
  adminJwtSecret: process.env.ADMIN_JWT_SECRET || 'admin_secret_key_change_in_production',
  adminJwtExpiry: '24h',
  
  // Default Admin Credentials (Change in production)
  defaultAdmin: {
    username: 'admin',
    email: 'bitspay.c3@gmail.com',
    password: 'Admin@123', // Will be hashed
    role: 'super_admin',
    fullName: 'System Administrator'
  },
  
  // Admin Roles and Permissions
  adminRoles: {
    SUPER_ADMIN: 'super_admin',
    ADMIN: 'admin',
    VIEWER: 'viewer'
  },
  
  // Admin Dashboard Settings
  dashboard: {
    itemsPerPage: 20,
    maxExportRecords: 10000,
    sessionTimeout: 24 * 60 * 60 * 1000, // 24 hours
    refreshInterval: 30000 // 30 seconds
  },
  
  // Admin Ports
  ports: {
    development: 3001,
    production: 80
  },
  
  // Security Settings
  security: {
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
    passwordMinLength: 8,
    requireStrongPassword: true
  }
};