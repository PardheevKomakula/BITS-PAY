import 'package:flutter/material.dart';
import '../utils/deep_link_handler.dart';

class PaymentFailureScreen extends StatefulWidget {
  const PaymentFailureScreen({super.key});

  @override
  State<PaymentFailureScreen> createState() => _PaymentFailureScreenState();
}

class _PaymentFailureScreenState extends State<PaymentFailureScreen>
    with TickerProviderStateMixin {
  late AnimationController _animationController;
  late Animation<double> _shakeAnimation;
  late Animation<double> _fadeAnimation;

  PaymentCallbackData? callbackData;
  bool isRetrying = false;

  @override
  void initState() {
    super.initState();
    _setupAnimations();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Get callback data from route arguments
    final args = ModalRoute.of(context)?.settings.arguments;
    if (args is PaymentCallbackData) {
      callbackData = args;
    }
  }

  void _setupAnimations() {
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 800),
      vsync: this,
    );

    _shakeAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.elasticOut),
    );

    _fadeAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeIn),
    );

    _animationController.forward();
  }

  Future<void> _retryPayment() async {
    if (callbackData?.canRetry != true) {
      _showRetryNotAllowedDialog();
      return;
    }

    setState(() {
      isRetrying = true;
    });

    try {
      // Navigate back to payment screen with original order details
      Navigator.pushNamedAndRemoveUntil(
        context, 
        '/payment', 
        (route) => false,
        arguments: callbackData?.originalOrderDetails,
      );
    } catch (e) {
      setState(() {
        isRetrying = false;
      });

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to retry payment: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  void _showRetryNotAllowedDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Retry Not Available'),
        content: Text(
          'This payment cannot be retried automatically. ${callbackData?.actionText ?? "Please try a different payment method or contact support."}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  Color _getErrorColor() {
    switch (callbackData?.errorCategory) {
      case 'network':
        return Colors.orange;
      case 'card':
        return Colors.red;
      case 'auth':
        return Colors.purple;
      case 'bank':
        return Colors.indigo;
      default:
        return Colors.red;
    }
  }

  IconData _getErrorIcon() {
    switch (callbackData?.errorCategory) {
      case 'network':
        return Icons.wifi_off;
      case 'card':
        return Icons.credit_card_off;
      case 'auth':
        return Icons.security;
      case 'bank':
        return Icons.account_balance;
      default:
        return Icons.error;
    }
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final errorColor = _getErrorColor();

    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop) {
          // Handle back button - go to home instead of exiting app
          Navigator.pushNamedAndRemoveUntil(context, '/main', (route) => false);
        }
      },
      child: Scaffold(
        backgroundColor: errorColor.withValues(alpha: 0.05),
        appBar: AppBar(
          title: const Text('Payment Failed'),
          backgroundColor: errorColor,
          foregroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back),
            onPressed: () {
              Navigator.pushNamedAndRemoveUntil(
                context,
                '/main',
                (route) => false,
              );
            },
          ),
        ),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16.0),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minHeight:
                    MediaQuery.of(context).size.height -
                    MediaQuery.of(context).padding.top -
                    kToolbarHeight -
                    32,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.start,
                children: [
                  // Failure Animation
                  AnimatedBuilder(
                    animation: _animationController,
                    builder: (context, child) {
                      return Transform.translate(
                        offset: Offset(
                          _shakeAnimation.value *
                              10 *
                              ((_animationController.value * 4) % 1 - 0.5).sign,
                          0,
                        ),
                        child: FadeTransition(
                          opacity: _fadeAnimation,
                          child: Container(
                            width: 120,
                            height: 120,
                            decoration: BoxDecoration(
                              color: errorColor,
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: errorColor.withValues(alpha: 0.3),
                                  blurRadius: 20,
                                  spreadRadius: 5,
                                ),
                              ],
                            ),
                            child: Icon(
                              _getErrorIcon(),
                              color: Colors.white,
                              size: 60,
                            ),
                          ),
                        ),
                      );
                    },
                  ),

                  const SizedBox(height: 32),

                  // Error Message
                  Text(
                    'Payment Failed',
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                      color: errorColor,
                      fontWeight: FontWeight.bold,
                    ),
                  ),

                  const SizedBox(height: 16),

                  // User-friendly error message
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: errorColor.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: errorColor.withValues(alpha: 0.3),
                      ),
                    ),
                    child: Column(
                      children: [
                        Text(
                          callbackData?.reason ??
                              'Payment could not be processed',
                          style: Theme.of(context).textTheme.bodyLarge
                              ?.copyWith(
                                color: errorColor.withValues(alpha: 0.8),
                                fontWeight: FontWeight.w500,
                              ),
                          textAlign: TextAlign.center,
                        ),
                        if (callbackData?.actionText != null) ...[
                          const SizedBox(height: 8),
                          Text(
                            callbackData!.actionText!,
                            style: Theme.of(context).textTheme.bodyMedium
                                ?.copyWith(color: Colors.grey.shade600),
                            textAlign: TextAlign.center,
                          ),
                        ],
                      ],
                    ),
                  ),

                  const SizedBox(height: 32),

                  // Failure Details Card
                  if (callbackData != null) ...[
                    Card(
                      elevation: 4,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(16.0),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Failure Details',
                              style: Theme.of(context).textTheme.titleMedium
                                  ?.copyWith(fontWeight: FontWeight.bold),
                            ),
                            const SizedBox(height: 12),
                            if (callbackData!.orderId != null) ...[
                              _buildDetailRow(
                                'Order ID',
                                callbackData!.orderId!,
                              ),
                              const SizedBox(height: 8),
                            ],
                            if (callbackData!.errorCode != null) ...[
                              _buildDetailRow(
                                'Error Code',
                                callbackData!.errorCode!,
                              ),
                              const SizedBox(height: 8),
                            ],
                            _buildDetailRow(
                              'Category',
                              _getErrorCategoryDisplay(),
                            ),
                            const SizedBox(height: 8),
                            _buildDetailRow(
                              'Can Retry',
                              callbackData!.canRetry ? 'Yes' : 'No',
                            ),
                            const SizedBox(height: 8),
                            _buildDetailRow(
                              'Time',
                              DateTime.now().toString().substring(0, 19),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                  ],

                  // Action Buttons
                  Column(
                    children: [
                      // Retry Button (if allowed)
                      if (callbackData?.canRetry == true) ...[
                        SizedBox(
                          width: double.infinity,
                          child: ElevatedButton.icon(
                            onPressed: isRetrying ? null : _retryPayment,
                            icon: isRetrying
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      valueColor: AlwaysStoppedAnimation<Color>(
                                        Colors.white,
                                      ),
                                    ),
                                  )
                                : const Icon(Icons.refresh),
                            label: Text(
                              isRetrying ? 'Retrying...' : 'Retry Payment',
                            ),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: errorColor,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(vertical: 16),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(8),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],

                      // Try Different Method Button
                      SizedBox(
                        width: double.infinity,
                        child: OutlinedButton.icon(
                          onPressed: () {
                            Navigator.pushNamedAndRemoveUntil(
                              context,
                              '/payment',
                              (route) => false,
                            );
                          },
                          icon: const Icon(Icons.payment),
                          label: const Text('Try Different Payment Method'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: errorColor,
                            side: BorderSide(color: errorColor),
                            padding: const EdgeInsets.symmetric(vertical: 16),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                        ),
                      ),

                      const SizedBox(height: 12),

                      // Back to Home Button
                      SizedBox(
                        width: double.infinity,
                        child: TextButton.icon(
                          onPressed: () {
                            Navigator.pushNamedAndRemoveUntil(
                              context,
                              '/main',
                              (route) => false,
                            );
                          },
                          icon: const Icon(Icons.home),
                          label: const Text('Back to Home'),
                          style: TextButton.styleFrom(
                            foregroundColor: Colors.grey.shade600,
                            padding: const EdgeInsets.symmetric(vertical: 16),
                          ),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 24), // Extra padding at bottom
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  String _getErrorCategoryDisplay() {
    switch (callbackData?.errorCategory) {
      case 'network':
        return 'Network Issue';
      case 'card':
        return 'Card Problem';
      case 'auth':
        return 'Authentication';
      case 'bank':
        return 'Bank Issue';
      case 'funds':
        return 'Insufficient Funds';
      case 'gateway':
        return 'Gateway Error';
      default:
        return 'Payment Error';
    }
  }

  Widget _buildDetailRow(String label, String value) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 100,
          child: Text(
            '$label:',
            style: const TextStyle(
              fontWeight: FontWeight.w500,
              color: Colors.grey,
            ),
          ),
        ),
        Expanded(
          child: Text(
            value,
            style: const TextStyle(fontWeight: FontWeight.w500),
          ),
        ),
      ],
    );
  }
}
