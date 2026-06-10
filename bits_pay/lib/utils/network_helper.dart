import 'package:flutter/material.dart';
import '../constants/network_config.dart';
import '../services/api_service.dart';

class NetworkHelper {
  // Quick network setup for first-time users
  static Future<bool> quickSetup(BuildContext context) async {
    try {
      // Show loading dialog
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const AlertDialog(
          content: Row(
            children: [
              CircularProgressIndicator(),
              SizedBox(width: 20),
              Text('Finding your server...'),
            ],
          ),
        ),
      );

      // Try to discover server
      final serverUrl = await NetworkConfig.discoverServer();
      
      // Close loading dialog
      Navigator.of(context).pop();
      
      if (serverUrl != null) {
        // Success dialog
        showDialog(
          context: context,
          builder: (context) => AlertDialog(
            title: const Row(
              children: [
                Icon(Icons.check_circle, color: Colors.green),
                SizedBox(width: 10),
                Text('Server Found!'),
              ],
            ),
            content: Text('Connected to server at:\n${NetworkConfig.serverIP}:${NetworkConfig.serverPort}'),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('Great!'),
              ),
            ],
          ),
        );
        return true;
      } else {
        // Failed dialog with manual setup option
        showDialog(
          context: context,
          builder: (context) => AlertDialog(
            title: const Row(
              children: [
                Icon(Icons.error, color: Colors.red),
                SizedBox(width: 10),
                Text('Server Not Found'),
              ],
            ),
            content: const Text(
              'Could not automatically find your server.\n\n'
              'Make sure:\n'
              '• Your backend server is running\n'
              '• Your phone and computer are on the same WiFi\n\n'
              'You can set the IP address manually in Network Settings.'
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('OK'),
              ),
            ],
          ),
        );
        return false;
      }
    } catch (e) {
      // Close loading dialog if still open
      Navigator.of(context).pop();
      
      // Error dialog
      showDialog(
        context: context,
        builder: (context) => AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.error, color: Colors.red),
              SizedBox(width: 10),
              Text('Setup Failed'),
            ],
          ),
          content: Text('Network setup failed: $e'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('OK'),
            ),
          ],
        ),
      );
      return false;
    }
  }

  // Test current connection
  static Future<bool> testConnection() async {
    try {
      final apiService = ApiService();
      return await apiService.checkServerHealth();
    } catch (e) {
      return false;
    }
  }

  // Show network status
  static void showNetworkStatus(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Network Status'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Server IP: ${NetworkConfig.serverIP ?? 'Not configured'}'),
            Text('Server URL: ${NetworkConfig.serverUrl ?? 'Not configured'}'),
            Text('Base URL: ${NetworkConfig.baseUrl}'),
            const SizedBox(height: 10),
            const Text(
              'If you\'re having connection issues:\n'
              '1. Check that your server is running\n'
              '2. Make sure you\'re on the same WiFi\n'
              '3. Try network discovery again',
              style: TextStyle(fontSize: 12, color: Colors.grey),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }
}