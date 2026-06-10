import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class DeepLinkHandler {
  static const MethodChannel _channel = MethodChannel('bitspay/deep_links');
  static StreamController<Uri>? _linkStreamController;
  static Stream<Uri>? _linkStream;

  // Initialize deep link handling
  static void initialize() {
    _linkStreamController = StreamController<Uri>.broadcast();
    _linkStream = _linkStreamController!.stream;

    // Listen for incoming links when app is already running
    _channel.setMethodCallHandler(_handleMethodCall);

    // Get initial link when app is launched from a deep link
    _getInitialLink();
  }

  // Get the stream of incoming deep links
  static Stream<Uri>? get linkStream => _linkStream;

  // Handle method calls from native platforms
  static Future<dynamic> _handleMethodCall(MethodCall call) async {
    switch (call.method) {
      case 'onLink':
        final String link = call.arguments;
        final Uri uri = Uri.parse(link);
        _linkStreamController?.add(uri);
        break;
    }
  }

  // Get initial link when app is launched from deep link
  static Future<void> _getInitialLink() async {
    try {
      final String? initialLink = await _channel.invokeMethod('getInitialLink');
      if (initialLink != null) {
        final Uri uri = Uri.parse(initialLink);
        _linkStreamController?.add(uri);
      }
    } on PlatformException catch (e) {
      print('Failed to get initial link: ${e.message}');
    }
  }

  // Parse payment callback parameters from URI
  static PaymentCallbackData? parsePaymentCallback(Uri uri) {
    try {
      // Handle different callback URL formats
      if (uri.path.contains('payment-success') ||
          uri.path.contains('payment-failure')) {
        final bool isSuccess = uri.path.contains('payment-success');

        return PaymentCallbackData(
          isSuccess: isSuccess,
          paymentId: uri.queryParameters['payment_id'],
          orderId: uri.queryParameters['order_id'],
          reason: uri.queryParameters['reason'],
          errorCode: uri.queryParameters['code'],
          canRetry: uri.queryParameters['can_retry'] == 'true',
          actionText: uri.queryParameters['action'],
          errorCategory: uri.queryParameters['category'],
        );
      }

      // Handle custom scheme callbacks (bitspay://)
      if (uri.scheme == 'bitspay') {
        if (uri.host == 'payment-success' || uri.host == 'payment-failure') {
          final bool isSuccess = uri.host == 'payment-success';

          return PaymentCallbackData(
            isSuccess: isSuccess,
            paymentId: uri.queryParameters['payment_id'],
            orderId: uri.queryParameters['order_id'],
            reason: uri.queryParameters['reason'],
            errorCode: uri.queryParameters['code'],
            canRetry: uri.queryParameters['can_retry'] == 'true',
            actionText: uri.queryParameters['action'],
            errorCategory: uri.queryParameters['category'],
          );
        }
      }

      return null;
    } catch (e) {
      print('Error parsing payment callback: $e');
      return null;
    }
  }

  // Navigate to appropriate screen based on callback data
  static void handlePaymentCallback(
    BuildContext context,
    PaymentCallbackData callbackData,
  ) {
    if (callbackData.isSuccess) {
      // Navigate to payment success screen
      Navigator.pushNamed(context, '/payment-success', arguments: callbackData);
    } else {
      // Navigate to payment failure screen
      Navigator.pushNamed(context, '/payment-failure', arguments: callbackData);
    }
  }

  // Dispose resources
  static void dispose() {
    _linkStreamController?.close();
    _linkStreamController = null;
    _linkStream = null;
  }
}

// Data class for payment callback information
class PaymentCallbackData {
  final bool isSuccess;
  final String? paymentId;
  final String? orderId;
  final String? reason;
  final String? errorCode;
  final bool canRetry;
  final String? actionText;
  final String? errorCategory;
  final Map<String, dynamic>? originalOrderDetails;

  PaymentCallbackData({
    required this.isSuccess,
    this.paymentId,
    this.orderId,
    this.reason,
    this.errorCode,
    this.canRetry = false,
    this.actionText,
    this.errorCategory,
    this.originalOrderDetails,
  });

  @override
  String toString() {
    return 'PaymentCallbackData(isSuccess: $isSuccess, paymentId: $paymentId, orderId: $orderId, reason: $reason, errorCode: $errorCode, canRetry: $canRetry, originalOrderDetails: $originalOrderDetails)';
  }
}
