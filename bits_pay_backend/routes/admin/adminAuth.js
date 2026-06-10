// Admin Authentication Routes
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();
const adminConfig = require('../../config/admin');
const { verifyAdminToken } = require('../../middleware/admin/adminAuth');

// Admin Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // For now, use default admin credentials
    // In production, this should check against database
    const defaultAdmin = adminConfig.defaultAdmin;
    
    if (username !== defaultAdmin.username) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password (in production, compare with hashed password)
    if (password !== defaultAdmin.password) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        adminId: 'admin_001',
        username: defaultAdmin.username,
        email: defaultAdmin.email,
        role: defaultAdmin.role,
        type: 'admin'
      },
      adminConfig.adminJwtSecret,
      { expiresIn: adminConfig.adminJwtExpiry }
    );

    // Return success response
    res.json({
      success: true,
      message: 'Login successful',
      token,
      admin: {
        adminId: 'admin_001',
        username: defaultAdmin.username,
        email: defaultAdmin.email,
        fullName: defaultAdmin.fullName,
        role: defaultAdmin.role
      }
    });

  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin Logout
router.post('/logout', verifyAdminToken, (req, res) => {
  // In a real implementation, you might want to blacklist the token
  res.json({
    success: true,
    message: 'Logout successful'
  });
});

// Get Admin Profile
router.get('/profile', verifyAdminToken, (req, res) => {
  res.json({
    success: true,
    admin: {
      adminId: req.admin.adminId,
      username: req.admin.username,
      email: req.admin.email,
      role: req.admin.role
    }
  });
});

// Validate Token (for checking if token is still valid)
router.get('/validate', verifyAdminToken, (req, res) => {
  // If we reach here, the token is valid (middleware passed)
  res.json({
    success: true,
    message: 'Token is valid',
    admin: {
      adminId: req.admin.adminId,
      username: req.admin.username,
      email: req.admin.email,
      role: req.admin.role
    }
  });
});

module.exports = router;