const dgram = require('dgram');
const os = require('os');
const logger = require('../utils/logger');

class DiscoveryService {
    constructor() {
        this.socket = dgram.createSocket('udp4');
        this.port = 4444;
        this.isRunning = false;
    }

    start() {
        if (this.isRunning) return;

        this.socket.on('error', (err) => {
            logger.error(`Discovery service error:\n${err.stack}`);
            this.socket.close();
            this.isRunning = false;
        });

        this.socket.on('message', (msg, rinfo) => {
            const message = msg.toString().trim();

            // Only respond to specific discovery requests
            if (message === 'BITS_PAY_DISCOVER') {
                logger.info(`🔍 Discovery request received from ${rinfo.address}:${rinfo.port}`);

                // Get the best IP address to return (prioritizing requester's subnet)
                const serverIP = this.getServerIP(rinfo.address);
                const allIPs = this.getAllIPs();

                // Reply with server info
                const response = JSON.stringify({
                    service: 'BITS_PAY_BACKEND',
                    port: process.env.PORT || 3000,
                    ip: serverIP,
                    ips: allIPs, // Send ALL valid IPs so client can try them all
                    url: `http://${serverIP}:${process.env.PORT || 3000}`
                });

                this.socket.send(response, rinfo.port, rinfo.address, (err) => {
                    if (err) {
                        logger.error('Error sending discovery response:', err);
                    } else {
                        logger.info(`✅ Sent discovery response to ${rinfo.address}: ${response}`);
                    }
                });
            }
        });

        this.socket.on('listening', () => {
            const address = this.socket.address();
            logger.info(`📡 Discovery Service listening on UDP ${address.address}:${address.port}`);
            this.isRunning = true;
        });

        try {
            this.socket.bind(this.port);
        } catch (e) {
            logger.error(`Failed to bind discovery port ${this.port}:`, e);
        }
    }

    // Helper to get the best IP address based on the requester's IP
    getServerIP(requestIP) {
        const interfaces = os.networkInterfaces();
        let bestIP = null;
        let fallbackIP = null;

        // Parse request IP parts
        const reqParts = requestIP ? requestIP.split('.') : null;

        for (const name of Object.keys(interfaces)) {
            for (const iface of interfaces[name]) {
                // Skip internal (localhost) and non-IPv4
                if (iface.family === 'IPv4' && !iface.internal) {
                    const ip = iface.address;
                    const ipParts = ip.split('.');

                    // 🚫 FILTER OUT VIRTUAL ADAPTERS
                    if (ip.startsWith('192.168.56.')) continue; // VirtualBox
                    // Removed 172.22 and 172.17 filters - they can be real networks (hotspot)

                    // ✅ EXACT SUBNET MATCH (First 3 octets)
                    if (reqParts &&
                        ipParts[0] === reqParts[0] &&
                        ipParts[1] === reqParts[1] &&
                        ipParts[2] === reqParts[2]) {
                        return ip;
                    }

                    // ✅ WIDE SUBNET MATCH (First 2 octets - for 192.168.x.x or 172.x.x.x)
                    if (reqParts &&
                        ipParts[0] === reqParts[0] &&
                        ipParts[1] === reqParts[1]) {
                        bestIP = ip; // Keep looking for exact match, but save this
                        continue;
                    }

                    // ✅ CLASS A MATCH (First octet - for 10.x.x.x)
                    if (reqParts && ipParts[0] === reqParts[0]) {
                        if (!bestIP) bestIP = ip;
                        continue;
                    }

                    // Fallback: Prioritize 192.168.x.x or 10.x.x.x
                    if (!fallbackIP) {
                        fallbackIP = ip;
                    } else if ((ip.startsWith('192.168.') || ip.startsWith('10.')) &&
                        !fallbackIP.startsWith('192.168.') && !fallbackIP.startsWith('10.')) {
                        fallbackIP = ip;
                    }
                }
            }
        }
        return bestIP || fallbackIP || '127.0.0.1';
    }
    // Helper to get ALL valid IPv4 addresses
    getAllIPs() {
        const interfaces = os.networkInterfaces();
        const ips = [];
        for (const name of Object.keys(interfaces)) {
            for (const iface of interfaces[name]) {
                if (iface.family === 'IPv4' && !iface.internal) {
                    const ip = iface.address;
                    // Filter out VirtualBox only
                    if (ip.startsWith('192.168.56.')) continue;
                    ips.push(ip);
                }
            }
        }
        return ips;
    }
}

module.exports = new DiscoveryService();
