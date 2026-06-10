// Network Diagnostics Routes for BITS Pay
const express = require('express');
const os = require('os');
const router = express.Router();

// Get server network information
router.get('/info', (req, res) => {
  try {
    const networkInterfaces = os.networkInterfaces();
    const serverIPs = [];
    
    // Extract all IPv4 addresses
    Object.keys(networkInterfaces).forEach(interfaceName => {
      const interfaces = networkInterfaces[interfaceName];
      interfaces.forEach(interface => {
        if (interface.family === 'IPv4' && !interface.internal) {
          serverIPs.push({
            interface: interfaceName,
            ip: interface.address,
            netmask: interface.netmask,
            mac: interface.mac
          });
        }
      });
    });
    
    res.json({
      success: true,
      server: {
        hostname: os.hostname(),
        platform: os.platform(),
        uptime: os.uptime(),
        port: process.env.PORT || 3000
      },
      network: {
        interfaces: serverIPs,
        primaryIP: serverIPs.length > 0 ? serverIPs[0].ip : 'localhost',
        accessibleURLs: serverIPs.map(ip => `http://${ip.ip}:${process.env.PORT || 3000}`)
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to get network information',
      error: error.message
    });
  }
});

// Test connectivity from client
router.post('/test', (req, res) => {
  const clientIP = req.ip || req.connection.remoteAddress;
  const userAgent = req.get('User-Agent');
  
  res.json({
    success: true,
    message: 'Connectivity test successful',
    client: {
      ip: clientIP,
      userAgent: userAgent,
      timestamp: new Date().toISOString()
    },
    server: {
      receivedAt: new Date().toISOString(),
      processingTime: '< 1ms'
    }
  });
});

// Network discovery helper - returns minimal response for speed
router.get('/ping', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: Date.now(),
    server: 'bits-pay'
  });
});

module.exports = router;