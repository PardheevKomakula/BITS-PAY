import 'package:razorpay_flutter/razorpay_flutter.dart';
import 'api_service.dart';
import '../utils/app_logger.dart';

class RazorpayService {
  static final Razorpay _razorpay = Razorpay();

  // Callbacks
  static Function(PaymentSuccessResponse)? _onPaymentSuccess;
  static Function(PaymentFailureResponse)? _onPaymentError;
  static Function(ExternalWalletResponse)? _onExternalWallet;

  // --------------------------------------------------
  // INITIALIZE
  // --------------------------------------------------
  static void initialize({
    Function(PaymentSuccessResponse)? onPaymentSuccess,
    Function(PaymentFailureResponse)? onPaymentError,
    Function(ExternalWalletResponse)? onExternalWallet,
  }) {
    _onPaymentSuccess = onPaymentSuccess;
    _onPaymentError = onPaymentError;
    _onExternalWallet = onExternalWallet;

    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _handlePaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _handlePaymentError);
    _razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, _handleExternalWallet);
  }

  static void _handlePaymentSuccess(PaymentSuccessResponse response) {
    AppLogger.info('🎉 Payment Success');
    AppLogger.info('   Payment ID: ${response.paymentId}');
    AppLogger.info('   Order ID: ${response.orderId}');
    AppLogger.info('   Signature: ${response.signature}');
    _onPaymentSuccess?.call(response);
  }

  static void _handlePaymentError(PaymentFailureResponse response) {
    AppLogger.error('❌ Payment Failed');
    AppLogger.error('   Code: ${response.code}');
    AppLogger.error('   Message: ${response.message}');
    _onPaymentError?.call(response);
  }

  static void _handleExternalWallet(ExternalWalletResponse response) {
    AppLogger.info('💳 External Wallet Selected: ${response.walletName}');
    _onExternalWallet?.call(response);
  }

  // --------------------------------------------------
  // CREATE ORDER (BACKEND)
  // --------------------------------------------------
  static Future<Map<String, dynamic>?> createOrder({
    required String hallTicket,
    required List<Map<String, dynamic>> feeAllocations,
    required double totalAmount,
    required String studentEmail, // Added to match existing usage if needed, or I'll remove from call site
    required String studentName,  // Added to match existing usage if needed
  }) async {
    try {
      AppLogger.info('🔍 Creating Razorpay Order');
      AppLogger.info('   Hall Ticket: $hallTicket');
      AppLogger.info('   Total: ₹$totalAmount');

      final apiService = ApiService();
      return await apiService.createPaymentOrder(
        hallTicket: hallTicket,
        feeAllocations: feeAllocations,
        totalAmount: totalAmount,
      );
    } catch (e) {
      AppLogger.error('❌ Order creation failed: $e');
      return null;
    }
  }

  // --------------------------------------------------
  // OPEN PAYMENT (UPI FIXED)
  // --------------------------------------------------
  static void openPayment({
    required String orderId,
    required String keyId,
    required int amountPaise,
    required String name,
    required String description,
    required String studentEmail,
    required String studentPhone,
    Map<String, String>? notes, // Added optional notes to prevent breaking if possible, but user code didn't have it.
                                // Actually, I should stick to user code but add params to avoid breaking call site too much?
                                // No, I will adapt call site.
  }) {
    AppLogger.info('💰 Opening Razorpay');
    AppLogger.info('   Amount: ₹${(amountPaise / 100).toStringAsFixed(2)}');

    final options = {
      'key': keyId,
      'order_id': orderId,
      'amount': amountPaise,
      'currency': 'INR',
      'name': name,
      'description': description,

      // ✅ REQUIRED: Explicitly enable UPI
      'method': {
        'upi': true,
        'card': true,
        'netbanking': true,
        'wallet': true,
      },

      'prefill': {
        'email': studentEmail,
        'contact': studentPhone,
      },

      'theme': {
        'color': '#0A2647',
      },

      'modal': {
        'backdropclose': false,
        'escape': false,
        'confirm_close': true,
      },

      'readonly': {
        'email': true,
        'contact': true,
      },
    };
    
    if (notes != null) {
      options['notes'] = notes;
    }

    try {
      _razorpay.open(options);
      AppLogger.info('✅ Razorpay opened (UPI ENABLED)');
    } catch (e) {
      AppLogger.error('❌ Razorpay open error: $e');
    }
  }

  // --------------------------------------------------
  // VERIFY PAYMENT (BACKEND)
  // --------------------------------------------------
  static Future<bool> verifyPayment({
    required String razorpayOrderId,
    required String razorpayPaymentId,
    required String razorpaySignature,
    required String paymentId,
    required String hallTicket,
  }) async {
    try {
      final apiService = ApiService();
      final response = await apiService.verifyPayment(
        razorpayOrderId: razorpayOrderId,
        razorpayPaymentId: razorpayPaymentId,
        razorpaySignature: razorpaySignature,
        paymentId: paymentId,
        hallTicket: hallTicket,
      );

      return response['success'] == true;
    } catch (e) {
      AppLogger.error('❌ Payment verification failed: $e');
      return false;
    }
  }

  // 🚀 NEW: Record payment failure on backend
  static Future<Map<String, dynamic>> recordPaymentFailure({
    required String orderId,
    required String errorCode,
    required String errorMessage,
    String? razorpayPaymentId,
  }) async {
    try {
      AppLogger.info('📝 Recording payment failure on backend...');
      AppLogger.info('   Order ID: $orderId');
      AppLogger.info('   Error Code: $errorCode');
      AppLogger.info('   Error Message: $errorMessage');

      final apiService = ApiService();
      final response = await apiService.recordPaymentFailure(
        orderId: orderId,
        errorCode: errorCode,
        errorMessage: errorMessage,
        razorpayPaymentId: razorpayPaymentId,
      );

      if (response['success'] == true) {
        AppLogger.info('✅ Payment failure recorded successfully');
        AppLogger.info('   Transaction ID: ${response['transactionId']}');
      } else {
        AppLogger.error('❌ Failed to record payment failure: ${response['message']}');
      }

      return response;
    } catch (e) {
      AppLogger.error('❌ Exception recording payment failure: $e');
      return {
        'success': false,
        'message': 'Failed to record payment failure: ${e.toString()}',
      };
    }
  }

  // --------------------------------------------------
  // CLEANUP
  // --------------------------------------------------
  static void dispose() {
    _razorpay.clear();
  }
}
