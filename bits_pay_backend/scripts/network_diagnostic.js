#!/usr/bin/env node

const os = require('os');
const { exec } = require('child_process');

console.log('🔍 BITS PAY Network Diagnostic Tool');
console.log('=====================================\n');

// Get network interfaces
function getNetworkInterfaces() {
    const interfaces = os.networkInterfaces();
    const results = [];
    
    for (const [name, addresses] of Object.entries(interfaces)) {
        for (const addr of addresses) {
            if (addr.family === 'IPv4' && !addr.internal) {
                results.push({
                    interface: name,
                    address: addr.address,
                    netmask: addr.netmask,
                    mac: addr.mac
                });
            }
        }
    }
    
    return results;
}

// Test if port is available
function testPort(port) {
    return new Promise((resolve) => {
        const net = require('net');
        const server = net.createServer();
        
        server.listen(port, () => {
            server.once('close', () => resolve(true));
            server.close();
        });
        
        server.on('error', () => resolve(false));
    });
}

// Main diagnostic function
async function runDiagnostic() {
    console.log('📱 Current Network Configuration:');
    console.log('================================');
    
    const interfaces = getNetworkInterfaces();
    
    if (interfaces.length === 0) {
        console.log('❌ No network interfaces found!');
        return;
    }
    
    interfaces.forEach((iface, index) => {
        console.log(`${index + 1}. ${iface.interface}`);
        console.log(`   IP Address: ${iface.address}`);
        console.log(`   Network: ${iface.address.substring(0, iface.address.lastIndexOf('.'))}.x`);
        console.log(`   MAC: ${iface.mac}`);
        console.log('');
    });
    
    // Test port availability
    console.log('🔌 Port Availability:');
    console.log('====================');
    const port = 3000;
    const isPortAvailable = await testPort(port);
    console.log(`Port ${port}: ${isPortAvailable ? '✅ Available' : '❌ In use'}`);
    console.log('');
    
    // Show recommended server commands
    console.log('🚀 Recommended Server Commands:');
    console.log('==============================');
    
    interfaces.forEach((iface, index) => {
        const networkBase = iface.address.substring(0, iface.address.lastIndexOf('.'));
        console.log(`${index + 1}. For ${iface.interface} (${iface.address}):`);
        console.log(`   cd bits_pay_backend`);
        console.log(`   npm start`);
        console.log(`   Server will be available at: http://${iface.address}:${port}`);
        console.log(`   Network range: ${networkBase}.1 - ${networkBase}.254`);
        console.log('');
    });
    
    // Show Flutter app configuration
    console.log('📱 Flutter App Configuration:');
    console.log('============================');
    console.log('In your Flutter app:');
    console.log('1. Go to Network Settings');
    console.log('2. Tap "Discover Server" to auto-find');
    console.log('3. Or manually enter one of these IPs:');
    
    interfaces.forEach((iface, index) => {
        console.log(`   ${index + 1}. ${iface.address}`);
    });
    
    console.log('');
    console.log('🔧 Troubleshooting Tips:');
    console.log('=======================');
    console.log('• Make sure your phone and computer are on the same WiFi');
    console.log('• Check Windows Firewall is not blocking port 3000');
    console.log('• Try disabling antivirus temporarily');
    console.log('• Restart your router if connection issues persist');
    console.log('• Use "ipconfig" (Windows) or "ifconfig" (Mac/Linux) to verify IPs');
}

// Run the diagnostic
runDiagnostic().catch(console.error);