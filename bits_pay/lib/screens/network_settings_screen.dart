import 'package:flutter/material.dart';
import '../constants/network_config.dart';
import '../services/api_service.dart';

class NetworkSettingsScreen extends StatefulWidget {
  const NetworkSettingsScreen({super.key});

  @override
  State<NetworkSettingsScreen> createState() => _NetworkSettingsScreenState();
}

class _NetworkSettingsScreenState extends State<NetworkSettingsScreen> {
  final TextEditingController _ipController = TextEditingController();
  bool _isDiscovering = false;
  bool _isTesting = false;
  String? _discoveredServer;
  String? _connectionStatus;

  @override
  void initState() {
    super.initState();
    _loadCurrentConfig();
  }

  void _loadCurrentConfig() {
    setState(() {
      _discoveredServer = NetworkConfig.serverUrl;
      _ipController.text = NetworkConfig.serverIP ?? '';
    });
  }

  Future<void> _discoverServer() async {
    setState(() {
      _isDiscovering = true;
      _connectionStatus = null;
    });

    try {
      NetworkConfig.resetDiscovery();
      final serverUrl = await NetworkConfig.discoverServer();

      setState(() {
        _discoveredServer = serverUrl;
        _connectionStatus = serverUrl != null
            ? 'Server discovered!'
            : 'Server not found';
        _ipController.text = NetworkConfig.serverIP ?? '';
      });
    } catch (e) {
      setState(() {
        _connectionStatus = 'Discovery failed: $e';
      });
    } finally {
      setState(() {
        _isDiscovering = false;
      });
    }
  }

  Future<void> _forceRefresh() async {
    setState(() {
      _isDiscovering = true;
      _connectionStatus = 'Refreshing network configuration...';
    });

    try {
      // Force a complete network refresh
      final serverUrl = await NetworkConfig.forceNetworkRefresh();

      setState(() {
        _discoveredServer = serverUrl;
        _connectionStatus = serverUrl != null
            ? 'Network refreshed! Server found.'
            : 'Network refreshed. No server found.';
        _ipController.text = NetworkConfig.serverIP ?? '';
      });
    } catch (e) {
      setState(() {
        _connectionStatus = 'Refresh failed: $e';
      });
    } finally {
      setState(() {
        _isDiscovering = false;
      });
    }
  }

  Future<void> _testConnection() async {
    setState(() {
      _isTesting = true;
      _connectionStatus = null;
    });

    try {
      final apiService = ApiService();
      final isHealthy = await apiService.checkServerHealth();

      setState(() {
        _connectionStatus = isHealthy
            ? 'Connection successful!'
            : 'Connection failed';
      });
    } catch (e) {
      setState(() {
        _connectionStatus = 'Test failed: $e';
      });
    } finally {
      setState(() {
        _isTesting = false;
      });
    }
  }

  void _setManualIP() {
    final ip = _ipController.text.trim();
    if (ip.isNotEmpty) {
      NetworkConfig.setManualServer(ip);
      setState(() {
        _discoveredServer = NetworkConfig.serverUrl;
        _connectionStatus = 'Manual IP set';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Network Settings'),
        backgroundColor: const Color(0xFF0A2647),
        foregroundColor: Colors.white,
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Current Configuration
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Current Configuration',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Server URL: ${_discoveredServer ?? 'Not configured'}',
                    ),
                    Text('Base URL: ${NetworkConfig.baseUrl}'),
                    Text('Health URL: ${NetworkConfig.healthUrl}'),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 20),

            // Auto Discovery
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Auto Discovery',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Automatically find your server on the current network.',
                      style: TextStyle(color: Colors.grey),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: ElevatedButton.icon(
                            onPressed: _isDiscovering ? null : _discoverServer,
                            icon: _isDiscovering
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                : const Icon(Icons.search),
                            label: Text(
                              _isDiscovering
                                  ? 'Discovering...'
                                  : 'Discover Server',
                            ),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF0A2647),
                              foregroundColor: Colors.white,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton.icon(
                          onPressed: _isDiscovering ? null : _forceRefresh,
                          icon: const Icon(Icons.refresh),
                          label: const Text('Refresh'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.blue,
                            foregroundColor: Colors.white,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 20),

            // Manual Configuration
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Manual Configuration',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Enter your computer\'s IP address manually.',
                      style: TextStyle(color: Colors.grey),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _ipController,
                      decoration: const InputDecoration(
                        labelText: 'Server IP Address',
                        hintText: '192.168.1.8',
                        border: OutlineInputBorder(),
                        prefixIcon: Icon(Icons.computer),
                      ),
                      keyboardType: TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: _setManualIP,
                        icon: const Icon(Icons.settings),
                        label: const Text('Set Manual IP'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.orange,
                          foregroundColor: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 20),

            // Test Connection
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Test Connection',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: _isTesting ? null : _testConnection,
                        icon: _isTesting
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : const Icon(Icons.wifi_tethering),
                        label: Text(
                          _isTesting ? 'Testing...' : 'Test Connection',
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.green,
                          foregroundColor: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // Status
            if (_connectionStatus != null) ...[
              const SizedBox(height: 20),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color:
                      _connectionStatus!.contains('successful') ||
                          _connectionStatus!.contains('discovered')
                      ? Colors.green.shade50
                      : Colors.red.shade50,
                  border: Border.all(
                    color:
                        _connectionStatus!.contains('successful') ||
                            _connectionStatus!.contains('discovered')
                        ? Colors.green
                        : Colors.red,
                  ),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  _connectionStatus!,
                  style: TextStyle(
                    color:
                        _connectionStatus!.contains('successful') ||
                            _connectionStatus!.contains('discovered')
                        ? Colors.green.shade800
                        : Colors.red.shade800,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],

            const Spacer(),

            // Help Text
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.blue.shade50,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Troubleshooting Tips:',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: Colors.blue.shade800,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    '• Changed WiFi? Tap "Refresh" to update network detection\n'
                    '• Make sure your phone and computer are on the same WiFi\n'
                    '• Start your backend server: cd bits_pay_backend && npm start\n'
                    '• Check server IP with: node scripts/network_diagnostic.js\n'
                    '• Try auto-discovery first, then manual IP if needed\n'
                    '• Restart the app after changing networks',
                    style: TextStyle(color: Colors.blue.shade700),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    _ipController.dispose();
    super.dispose();
  }
}
