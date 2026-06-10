import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class NetworkConfig {
  static const String _serverPort = '3000';
  static const String _healthEndpoint = '/health';

  // 🎯 CORRECTED: Your actual server IP is 192.168.1.3
  static final List<String> _priorityIPs = [
    '192.168.1.3', // ✅ YOUR ACTUAL SERVER IP (HIGHEST PRIORITY)
    '192.168.1.8', // Alternative server IP from context
    '192.168.1.1', // Router/Gateway
    '192.168.1.2', // Common server IPs
    '192.168.1.4',
    '192.168.1.5',
    '192.168.1.6', // Old cached IP (lower priority)
    '192.168.1.7',
    '192.168.1.9',
    '192.168.1.10',
    '192.168.56.1', // VirtualBox/VMware network
    '192.168.0.1', // Alternative router
    '10.0.0.1', // Alternative network
    '127.0.0.1', // Localhost fallback
  ];

  // Current discovered server URL
  static String? _discoveredServerUrl;
  static String? _discoveredIP;

  // Cache management
  static String? _cachedIP;
  static DateTime? _cacheTimestamp;
  static const Duration _cacheExpiry = Duration(minutes: 30); // Shorter cache

  // Get current server URLs
  static String get baseUrl => _discoveredServerUrl != null
      ? '$_discoveredServerUrl/api'
      : 'http://192.168.1.3:$_serverPort/api'; // Default to correct IP

  static String get healthUrl => _discoveredServerUrl != null
      ? '$_discoveredServerUrl$_healthEndpoint'
      : 'http://192.168.1.3:$_serverPort$_healthEndpoint';

  // 🚀 ULTRA-FAST Discovery - Tests correct IP first
  static Future<String?> discoverServerBulletproof() async {
    print('🚀 Starting bulletproof server discovery...');
    final stopwatch = Stopwatch()..start();

    try {
      // Step 1: Test the CORRECT IP first (192.168.1.3)
      print('⚡ Testing CORRECT server IP: 192.168.1.3');
      final correctUrl = 'http://192.168.1.3:$_serverPort';
      if (await _testConnectionFast(correctUrl)) {
        _discoveredServerUrl = correctUrl;
        _discoveredIP = '192.168.1.3';
        _cacheSuccessfulIP('192.168.1.3');
        print('✅ Connected to correct server: $correctUrl (${stopwatch.elapsedMilliseconds}ms)');
        return correctUrl;
      }

      // Step 2: Test alternative IP from context (192.168.1.8)
      print('⚡ Testing alternative IP: 192.168.1.8');
      final altUrl = 'http://192.168.1.8:$_serverPort';
      if (await _testConnectionFast(altUrl)) {
        _discoveredServerUrl = altUrl;
        _discoveredIP = '192.168.1.8';
        _cacheSuccessfulIP('192.168.1.8');
        print('✅ Connected to alternative server: $altUrl (${stopwatch.elapsedMilliseconds}ms)');
        return altUrl;
      }

      // Step 3: Clear old cache and test remaining IPs in parallel
      print('🔍 Testing remaining IPs in parallel...');
      _clearCache(); // Clear old cached IP
      
      final remainingIPs = _priorityIPs.skip(2).toList(); // Skip already tested IPs
      final results = await _testMultipleIPsParallel(remainingIPs);

      if (results.isNotEmpty) {
        final winnerIP = results.first;
        final serverUrl = 'http://$winnerIP:$_serverPort';
        _discoveredServerUrl = serverUrl;
        _discoveredIP = winnerIP;
        _cacheSuccessfulIP(winnerIP);
        print('✅ Parallel discovery found server: $serverUrl (${stopwatch.elapsedMilliseconds}ms)');
        return serverUrl;
      }

      print('❌ No server found after comprehensive discovery');
      return null;
    } catch (e) {
      print('❌ Server discovery failed: $e');
      return null;
    } finally {
      stopwatch.stop();
      print('⏱️ Discovery completed in ${stopwatch.elapsedMilliseconds}ms');
    }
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
          .timeout(const Duration(milliseconds: 800)); // Reasonable timeout
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }

  // Cache successful IP
  static void _cacheSuccessfulIP(String ip) {
    _cachedIP = ip;
    _cacheTimestamp = DateTime.now();
    _saveLastKnownServer(ip);
    print('💾 Cached successful IP: $ip');
  }

  // Clear cache
  static void _clearCache() {
    _cachedIP = null;
    _cacheTimestamp = null;
    print('🗑️ Cleared old cache');
  }

  // Save last known working server to persistent storage
  static Future<void> _saveLastKnownServer(String ip) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('last_server_ip', ip);
      await prefs.setInt('last_server_timestamp', DateTime.now().millisecondsSinceEpoch);
      print('💾 Saved server IP to storage: $ip');
    } catch (e) {
      print('❌ Failed to save server IP: $e');
    }
  }

  // Force use correct IP immediately
  static String useCorrectIP() {
    final correctUrl = 'http://192.168.1.3:$_serverPort';
    _discoveredServerUrl = correctUrl;
    _discoveredIP = '192.168.1.3';
    _cacheSuccessfulIP('192.168.1.3');
    print('🎯 Using correct server IP: 192.168.1.3');
    return correctUrl;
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

  // Reset discovery
  static void resetDiscovery() {
    _discoveredServerUrl = null;
    _discoveredIP = null;
    _clearCache();
    print('🔄 Network discovery reset');
  }

  // Quick network status check
  static Future<bool> isServerReachable() async {
    if (_discoveredServerUrl != null) {
      return await _testConnectionFast(_discoveredServerUrl!);
    }
    return false;
  }
}