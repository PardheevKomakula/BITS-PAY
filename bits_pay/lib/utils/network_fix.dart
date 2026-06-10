import 'package:shared_preferences/shared_preferences.dart';
import '../constants/network_config.dart';

class NetworkFix {
  /// 🚀 EMERGENCY FIX: Clear wrong cached IP and set correct one
  static Future<void> applyEmergencyFix() async {
    print('🚨 Applying emergency network fix...');
    
    try {
      // Clear all cached network data
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('last_server_ip');
      await prefs.remove('last_server_timestamp');
      await prefs.remove('last_device_ip');
      
      // Clear in-memory cache
      NetworkConfig.resetDiscovery();
      
      // Force use correct IP
      NetworkConfig.useInstantConnection();
      
      print('✅ Emergency fix applied successfully!');
      print('🎯 Now using correct server IP: 192.168.1.3');
      
    } catch (e) {
      print('❌ Emergency fix failed: $e');
    }
  }
  
  /// Test connection to correct server
  static Future<bool> testCorrectServer() async {
    print('🔍 Testing connection to correct server (192.168.1.3)...');
    
    try {
      final success = await NetworkConfig.isServerReachable();
      if (success) {
        print('✅ Connection to 192.168.1.3 successful!');
      } else {
        print('❌ Connection to 192.168.1.3 failed');
      }
      return success;
    } catch (e) {
      print('❌ Connection test failed: $e');
      return false;
    }
  }
  
  /// Print current network status
  static void printNetworkStatus() {
    print('📊 Current Network Status:');
    NetworkConfig.printNetworkInfo();
  }
}