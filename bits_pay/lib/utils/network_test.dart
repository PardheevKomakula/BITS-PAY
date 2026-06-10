import 'dart:io';
import 'package:http/http.dart' as http;

class NetworkTest {
  static Future<void> testAllConnections() async {
    print('🔍 [NetworkTest] Starting comprehensive network test...');
    
    final testIPs = [
      '192.168.1.6',
      '192.168.56.1', 
      '192.168.1.8',
      '192.168.1.1',
      '127.0.0.1',
    ];
    
    for (String ip in testIPs) {
      await _testIP(ip);
    }
    
    print('🔍 [NetworkTest] Network test completed');
  }
  
  static Future<void> _testIP(String ip) async {
    try {
      print('🔍 [NetworkTest] Testing $ip...');
      
      // Test socket connection first
      final socket = await Socket.connect(ip, 3000, timeout: Duration(seconds: 2));
      socket.destroy();
      print('✅ [NetworkTest] Socket connection to $ip:3000 successful');
      
      // Test HTTP request
      final response = await http.get(
        Uri.parse('http://$ip:3000/health'),
        headers: {'User-Agent': 'Flutter Network Test'},
      ).timeout(Duration(seconds: 3));
      
      if (response.statusCode == 200) {
        print('✅ [NetworkTest] HTTP request to $ip:3000 successful');
        print('   Response: ${response.body.substring(0, 50)}...');
      } else {
        print('❌ [NetworkTest] HTTP request failed: ${response.statusCode}');
      }
      
    } catch (e) {
      print('❌ [NetworkTest] Connection to $ip failed: ${e.toString().split(':').first}');
    }
  }
  
  static Future<void> testSpecificEndpoint(String baseUrl) async {
    try {
      print('🔍 [NetworkTest] Testing login endpoint at $baseUrl...');
      
      final response = await http.post(
        Uri.parse('$baseUrl/api/auth/login'),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Flutter Network Test',
        },
        body: '{"hallTicket": "TEST", "password": "TEST"}',
      ).timeout(Duration(seconds: 5));
      
      print('✅ [NetworkTest] Login endpoint responded with status: ${response.statusCode}');
      print('   Response: ${response.body.substring(0, 100)}...');
      
    } catch (e) {
      print('❌ [NetworkTest] Login endpoint test failed: $e');
    }
  }
}