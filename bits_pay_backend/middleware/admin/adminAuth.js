// Admin Authentication Middleware
const jwt = require('jsonwebtoken');
const adminConfig = require('../../config/admin');

// Verify admin JWT token
const verifyAdminToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    
    const decoded = jwt.verify(token, adminConfig.adminJwtSecret);
    
    // Check if it's an admin token
    if (decoded.type !== 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Access denied. Invalid token type.'
      });
    }

    req.admin = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Invalid token.'
    });
  }
};

// Check admin role
const requireAdminRole = (requiredRole) => {
  return (req, res, next) => {
    const adminRole = req.admin?.role;
    
    const roleHierarchy = {
      'viewer': 1,
      'admin': 2,
      'super_admin': 3
    };
    
    const adminRoleLevel = roleHierarchy[adminRole] || 0;
    const requiredRoleLevel = roleHierarchy[requiredRole] || 0;
    
    if (adminRoleLevel < requiredRoleLevel) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.'
      });
    }
    
    next();
  };
};

module.exports = {
  verifyAdminToken,
  requireAdminRole
};