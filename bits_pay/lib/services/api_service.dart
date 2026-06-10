import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../constants/network_config.dart';

class ApiService {
  // Singleton pattern
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal();

  // Network discovery flag
  static bool _networkDiscovered = false;

  // Reset discovery for testing
  static void resetDiscovery() {
    _networkDiscovered = false;
    NetworkConfig.resetDiscovery();
    print('🔄 API Service discovery reset');
  }

  // Ensure network is discovered before making requests
  static Future<void> _ensureNetworkDiscovered() async {
    if (!_networkDiscovered) {
      print('🔍 First API call - discovering server...');
      final startTime = DateTime.now();

      try {
        // 🚨 EMERGENCY FIX: Apply network fix first
        await _applyEmergencyNetworkFix();
        
        // Try ultra-fast discovery with timeout
        String? serverUrl = await NetworkConfig.discoverServerBulletproof()
            .timeout(const Duration(milliseconds: 3000)); // 3 second max

        // If quick discovery fails or times out, use instant connection
        if (serverUrl == null) {
          print('⚡ Using instant fallback connection...');
          serverUrl = NetworkConfig.useInstantConnection();
        }

        final discoveryTime = DateTime.now().difference(startTime).inMilliseconds;
        print('⏱️ Network discovery completed in ${discoveryTime}ms');

        _networkDiscovered = true;
        NetworkConfig.printNetworkInfo();

      } catch (e) {
        print('⏰ Discovery timeout, using instant connection...');
        final serverUrl = NetworkConfig.useInstantConnection();
        _networkDiscovered = true;
        print('⚡ Instant connection established: $serverUrl');
      }
    }
  }

  // 🚨 EMERGENCY NETWORK FIX: Clear wrong cached IP and set correct one
  static Future<void> _applyEmergencyNetworkFix() async {
    try {
      print('🚨 Applying emergency network fix...');
      
      // Clear all cached network data
      final prefs = await SharedPreferences.getInstance();
      final cachedIP = prefs.getString('last_server_ip');
      
      // If cached IP is wrong (192.168.1.6), clear it
      if (cachedIP == '192.168.1.6') {
        print('🗑️ Clearing wrong cached IP: $cachedIP');
        await prefs.remove('last_server_ip');
        await prefs.remove('last_server_timestamp');
        await prefs.remove('last_device_ip');
        
        // Clear in-memory cache
        NetworkConfig.resetDiscovery();
        
        print('✅ Emergency fix applied - cleared wrong cached IP');
      } else {
        print('✅ No emergency fix needed - cached IP is: ${cachedIP ?? 'none'}');
      }
      
    } catch (e) {
      print('❌ Emergency fix failed: $e');
    }
  }

  // Get current URLs (after discovery)
  static String get baseUrl => NetworkConfig.baseUrl;
  static String get healthUrl => NetworkConfig.healthUrl;

  // Reset network discovery (for testing/debugging)
  static void resetNetworkDiscovery() {
    _networkDiscovered = false;
    NetworkConfig.resetDiscovery();
    print('🔄 Network discovery reset - will rediscover on next API call');
  }

  // Force clear all network cache and rediscover
  static Future<void> forceClearNetworkCache() async {
    print('🔄 Force clearing all network cache...');
    _networkDiscovered = false;
    NetworkConfig.resetDiscovery();
    
    // Clear cached server IP from storage
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('last_server_ip');
      await prefs.remove('last_server_timestamp');
      await prefs.remove('last_device_ip');
      print('✅ Network cache cleared from storage');
    } catch (e) {
      print('❌ Error clearing network cache: $e');
    }
    
    // Force immediate rediscovery
    await _ensureNetworkDiscovered();
  }

  // Set manual server IP (for emergency override)
  static Future<void> setManualServerIp(String ip) async {
    print('🔧 Manually setting server IP to: $ip');
    await NetworkConfig.setManualIp(ip);
    _networkDiscovered = true;
  }

  // Force immediate rediscovery
  static Future<void> forceRediscovery() async {
    _networkDiscovered = false;
    NetworkConfig.resetDiscovery();
    await _ensureNetworkDiscovered();
  }

  // Pre-discover server during app startup (call this in main.dart or splash screen)
  static Future<bool> preDiscoverServer() async {
    try {
      print('🚀 Pre-discovering server during app startup...');
      final startTime = DateTime.now();
      
      // Try ultra-fast discovery
      String? serverUrl = await NetworkConfig.quickDiscoverServer();
      
      if (serverUrl != null) {
        _networkDiscovered = true;
        final discoveryTime = DateTime.now().difference(startTime).inMilliseconds;
        print('✅ Server pre-discovered in ${discoveryTime}ms: $serverUrl');
        return true;
      } else {
        print('❌ Server pre-discovery failed - will try again on first API call');
        return false;
      }
    } catch (e) {
      print('❌ Server pre-discovery error: $e');
      return false;
    }
  }

  // Background discovery that doesn't block UI (fire and forget)
  static void backgroundDiscoverServer() {
    print('🔄 Starting background server discovery...');
    NetworkConfig.quickDiscoverServer().then((serverUrl) {
      if (serverUrl != null) {
        _networkDiscovered = true;
        print('✅ Background discovery successful: $serverUrl');
      } else {
        print('❌ Background discovery failed');
      }
    }).catchError((e) {
      print('❌ Background discovery error: $e');
    });
  }

  // Get auth token from storage
  Future<String?> _getAuthToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('auth_token');
  }

  // Save auth token to storage
  Future<void> _saveAuthToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('auth_token', token);
  }

  // Remove auth token from storage
  Future<void> _removeAuthToken() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
  }

  // Make authenticated HTTP request
  Future<Map<String, dynamic>> _makeRequest(
    String method,
    String endpoint, {
    Map<String, dynamic>? body,
    bool requiresAuth = true,
  }) async {
    try {
      // Ensure server is discovered before making request
      await _ensureNetworkDiscovered();

      final url = Uri.parse('$baseUrl$endpoint');
      print('📡 [API] Making $method request to: $url');
      print('📡 [API] Request body: $body');

      final headers = {'Content-Type': 'application/json'};

      // Add auth token if required
      if (requiresAuth) {
        final token = await _getAuthToken();
        if (token != null) {
          headers['Authorization'] = 'Bearer $token';
        }
      }

      http.Response response;
      switch (method.toUpperCase()) {
        case 'GET':
          response = await http.get(url, headers: headers);
          break;
        case 'POST':
          response = await http.post(
            url,
            headers: headers,
            body: body != null ? json.encode(body) : null,
          );
          break;
        case 'PUT':
          response = await http.put(
            url,
            headers: headers,
            body: body != null ? json.encode(body) : null,
          );
          break;
        case 'DELETE':
          response = await http.delete(url, headers: headers);
          break;
        default:
          throw Exception('Unsupported HTTP method: $method');
      }

      print('📡 [API] Response status: ${response.statusCode}');
      print('📡 [API] Response body: ${response.body}');

      final responseData = json.decode(response.body);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        print('📡 [API] Request successful');
        return responseData;
      } else {
        print('📡 [API] Request failed with status: ${response.statusCode}');
        throw ApiException(
          message: responseData['message'] ?? 'Request failed',
          statusCode: response.statusCode,
        );
      }
    } catch (e) {
      if (e is ApiException) {
        rethrow;
      }
      throw ApiException(
        message: 'Network error: ${e.toString()}',
        statusCode: 0,
      );
    }
  }

  // Health check with network discovery
  Future<bool> checkServerHealth() async {
    try {
      await _ensureNetworkDiscovered();
      final response = await http.get(Uri.parse(healthUrl));
      return response.statusCode == 200;
    } catch (e) {
      print('❌ Health check failed: $e');
      // Try to rediscover server
      NetworkConfig.resetDiscovery();
      _networkDiscovered = false;
      return false;
    }
  }

  // Authentication APIs
  Future<Map<String, dynamic>> sendOTP({
    required String fullName,
    required String hallTicket,
    required String email,
  }) async {
    print('📡 [API] sendOTP called with:');
    print('📡 [API] fullName: $fullName');
    print('📡 [API] hallTicket: $hallTicket');
    print('📡 [API] email: $email');

    final result = await _makeRequest(
      'POST',
      '/auth/register/send-otp',
      body: {'fullName': fullName, 'hallTicket': hallTicket, 'email': email},
      requiresAuth: false,
    );

    print('📡 [API] sendOTP result: $result');
    return result;
  }

  Future<Map<String, dynamic>> verifyOTP({
    required String hallTicket,
    required String email,
    required String otp,
    required String requestId,
  }) async {
    print('📡 [API] verifyOTP called with:');
    print('📡 [API] hallTicket: $hallTicket');
    print('📡 [API] email: $email');
    print('📡 [API] otp: $otp');
    print('📡 [API] requestId: $requestId');

    final result = await _makeRequest(
      'POST',
      '/auth/register/verify-otp',
      body: {
        'hallTicket': hallTicket,
        'email': email,
        'otp': otp,
        'requestId': requestId,
      },
      requiresAuth: false,
    );

    print('📡 [API] verifyOTP result: $result');
    return result;
  }

  Future<Map<String, dynamic>> completeRegistration({
    required String fullName,
    required String hallTicket,
    required String email,
    required String password,
    required bool termsAccepted,
    required String requestId,
  }) async {
    print('📡 [API] completeRegistration called with:');
    print('📡 [API] fullName: $fullName');
    print('📡 [API] hallTicket: $hallTicket');
    print('📡 [API] email: $email');
    print('📡 [API] termsAccepted: $termsAccepted');
    print('📡 [API] requestId: $requestId');

    final response = await _makeRequest(
      'POST',
      '/auth/register/complete',
      body: {
        'fullName': fullName,
        'hallTicket': hallTicket,
        'email': email,
        'password': password,
        'termsAccepted': termsAccepted,
        'requestId': requestId,
      },
      requiresAuth: false,
    );

    print('📡 [API] completeRegistration result: $response');

    // Save token if registration successful
    if (response['success'] && response['token'] != null) {
      print('📡 [API] Saving auth token...');
      await _saveAuthToken(response['token']);
      print('📡 [API] Auth token saved successfully');
    }

    return response;
  }

  Future<Map<String, dynamic>> login({
    required String hallTicket,
    required String password,
  }) async {
    print('📡 [API] login called with:');
    print('📡 [API] hallTicket: $hallTicket');
    print('📡 [API] password: [HIDDEN]');

    final response = await _makeRequest(
      'POST',
      '/auth/login',
      body: {'hallTicket': hallTicket, 'password': password},
      requiresAuth: false,
    );

    print('📡 [API] login result: $response');

    // Save token if login successful
    if (response['success'] && response['token'] != null) {
      print('📡 [API] Saving auth token...');
      await _saveAuthToken(response['token']);
      print('📡 [API] Auth token saved successfully');
    }

    return response;
  }

  Future<Map<String, dynamic>> getProfile() async {
    print('📡 [API] getProfile called');
    final result = await _makeRequest('GET', '/auth/profile');
    print('📡 [API] getProfile result: $result');
    return result;
  }

  Future<void> logout() async {
    await _removeAuthToken();
  }

  // Firebase Student APIs
  Future<Map<String, dynamic>> getStudentProfile(String hallTicket) async {
    print('📡 [API] getStudentProfile called with hallTicket: $hallTicket');
    final result = await _makeRequest('GET', '/firebase/student/$hallTicket');
    print('📡 [API] getStudentProfile result: $result');
    return result;
  }

  Future<Map<String, dynamic>> getStudentFees(String hallTicket) async {
    print('📡 [API] getStudentFees called with hallTicket: $hallTicket');
    final response = await _makeRequest(
      'GET',
      '/firebase/student/$hallTicket/fees',
    );

    print('📡 [API] getStudentFees raw response: $response');

    // Map Firebase response to expected format
    if (response['success'] && response['feeHeads'] != null) {
      final mappedResponse = {
        'success': true,
        'fees': response['feeHeads'], // Map feeHeads to fees for consistency
        'count': response['count'],
      };
      print('📡 [API] getStudentFees mapped response: $mappedResponse');
      return mappedResponse;
    }

    print('📡 [API] getStudentFees returning original response');
    return response;
  }

  // Legacy Student APIs (keeping for compatibility)
  Future<Map<String, dynamic>> getStudentDashboard(String hallTicket) async {
    return await _makeRequest('GET', '/students/dashboard/$hallTicket');
  }

  Future<Map<String, dynamic>> getStudentNotifications(
    String hallTicket,
  ) async {
    return await _makeRequest('GET', '/students/notifications/$hallTicket');
  }

  // Payment APIs

  Future<Map<String, dynamic>> createPaymentOrder({
    required String hallTicket,
    required List<Map<String, dynamic>> feeAllocations,
    required double totalAmount,
  }) async {
    return await _makeRequest(
      'POST',
      '/payments/create-order',
      body: {
        'hallTicket': hallTicket,
        'feeAllocations': feeAllocations,
        'totalAmount': totalAmount,
      },
    );
  }

  Future<Map<String, dynamic>> verifyPayment({
    required String razorpayOrderId,
    required String razorpayPaymentId,
    required String razorpaySignature,
    required String paymentId,
    required String hallTicket,
  }) async {
    return await _makeRequest(
      'POST',
      '/payments/verify',
      body: {
        'razorpay_order_id': razorpayOrderId,
        'razorpay_payment_id': razorpayPaymentId,
        'razorpay_signature': razorpaySignature,
        'paymentId': paymentId,
        'hallTicket': hallTicket,
      },
    );
  }

  Future<Map<String, dynamic>> getPaymentHistory(
    String hallTicket, {
    int page = 1,
    int limit = 10,
    String status = 'all',
  }) async {
    return await _makeRequest(
      'GET',
      '/payments/history/$hallTicket?page=$page&limit=$limit&status=$status',
    );
  }

  // New JWT-based payment history method (more secure)
  Future<Map<String, dynamic>> getPaymentHistoryWithAuth({
    int page = 1,
    int limit = 10,
    String status = 'all',
  }) async {
    return await _makeRequest(
      'GET',
      '/payments/history?page=$page&limit=$limit&status=$status',
    );
  }

  Future<Map<String, dynamic>> getTransactionDetails(String paymentId) async {
    return await _makeRequest('GET', '/payments/transaction/$paymentId');
  }

  Future<Map<String, dynamic>> generateReceipt(String paymentId) async {
    return await _makeRequest('GET', '/payments/receipt/$paymentId');
  }

  // 🚀 NEW: Record payment failure on backend
  Future<Map<String, dynamic>> recordPaymentFailure({
    required String orderId,
    required String errorCode,
    required String errorMessage,
    String? razorpayPaymentId,
  }) async {
    return await _makeRequest(
      'POST',
      '/payments/record-failure',
      body: {
        'orderId': orderId,
        'errorCode': errorCode,
        'errorMessage': errorMessage,
        'razorpayPaymentId': razorpayPaymentId,
      },
    );
  }

  // Get receipt URL for opening in browser (HTML version)
  String getReceiptUrl(String paymentId) {
    return '$baseUrl/api/payments/receipt-html/$paymentId';
  }

  // Get receipt PDF URL for downloading
  String getReceiptPdfUrl(String paymentId) {
    return '$baseUrl/api/payments/receipt-pdf/$paymentId';
  }

  // Get auth token for external use (like Dio downloads)
  Future<String?> getAuthToken() async {
    return await _getAuthToken();
  }

  // Payment callback verification endpoints
  Future<Map<String, dynamic>> verifyPaymentCallback({
    required String paymentId,
    required String orderId,
  }) async {
    return await _makeRequest(
      'POST',
      '/payments/verify-callback',
      body: {
        'paymentId': paymentId,
        'orderId': orderId,
      },
    );
  }

  Future<Map<String, dynamic>> getOrderDetails(String orderId) async {
    return await _makeRequest('GET', '/payments/order-details/$orderId');
  }

  Future<Map<String, dynamic>> retryPayment({
    required String originalOrderId,
    required String hallTicket,
    required List<Map<String, dynamic>> feeAllocations,
    required double totalAmount,
  }) async {
    return await _makeRequest(
      'POST',
      '/payments/retry-order',
      body: {
        'originalOrderId': originalOrderId,
        'hallTicket': hallTicket,
        'feeAllocations': feeAllocations,
        'totalAmount': totalAmount,
      },
    );
  }

  Future<Map<String, dynamic>> manualPaymentVerification({
    required String orderId,
    required String hallTicket,
  }) async {
    return await _makeRequest(
      'POST',
      '/payments/manual-verify',
      body: {
        'orderId': orderId,
        'hallTicket': hallTicket,
      },
    );
  }

  // Queue APIs
  Future<Map<String, dynamic>> joinQueue({
    required String hallTicket,
    required Map<String, dynamic> cartSnapshot,
  }) async {
    return await _makeRequest(
      'POST',
      '/queue/join',
      body: {'hallTicket': hallTicket, 'cartSnapshot': cartSnapshot},
    );
  }

  Future<Map<String, dynamic>> getQueueStatus(String ticketId) async {
    return await _makeRequest('GET', '/queue/status/$ticketId');
  }

  Future<Map<String, dynamic>> leaveQueue(String ticketId) async {
    return await _makeRequest('POST', '/queue/leave/$ticketId');
  }

  Future<Map<String, dynamic>> getQueueStats() async {
    return await _makeRequest('GET', '/queue/stats');
  }

  // Forgot Password APIs
  Future<Map<String, dynamic>> sendPasswordResetOTP({
    required String hallTicket,
    required String email,
  }) async {
    return await _makeRequest(
      'POST',
      '/auth/forgot-password/send-otp',
      body: {'hallTicket': hallTicket, 'email': email},
    );
  }

  Future<Map<String, dynamic>> resetPassword({
    required String hallTicket,
    required String email,
    required String otp,
    required String requestId,
    required String newPassword,
  }) async {
    return await _makeRequest(
      'POST',
      '/auth/forgot-password/reset',
      body: {
        'hallTicket': hallTicket,
        'email': email,
        'otp': otp,
        'requestId': requestId,
        'newPassword': newPassword,
      },
    );
  }
}

// Custom exception class
class ApiException implements Exception {
  final String message;
  final int statusCode;

  ApiException({required this.message, required this.statusCode});

  @override
  String toString() => 'ApiException: $message (Status: $statusCode)';
}

// Payment callback handler class
class PaymentCallbackHandler {
  final ApiService _apiService = ApiService();

  // Process success callback
  Future<PaymentCallbackResult> processSuccessCallback({
    required String paymentId,
    required String orderId,
    required String hallTicket,
  }) async {
    try {
      print('📡 [PaymentCallback] Processing success callback for payment: $paymentId');
      
      // Verify payment with backend
      final verificationResult = await _apiService.verifyPaymentCallback(
        paymentId: paymentId,
        orderId: orderId,
      );

      if (verificationResult['success'] == true) {
        print('📡 [PaymentCallback] Payment verification successful');
        return PaymentCallbackResult(
          success: true,
          message: 'Payment verified successfully',
          data: verificationResult['data'],
        );
      } else {
        print('📡 [PaymentCallback] Payment verification failed: ${verificationResult['message']}');
        return PaymentCallbackResult(
          success: false,
          message: verificationResult['message'] ?? 'Payment verification failed',
          requiresManualVerification: true,
        );
      }
    } catch (e) {
      print('📡 [PaymentCallback] Error processing success callback: $e');
      return PaymentCallbackResult(
        success: false,
        message: 'Network error during verification',
        requiresManualVerification: true,
      );
    }
  }

  // Process failure callback
  Future<PaymentCallbackResult> processFailureCallback({
    required String orderId,
    required String? errorCode,
    required String? reason,
    required bool canRetry,
  }) async {
    try {
      print('📡 [PaymentCallback] Processing failure callback for order: $orderId');
      
      // Get original order details for potential retry
      Map<String, dynamic>? orderDetails;
      if (canRetry) {
        try {
          final orderResponse = await _apiService.getOrderDetails(orderId);
          if (orderResponse['success'] == true) {
            orderDetails = orderResponse['data'];
          }
        } catch (e) {
          print('📡 [PaymentCallback] Could not fetch order details for retry: $e');
        }
      }

      return PaymentCallbackResult(
        success: false,
        message: reason ?? 'Payment failed',
        canRetry: canRetry,
        originalOrderDetails: orderDetails,
        errorCode: errorCode,
      );
    } catch (e) {
      print('📡 [PaymentCallback] Error processing failure callback: $e');
      return PaymentCallbackResult(
        success: false,
        message: 'Error processing payment failure',
        canRetry: false,
      );
    }
  }

  // Retry payment with original parameters and enhanced validation
  Future<PaymentCallbackResult> retryPayment({
    required String originalOrderId,
    required String hallTicket,
    required Map<String, dynamic> originalOrderDetails,
  }) async {
    try {
      print('📡 [PaymentCallback] Retrying payment for order: $originalOrderId');
      
      // First, get current order details to check retry eligibility
      final orderDetailsResult = await _apiService.getOrderDetails(originalOrderId);
      
      if (orderDetailsResult['success'] != true) {
        return PaymentCallbackResult(
          success: false,
          message: 'Could not retrieve original order details',
        );
      }
      
      final orderData = orderDetailsResult['data'];
      final currentRetryCount = orderData['retryCount'] ?? 0;
      
      // Check retry limits
      if (currentRetryCount >= 3) {
        return PaymentCallbackResult(
          success: false,
          message: 'Maximum retry attempts (3) exceeded',
        );
      }
      
      // Check if payment can be retried based on error type
      final canRetry = orderData['canRetry'] ?? true;
      if (!canRetry) {
        final errorCategory = orderData['errorCategory'] ?? 'unknown';
        String message = 'Payment cannot be retried';
        
        switch (errorCategory.toLowerCase()) {
          case 'card':
            message = 'Card was declined. Please try a different payment method.';
            break;
          case 'funds':
            message = 'Insufficient funds. Please add money to your account or use a different payment method.';
            break;
          case 'auth':
            message = 'Authentication failed. Please try a different payment method.';
            break;
          case 'bank':
            message = 'Bank declined the transaction. Please contact your bank or try a different payment method.';
            break;
          default:
            message = orderData['userFriendlyMessage'] ?? 'Payment cannot be retried due to the error type.';
        }
        
        return PaymentCallbackResult(
          success: false,
          message: message,
        );
      }
      
      // Prepare fee allocations from original order details
      final feeAllocations = List<Map<String, dynamic>>.from(
        originalOrderDetails['allocations'] ?? orderData['allocations'] ?? []
      );
      final totalAmount = (originalOrderDetails['amount'] ?? orderData['amount'] ?? 0.0).toDouble();
      
      if (feeAllocations.isEmpty || totalAmount <= 0) {
        return PaymentCallbackResult(
          success: false,
          message: 'Invalid payment details for retry',
        );
      }

      print('📡 [PaymentCallback] Creating retry payment (attempt ${currentRetryCount + 1}/3)');
      
      final retryResult = await _apiService.retryPayment(
        originalOrderId: originalOrderId,
        hallTicket: hallTicket,
        feeAllocations: feeAllocations,
        totalAmount: totalAmount,
      );

      if (retryResult['success'] == true) {
        final retryCount = retryResult['retryCount'] ?? (currentRetryCount + 1);
        print('📡 [PaymentCallback] Retry payment order created successfully (attempt $retryCount)');
        
        return PaymentCallbackResult(
          success: true,
          message: 'Retry payment initiated (attempt $retryCount of 3)',
          data: {
            ...retryResult,
            'retryCount': retryCount,
            'originalOrderId': originalOrderId,
          },
        );
      } else {
        print('📡 [PaymentCallback] Retry payment failed: ${retryResult['message']}');
        
        // Check if it's a retry limit error
        if (retryResult['message']?.contains('Maximum retry attempts') == true) {
          return PaymentCallbackResult(
            success: false,
            message: 'Maximum retry attempts reached. Please try a different payment method.',
          );
        }
        
        return PaymentCallbackResult(
          success: false,
          message: retryResult['message'] ?? 'Failed to create retry payment',
        );
      }
    } catch (e) {
      print('📡 [PaymentCallback] Error during payment retry: $e');
      
      // Provide more specific error messages
      String errorMessage = 'Network error during retry';
      if (e.toString().contains('timeout')) {
        errorMessage = 'Request timed out. Please check your internet connection and try again.';
      } else if (e.toString().contains('connection')) {
        errorMessage = 'Connection error. Please check your internet connection.';
      }
      
      return PaymentCallbackResult(
        success: false,
        message: errorMessage,
      );
    }
  }

  // Manual payment verification for fallback scenarios
  Future<PaymentCallbackResult> manualVerification({
    required String orderId,
    required String hallTicket,
  }) async {
    try {
      print('📡 [PaymentCallback] Performing manual verification for order: $orderId');
      
      final verificationResult = await _apiService.manualPaymentVerification(
        orderId: orderId,
        hallTicket: hallTicket,
      );

      if (verificationResult['success'] == true) {
        print('📡 [PaymentCallback] Manual verification successful');
        return PaymentCallbackResult(
          success: true,
          message: 'Payment verified manually',
          data: verificationResult['data'],
        );
      } else {
        print('📡 [PaymentCallback] Manual verification failed: ${verificationResult['message']}');
        return PaymentCallbackResult(
          success: false,
          message: verificationResult['message'] ?? 'Manual verification failed',
        );
      }
    } catch (e) {
      print('📡 [PaymentCallback] Error during manual verification: $e');
      return PaymentCallbackResult(
        success: false,
        message: 'Network error during manual verification',
      );
    }
  }

  // Check payment status periodically (for polling scenarios)
  Future<PaymentCallbackResult> checkPaymentStatus({
    required String orderId,
    required String hallTicket,
  }) async {
    try {
      print('📡 [PaymentCallback] Checking payment status for order: $orderId');
      
      final statusResult = await _apiService.getOrderDetails(orderId);
      
      if (statusResult['success'] == true) {
        final orderData = statusResult['data'];
        final paymentStatus = orderData['status'];
        
        if (paymentStatus == 'completed' || paymentStatus == 'paid') {
          return PaymentCallbackResult(
            success: true,
            message: 'Payment completed',
            data: orderData,
          );
        } else if (paymentStatus == 'failed') {
          return PaymentCallbackResult(
            success: false,
            message: orderData['failureReason'] ?? 'Payment failed',
            canRetry: orderData['canRetry'] ?? false,
          );
        } else {
          return PaymentCallbackResult(
            success: false,
            message: 'Payment still pending',
            isPending: true,
          );
        }
      } else {
        return PaymentCallbackResult(
          success: false,
          message: 'Could not check payment status',
        );
      }
    } catch (e) {
      print('📡 [PaymentCallback] Error checking payment status: $e');
      return PaymentCallbackResult(
        success: false,
        message: 'Network error while checking status',
      );
    }
  }
}

// Result class for payment callback operations
class PaymentCallbackResult {
  final bool success;
  final String message;
  final Map<String, dynamic>? data;
  final bool canRetry;
  final bool requiresManualVerification;
  final bool isPending;
  final Map<String, dynamic>? originalOrderDetails;
  final String? errorCode;

  PaymentCallbackResult({
    required this.success,
    required this.message,
    this.data,
    this.canRetry = false,
    this.requiresManualVerification = false,
    this.isPending = false,
    this.originalOrderDetails,
    this.errorCode,
  });

  @override
  String toString() {
    return 'PaymentCallbackResult(success: $success, message: $message, canRetry: $canRetry, requiresManualVerification: $requiresManualVerification)';
  }
}
