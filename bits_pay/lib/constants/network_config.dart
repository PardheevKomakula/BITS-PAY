import 'dart:io';
import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class NetworkConfig {
  static const String _serverPort = '3000';
  static const String _healthEndpoint = '/health';

  // 🚀 PRODUCTION SERVER (College's server) - for future use
  // static const String _productionServerUrl = 'https://bitspay.college.edu';

  // 🎯 CORRECTED: Your actual server IP is 192.168.1.3
  static final List<String> _knownIPs = [
    '192.168.1.3', // ✅ YOUR ACTUAL SERVER IP (HIGHEST PRIORITY)
    '10.124.244.45', // 📱 NEW DETECTED HOTSPOT IP
    '192.168.1.9', // Current Home IP
    '192.168.43.1', // 📱 Android Hotspot Default
    '192.168.43.45', // Common Android Hotspot Assignment
    '172.20.10.1', // 📱 iPhone Hotspot Default
    '172.20.10.2', // Common iPhone Assignment
    '192.168.1.8', // Alternative server IP from context
    '192.168.1.1', // Router/Gateway
    '192.168.1.2', // Common server IPs
    '192.168.1.4',
    '192.168.1.5',
    '192.168.1.6', // Old cached IP (lower priority)
    '192.168.1.7',
    '192.168.1.10',
    '192.168.56.1', // VirtualBox/VMware network
    '192.168.0.1', // Alternative router
    '10.0.0.1', // Alternative network
    '127.0.0.1', // Localhost fallback
  ];

  // Current discovered server URL
  static String? _discoveredServerUrl;
  static String? _discoveredIP;

  // Enhanced cache management with network awareness
  static String? _cachedIP;
  static DateTime? _cacheTimestamp;
  static String? _currentNetworkId;
  static final Map<String, String> _networkIPCache = {}; // networkId -> IP
  static final Map<String, List<String>> _networkPatterns =
      {}; // networkId -> successful IPs
  static const Duration _cacheExpiry = Duration(
    hours: 6,
  ); // Longer cache for stability

  // Performance monitoring
  static final Map<String, int> _discoveryStats = {
    'cache_hits': 0,
    'network_cache_hits': 0,
    'discovery_attempts': 0,
    'successful_discoveries': 0,
    'smart_discoveries': 0,
    'comprehensive_discoveries': 0,
    'total_attempts': 0,
  };

  // Set manual IP
  static Future<void> setManualIp(String ip) async {
    _discoveredIP = ip;
    _discoveredServerUrl = 'http://$ip:$_serverPort';
    
    // Save to cache
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('last_server_ip', ip);
    await prefs.setString('last_server_timestamp', DateTime.now().toIso8601String());
    
    print('✅ Manual IP set: $_discoveredServerUrl');
  }

  // Get current server URLs
  static String get baseUrl => _discoveredServerUrl != null
      ? '$_discoveredServerUrl/api'
      : 'http://${_getCurrentNetworkFallback()}:$_serverPort/api';

  static String get healthUrl => _discoveredServerUrl != null
      ? '$_discoveredServerUrl$_healthEndpoint'
      : 'http://${_getCurrentNetworkFallback()}:$_serverPort$_healthEndpoint';

  // Get fallback IP based on current network
  static String _getCurrentNetworkFallback() {
    // 🎯 CORRECTED: Use the actual server IP
    return '192.168.1.3'; // Your actual server IP
  }
  static Future<String?> discoverServerBulletproof() async {
    print('�  Starting bulletproof server discovery...');
    final stopwatch = Stopwatch()..start();
    _discoveryStats['total_attempts'] =
        (_discoveryStats['total_attempts'] ?? 0) + 1;

    try {
      // Step 1: Lightning-fast network-aware cache check
      _currentNetworkId = _getCurrentNetworkId();
      print('🌐 Current network: $_currentNetworkId');

      // Try network-specific cached IP first
      if (_networkIPCache.containsKey(_currentNetworkId)) {
        final networkCachedIP = _networkIPCache[_currentNetworkId]!;
        print('⚡ Testing network-cached IP: $networkCachedIP');
        final cachedUrl = 'http://$networkCachedIP:$_serverPort';
        if (await _testConnectionFast(cachedUrl)) {
          _discoveredServerUrl = cachedUrl;
          _discoveredIP = networkCachedIP;
          _cachedIP = networkCachedIP; // Update global cache too
          _discoveryStats['network_cache_hits'] =
              (_discoveryStats['network_cache_hits'] ?? 0) + 1;
          print(
            '✅ Network-cached server working: $cachedUrl (${stopwatch.elapsedMilliseconds}ms)',
          );
          return cachedUrl;
        } else {
          print('❌ Network-cached IP failed, removing from cache');
          _networkIPCache.remove(_currentNetworkId);
        }
      }
      
      // 🚀 Step 1.5: UDP Broadcast Discovery (The "Magic" Connection)
      // This is faster and more reliable than guessing IPs
      final udpUrl = await discoverServerUDP();
      if (udpUrl != null) {
        _discoveredServerUrl = udpUrl;
        final ip = udpUrl.split('://')[1].split(':')[0];
        _discoveredIP = ip;
        _cacheSuccessfulIP(ip);
        print('✅ UDP Discovery successful: $udpUrl (${stopwatch.elapsedMilliseconds}ms)');
        return udpUrl;
      }

      // Fallback to global cache
      if (_isCacheValid() && _cachedIP != null) {
        print('⚡ Testing global cached IP: $_cachedIP');
        final cachedUrl = 'http://$_cachedIP:$_serverPort';
        if (await _testConnectionFast(cachedUrl)) {
          _discoveredServerUrl = cachedUrl;
          _discoveredIP = _cachedIP!;
          _discoveryStats['cache_hits'] =
              (_discoveryStats['cache_hits'] ?? 0) + 1;
          print(
            '✅ Global cached server working: $cachedUrl (${stopwatch.elapsedMilliseconds}ms)',
          );
          return cachedUrl;
        } else {
          print('❌ Global cached IP failed, clearing cache');
          _cachedIP = null;
        }
      }

      // Step 2: Try the CORRECT IP first (192.168.1.3)
      print('⚡ Testing CORRECT server IP: 192.168.1.3');
      final correctUrl = 'http://192.168.1.3:$_serverPort';
      if (await _testConnectionFast(correctUrl)) {
        _discoveredServerUrl = correctUrl;
        _discoveredIP = '192.168.1.3';
        _cacheSuccessfulIP('192.168.1.3');
        print(
          '✅ Connected to correct server: $correctUrl (${stopwatch.elapsedMilliseconds}ms)',
        );
        return correctUrl;
      }

      // Step 3: Try alternative IP (192.168.1.8)
      print('⚡ Testing alternative IP: 192.168.1.8');
      final altUrl = 'http://192.168.1.8:$_serverPort';
      if (await _testConnectionFast(altUrl)) {
        _discoveredServerUrl = altUrl;
        _discoveredIP = '192.168.1.8';
        _cacheSuccessfulIP('192.168.1.8');
        print(
          '✅ Connected to alternative server: $altUrl (${stopwatch.elapsedMilliseconds}ms)',
        );
        return altUrl;
      }

      // Step 4: Clear old wrong cache
      if (_cachedIP == '192.168.1.6') {
        print('🗑️ Clearing wrong cached IP: 192.168.1.6');
        _cachedIP = null;
        _cacheTimestamp = null;
      }

      // Step 5: Try the known working IP (fallback)
      print('⚡ Testing known working IP: 192.168.1.6');
      final knownUrl = 'http://192.168.1.6:$_serverPort';
      if (await _testConnectionFast(knownUrl)) {
        _discoveredServerUrl = knownUrl;
        _discoveredIP = '192.168.1.6';
        _cacheSuccessfulIP('192.168.1.6');
        print('✅ Known server working: $knownUrl');
        return knownUrl;
      }

      // Step 6: Smart pattern-based discovery
      print('🔍 Smart pattern-based discovery...');

      // Get learned patterns for current network
      List<String> smartIPs = [];
      if (_networkPatterns.containsKey(_currentNetworkId)) {
        smartIPs.addAll(
          _networkPatterns[_currentNetworkId]!.reversed,
        ); // Most recent first
        print('📚 Using learned patterns: $smartIPs');
      }

      // Add network-range detection
      final networkRangeIPs = await _detectNetworkRange();
      smartIPs.addAll(networkRangeIPs);

      // Add fallback IPs (prioritize correct ones)
      smartIPs.addAll([
        '192.168.1.3',
        '192.168.1.8',
        '192.168.56.1',
        '192.168.1.1',
      ]);

      // Remove duplicates and already tested IPs
      smartIPs = smartIPs.toSet().toList();
      smartIPs.removeWhere((ip) => ip == _cachedIP);

      // Test smart IPs in parallel for speed
      print('🚀 Testing ${smartIPs.length} smart IPs in parallel...');
      // Remove limit to scan all potential hotspot IPs
      final results = await _testMultipleIPsParallel(smartIPs);

      if (results.isNotEmpty) {
        final winnerIP = results.first;
        final serverUrl = 'http://$winnerIP:$_serverPort';
        _discoveredServerUrl = serverUrl;
        _discoveredIP = winnerIP;
        _cacheSuccessfulIP(winnerIP);
        _discoveryStats['smart_discoveries'] =
            (_discoveryStats['smart_discoveries'] ?? 0) + 1;
        print(
          '✅ Smart discovery found server: $serverUrl (${stopwatch.elapsedMilliseconds}ms)',
        );
        return serverUrl;
      }

      // Step 7: Comprehensive parallel discovery (last resort)
      print('🔍 Starting comprehensive parallel discovery...');

      // Filter out already tested IPs
      final remainingIPs = _knownIPs
          .where((ip) => ip != _cachedIP && !smartIPs.contains(ip))
          .toList();

      if (remainingIPs.isNotEmpty) {
        print('🚀 Testing ${remainingIPs.length} remaining IPs in parallel...');
        final results = await _testMultipleIPsParallel(remainingIPs);

        if (results.isNotEmpty) {
          final winnerIP = results.first;
          final serverUrl = 'http://$winnerIP:$_serverPort';
          _discoveredServerUrl = serverUrl;
          _discoveredIP = winnerIP;
          _cacheSuccessfulIP(winnerIP);
          _discoveryStats['comprehensive_discoveries'] =
              (_discoveryStats['comprehensive_discoveries'] ?? 0) + 1;
          print(
            '✅ Comprehensive discovery found server: $serverUrl (${stopwatch.elapsedMilliseconds}ms)',
          );
          return serverUrl;
        }
      }

      print('❌ No server found after comprehensive discovery');
      return null;
    } catch (e) {
      print('❌ Server discovery failed: $e');
      return null;
    } finally {
      stopwatch.stop();
      print('⏱️ Discovery completed in ${stopwatch.elapsedMilliseconds}ms');
      _printDiscoveryStats();
    }
  }

  // Legacy method for backward compatibility
  static Future<String?> quickDiscoverServer() async {
    return await discoverServerBulletproof();
  }

  // Full discovery - comprehensive network scan (slower but thorough)
  static Future<String?> discoverServer() async {
    print('🔍 Discovering server on current network...');

    // Get current device IP to understand the network
    final String? deviceIP = await _getDeviceIP();
    if (deviceIP != null) {
      print('📱 Current device IP: $deviceIP');

      // Update known IPs based on current network
      _updateKnownIPsForCurrentNetwork(deviceIP);
    }

    // First, try known IPs for quick connection
    print('🔍 Testing known IPs...');
    for (String ip in _knownIPs) {
      final serverUrl = 'http://$ip:$_serverPort';
      print('   Testing: $ip');
      if (await _testConnection(serverUrl)) {
        _discoveredServerUrl = serverUrl;
        _discoveredIP = ip;
        print('✅ Server found at: $serverUrl');
        return serverUrl;
      }
    }

    // If known IPs fail, scan the local network
    if (deviceIP != null) {
      print('🔍 Scanning local network for server...');
      final String networkBase = deviceIP.substring(
        0,
        deviceIP.lastIndexOf('.'),
      );
      print('🌐 Network base: $networkBase.x');

      // Scan common IP ranges in parallel for faster discovery
      final List<Future<String?>> scanTasks = [];

      // Scan router and common server IPs first
      final List<int> priorityIPs = [
        1,
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9,
        10,
        11,
        12,
        100,
        101,
        102,
        103,
        104,
        105,
      ];
      for (int i in priorityIPs) {
        final String testIP = '$networkBase.$i';
        if (testIP != deviceIP) {
          // Don't test device's own IP
          scanTasks.add(_testServerIP(testIP));
        }
      }

      // Wait for priority IPs with timeout
      try {
        final results = await Future.wait(
          scanTasks,
        ).timeout(const Duration(seconds: 10));
        for (String? result in results) {
          if (result != null) {
            _discoveredServerUrl = result;
            _discoveredIP = result.split('://')[1].split(':')[0];
            print('✅ Server discovered at: $result');

            // Add this IP to known IPs for future use
            if (!_knownIPs.contains(_discoveredIP!)) {
              _knownIPs.insert(0, _discoveredIP!);
            }

            return result;
          }
        }
      } catch (e) {
        print('⏰ Network scan timeout: $e');
      }

      print('❌ Server not found on current network ($networkBase.x)');
    }

    // No server found - return null to indicate failure
    print('❌ No server found. Please check:');
    print('   1. Backend server is running');
    print('   2. Phone and computer are on same WiFi');
    print('   3. Firewall is not blocking port $_serverPort');
    return null;
  }

  // Update known IPs based on current network
  static void _updateKnownIPsForCurrentNetwork(String deviceIP) {
    final String networkBase = deviceIP.substring(0, deviceIP.lastIndexOf('.'));

    // Add likely server IPs for this network to the front of the list
    final List<String> networkIPs = [
      '$networkBase.1', // Router
      '$networkBase.2', // Common server IP
      '$networkBase.8', // Common server IP
      '$networkBase.9', // Common server IP
      '$networkBase.10', // Common server IP
      '$networkBase.100', // Common server IP
    ];

    // Remove old IPs from same network and add new ones at front
    _knownIPs.removeWhere((ip) => ip.startsWith(networkBase));
    _knownIPs.insertAll(0, networkIPs);

    print(
      '📋 Updated known IPs for network $networkBase.x: ${networkIPs.join(', ')}',
    );
  }

  // Network detection and cache validation
  static String _getCurrentNetworkId() {
    // For now, use a simple network detection based on IP range
    // In a real app, you'd use connectivity_plus plugin to get WiFi SSID
    try {
      // This is a simplified network ID - in production use WiFi SSID
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      return 'network_${timestamp ~/ (1000 * 60 * 60)}'; // Changes every hour for demo
    } catch (e) {
      return 'unknown_network';
    }
  }

  // Check if cached IP is still valid
  static bool _isCacheValid() {
    if (_cachedIP == null || _cacheTimestamp == null) return false;

    // Update current network ID
    _currentNetworkId = _getCurrentNetworkId();

    // Check if we have a cached IP for current network
    if (_networkIPCache.containsKey(_currentNetworkId)) {
      _cachedIP = _networkIPCache[_currentNetworkId];
      return true; // Network-specific cache is always valid
    }

    return DateTime.now().difference(_cacheTimestamp!) < _cacheExpiry;
  }

  // Enhanced Network range detection with Hotspot Algorithm
  static Future<List<String>> _detectNetworkRange() async {
    final deviceIP = await _getDeviceIP();
    if (deviceIP == null) {
      // Fallback if we can't get device IP
      return [
        '192.168.1.3',
        '192.168.1.8',
        '192.168.1.6',
        '192.168.43.1', // Android Hotspot Gateway
        '172.20.10.1', // iPhone Hotspot Gateway
      ];
    }

    final List<String> priorityIPs = [];
    final String subnet = deviceIP.substring(0, deviceIP.lastIndexOf('.'));

    print('🔍 Detecting network range for: $subnet.x');

    // 🔥 HOTSPOT ALGORITHM
    // Check for common hotspot subnets OR if it's not the standard 192.168.1.x
    // This makes it work for ANY mobile hotspot (which often use random subnets)
    bool isLikelyHotspot = subnet == '192.168.43' || // Android
                          subnet == '172.20.10' ||   // iPhone
                          subnet.startsWith('192.168.224') ||
                          !subnet.endsWith('.1'); // Heuristic: Home routers are usually 192.168.0 or .1

    if (isLikelyHotspot) {
      print('🔥 Hotspot/Foreign network detected ($subnet.x)! Activating aggressive scan...');
      
      // 1. Scan Gateway (usually the phone itself)
      priorityIPs.add('$subnet.1');
      
      // 2. Scan a WIDER range because hotspots are unpredictable
      // Scan .2 to .50 (Common for sequential assignment)
      for (int i = 2; i <= 50; i++) priorityIPs.add('$subnet.$i');
      
      // 3. Scan .100 to .254 (Common for DHCP pools)
      // We'll add them, and rely on parallel testing to handle the load
      for (int i = 100; i <= 254; i++) priorityIPs.add('$subnet.$i');
      
    } else {
      // 🏠 Standard WiFi Algorithm
      // Prioritize known server IPs and standard low range
      priorityIPs.addAll([
        '$subnet.3', // Your primary server
        '$subnet.8', // Alt server
        '$subnet.1', // Gateway
        '$subnet.6', // Old server
        '$subnet.2',
        '$subnet.4',
        '$subnet.5',
        '$subnet.10',
        '$subnet.100',
        '$subnet.101',
      ]);
    }

    return priorityIPs;
  }

  // Test multiple IPs in parallel for maximum speed
  static Future<List<String>> _testMultipleIPsParallel(List<String> ips) async {
    final futures = ips.map((ip) async {
      final url = 'http://$ip:$_serverPort';
      final success = await _testConnectionFast(url);
      return success ? ip : null;
    }).toList();

    final results = await Future.wait(futures);
    return results.where((ip) => ip != null).cast<String>().toList();
  }

  // Test connection with very short timeout for speed
  static Future<bool> _testConnectionFast(String url) async {
    try {
      final response = await http
          .get(
            Uri.parse('$url$_healthEndpoint'),
            headers: {'Connection': 'close'},
          )
          .timeout(const Duration(milliseconds: 600)); // Faster timeout
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }

  // Test if server is running at given URL with multiple attempts (for fallback)
  static Future<bool> _testConnection(String serverUrl) async {
    // Try multiple times with increasing timeouts for network issues
    final timeouts = [500, 1000, 2000];

    for (int timeout in timeouts) {
      try {
        final response = await http
            .get(
              Uri.parse('$serverUrl$_healthEndpoint'),
              headers: {'User-Agent': 'Flutter App Network Discovery'},
            )
            .timeout(Duration(milliseconds: timeout));

        print(
          '🔍 Testing $serverUrl - Status: ${response.statusCode} (${timeout}ms timeout)',
        );
        if (response.statusCode == 200) {
          final body = response.body;
          print('✅ Server response: $body');
          return true;
        }
      } catch (e) {
        print('❌ Attempt failed ($timeout ms): $e');
        if (timeout == timeouts.last) {
          print('❌ All attempts failed for $serverUrl');
        }
      }
    }
    return false;
  }

  // Test specific IP for server (fast version)
  static Future<String?> _testServerIP(String ip) async {
    final serverUrl = 'http://$ip:$_serverPort';
    if (await _testConnectionFast(serverUrl)) {
      return serverUrl;
    }
    return null;
  }

  // Get device's current IP address
  static Future<String?> _getDeviceIP() async {
    try {
      for (var interface in await NetworkInterface.list()) {
        for (var addr in interface.addresses) {
          if (addr.type == InternetAddressType.IPv4 && !addr.isLoopback) {
            // Check if it's a private network IP
            final ip = addr.address;
            if (ip.startsWith('192.168.') ||
                ip.startsWith('10.') ||
                ip.startsWith('172.')) {
              print('📱 Device IP: $ip');
              return ip;
            }
          }
        }
      }
    } catch (e) {
      print('❌ Failed to get device IP: $e');
    }
    return null;
  }

  // Manual server configuration (for troubleshooting)
  static void setManualServer(String ip) {
    _discoveredServerUrl = 'http://$ip:$_serverPort';
    _discoveredIP = ip;
    _cacheSuccessfulIP(ip); // Cache it for future use
    print('🔧 Manual server set to: $_discoveredServerUrl');
  }

  // Quick fix: Set your known working server IP
  static void useKnownServer() {
    setManualServer('192.168.1.3'); // ✅ CORRECT IP
    print('🚀 Using known server: 192.168.1.3');
  }

  // Instant connection - use CORRECT working IP immediately
  static String useInstantConnection() {
    final instantUrl = 'http://192.168.1.3:$_serverPort'; // ✅ CORRECT IP
    _discoveredServerUrl = instantUrl;
    _discoveredIP = '192.168.1.3';
    _cacheSuccessfulIP('192.168.1.3');
    print('⚡ Using instant connection: $instantUrl');
    return instantUrl;
  }

  // Get current server info
  static String? get serverIP => _discoveredIP;
  static String get serverPort => _serverPort;
  static String? get serverUrl => _discoveredServerUrl;

  // Network diagnostics
  static void printNetworkInfo() {
    print('🌐 Network Configuration:');
    print('   Discovered Server: ${_discoveredServerUrl ?? 'Not found'}');
    print('   Server IP: ${_discoveredIP ?? 'Unknown'}');
    print('   Base URL: $baseUrl');
    print('   Health URL: $healthUrl');
  }

  // Reset discovery (useful when changing networks)
  static void resetDiscovery() {
    _discoveredServerUrl = null;
    _discoveredIP = null;
    _cachedIP = null;
    _cacheTimestamp = null;
    _networkIPCache.clear();
    print('🔄 Network discovery reset - ready for new network');
  }

  // Enhanced caching with network awareness
  static void _cacheSuccessfulIP(String ip) {
    _cachedIP = ip;
    _cacheTimestamp = DateTime.now();

    // Cache by network ID for faster reconnection
    if (_currentNetworkId != null) {
      _networkIPCache[_currentNetworkId!] = ip;

      // Learn network patterns
      if (!_networkPatterns.containsKey(_currentNetworkId!)) {
        _networkPatterns[_currentNetworkId!] = [];
      }
      if (!_networkPatterns[_currentNetworkId!]!.contains(ip)) {
        _networkPatterns[_currentNetworkId!]!.add(ip);
        // Keep only top 5 successful IPs per network
        if (_networkPatterns[_currentNetworkId!]!.length > 5) {
          _networkPatterns[_currentNetworkId!]!.removeAt(0);
        }
      }
    }

    // Move successful IP to front of known IPs list
    _knownIPs.remove(ip);
    _knownIPs.insert(0, ip);

    // Persist to storage for next app launch
    _saveLastKnownServer(ip);
    print('💾 Cached successful IP: $ip for network: $_currentNetworkId');
  }

  // Save last known working server to persistent storage
  static Future<void> _saveLastKnownServer(String ip) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('last_server_ip', ip);
      await prefs.setInt(
        'last_server_timestamp',
        DateTime.now().millisecondsSinceEpoch,
      );
      print('💾 Saved server IP to storage: $ip');
    } catch (e) {
      print('❌ Failed to save server IP: $e');
    }
  }

  // Load last known working server from persistent storage
  static Future<String?> loadLastKnownServer() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final ip = prefs.getString('last_server_ip');
      final timestamp = prefs.getInt('last_server_timestamp') ?? 0;

      // Use cached IP if it's less than 24 hours old (more generous caching)
      final now = DateTime.now().millisecondsSinceEpoch;
      final twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

      if (ip != null && (now - timestamp) < twentyFourHours) {
        print(
          '💾 Loaded cached server IP: $ip (${((now - timestamp) / 1000 / 60).round()} min ago)',
        );
        return ip;
      } else if (ip != null) {
        print('💾 Cached server IP expired: $ip');
      }
    } catch (e) {
      print('❌ Failed to load server IP: $e');
    }
    return null;
  }

  // Force network refresh (for when user changes WiFi)
  static Future<String?> forceNetworkRefresh() async {
    print('🔄 Forcing network refresh...');
    resetDiscovery();
    return await quickDiscoverServer(); // Use quick discovery first
  }

  // Smart network change detection
  static Future<bool> hasNetworkChanged() async {
    try {
      final currentIP = await _getDeviceIP();
      final prefs = await SharedPreferences.getInstance();
      final lastKnownDeviceIP = prefs.getString('last_device_ip');

      if (currentIP != null && lastKnownDeviceIP != null) {
        final currentNetwork = currentIP.substring(
          0,
          currentIP.lastIndexOf('.'),
        );
        final lastNetwork = lastKnownDeviceIP.substring(
          0,
          lastKnownDeviceIP.lastIndexOf('.'),
        );

        if (currentNetwork != lastNetwork) {
          print('📡 Network changed: $lastNetwork -> $currentNetwork');
          await prefs.setString('last_device_ip', currentIP);
          return true;
        }
      } else if (currentIP != null) {
        await prefs.setString('last_device_ip', currentIP);
      }

      return false;
    } catch (e) {
      print('❌ Network change detection failed: $e');
      return false;
    }
  }

  // Print discovery performance statistics
  static void _printDiscoveryStats() {
    print('📊 Discovery Stats:');
    print('   Total attempts: ${_discoveryStats['total_attempts']}');
    print('   Network cache hits: ${_discoveryStats['network_cache_hits']}');
    print('   Global cache hits: ${_discoveryStats['cache_hits']}');
    print('   Smart discoveries: ${_discoveryStats['smart_discoveries']}');
    print(
      '   Comprehensive discoveries: ${_discoveryStats['comprehensive_discoveries']}',
    );

    final cacheHitRate =
        (_discoveryStats['network_cache_hits']! +
            _discoveryStats['cache_hits']!) /
        _discoveryStats['total_attempts']! *
        100;
    print('   Cache hit rate: ${cacheHitRate.toStringAsFixed(1)}%');
  }

  // Get discovery statistics for debugging
  static Map<String, dynamic> getDiscoveryStats() {
    return Map.from(_discoveryStats);
  }

  // Quick network status check
  static Future<bool> isServerReachable() async {
    if (_discoveredServerUrl != null) {
      return await _testConnection(_discoveredServerUrl!);
    }
    return false;
  }

  // 📡 UDP Broadcast Discovery
  static Future<String?> discoverServerUDP() async {
    print('📡 Starting UDP Broadcast Discovery...');
    RawDatagramSocket? socket;
    try {
      socket = await RawDatagramSocket.bind(InternetAddress.anyIPv4, 0);
      socket.broadcastEnabled = true;
      
      // Send "BITS_PAY_DISCOVER" to port 4444
      final message = 'BITS_PAY_DISCOVER'.codeUnits;
      socket.send(message, InternetAddress('255.255.255.255'), 4444);
      print('📣 Sent discovery broadcast to port 4444');

      final completer = Completer<String?>();
      
      socket.listen((RawSocketEvent event) async {
        if (event == RawSocketEvent.read) {
          final datagram = socket?.receive();
          if (datagram != null) {
            try {
              final responseStr = String.fromCharCodes(datagram.data);
              print('📩 Received UDP response: $responseStr');
              
              final response = jsonDecode(responseStr);
              if (response['service'] == 'BITS_PAY_BACKEND') {
                final port = response['port'] ?? _serverPort;
                
                // Strategy 1: Try the 'best' IP suggested by server
                if (response['ip'] != null) {
                  final ip = response['ip'];
                  final url = 'http://$ip:$port';
                  print('🎯 Trying suggested IP: $url');
                  if (await _testConnectionFast(url)) {
                    if (!completer.isCompleted) completer.complete(url);
                    return;
                  }
                }

                // Strategy 2: Try ALL IPs sent by server
                if (response['ips'] != null) {
                  final List<dynamic> ips = response['ips'];
                  print('📋 Server sent multiple IPs: $ips');
                  
                  for (final ip in ips) {
                    final url = 'http://$ip:$port';
                    print('🔄 Trying alternative IP: $url');
                    if (await _testConnectionFast(url)) {
                      if (!completer.isCompleted) completer.complete(url);
                      return;
                    }
                  }
                }
              }
            } catch (e) {
              print('❌ Error parsing UDP response: $e');
            }
          }
        }
      });

      // Wait max 1.5 seconds for response (it should be instant)
      return await completer.future.timeout(
        const Duration(milliseconds: 1500), 
        onTimeout: () {
          print('⏰ UDP Discovery timed out');
          return null;
        }
      );
      
    } catch (e) {
      print('❌ UDP Discovery failed: $e');
      return null;
    } finally {
      socket?.close();
    }
  }
}
