import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import 'package:animate_do/animate_do.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../providers/app_state.dart';
import '../models/fee_head.dart';
import '../services/razorpay_service.dart';
import '../utils/payment_validator.dart';
import '../utils/app_logger.dart';
import '../utils/deep_link_handler.dart';
import 'payment_failure_screen.dart';

// Helper class for payment validation results
class PaymentValidationResult {
  final bool isValid;
  final String errorMessage;
  final bool showBreakdown;

  PaymentValidationResult({
    required this.isValid,
    required this.errorMessage,
    required this.showBreakdown,
  });
}

class PayNowScreen extends StatefulWidget {
  const PayNowScreen({super.key});

  @override
  State<PayNowScreen> createState() => _PayNowScreenState();
}

class _PayNowScreenState extends State<PayNowScreen>
    with TickerProviderStateMixin {
  late AnimationController _pulseController;
  late Animation<double> _pulseAnimation;
  late AnimationController _shakeController;
  late Animation<double> _shakeAnimation;

  final Map<String, TextEditingController> _amountControllers = {};
  final Map<String, FocusNode> _amountFocusNodes = {};
  final Map<String, bool> _selectedFees = {};
  final Set<String> _cappedAmounts =
      {}; // Track which fees have been capped to prevent spam notifications

  bool _isLoading = false;
  final bool _isInQueue = false;
  int _queuePosition = 0;
  int _queueETA = 0;
  String? _errorMessage;
  double _totalSelectedAmount = 0.0;
  String? _currentPaymentId;
  String?
  _currentOrderId; // 🚀 NEW: Store Razorpay order ID for failure recording
  List<String> _calculationErrors = [];
  Map<String, double> _selectedAmountsBreakdown = {};

  @override
  void initState() {
    super.initState();

    // Initialize Razorpay with callbacks
    RazorpayService.initialize(
      onPaymentSuccess: _handlePaymentSuccess,
      onPaymentError: _handlePaymentError,
      onExternalWallet: (response) {
        AppLogger.info('External wallet selected: ${response.walletName}');
      },
    );

    _pulseController = AnimationController(
      duration: const Duration(milliseconds: 1500),
      vsync: this,
    )..repeat(reverse: true);
    _pulseAnimation = Tween<double>(begin: 1.0, end: 1.05).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );

    _shakeController = AnimationController(
      duration: const Duration(milliseconds: 500),
      vsync: this,
    );
    _shakeAnimation = Tween<double>(begin: 0, end: 10).animate(
      CurvedAnimation(parent: _shakeController, curve: Curves.elasticIn),
    );

    // Controllers will be initialized in didChangeDependencies when context is available
  }

  bool _isRetryDataLoaded = false;
  bool _isControllersInitialized = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();

    // Initialize controllers first (when context is available)
    // We check if feeHeads are actually loaded before marking as initialized
    final feeHeads = context.read<AppState>().feeHeads;
    if (!_isControllersInitialized || (feeHeads.isNotEmpty && _amountControllers.isEmpty)) {
      _initializeControllers();
      if (feeHeads.isNotEmpty) {
        _isControllersInitialized = true;
      }
    }

    // Then handle retry data
    if (!_isRetryDataLoaded) {
      _checkAndPrefillRetryData();
    }
  }

  void _checkAndPrefillRetryData() {
    final args = ModalRoute.of(context)?.settings.arguments;
    if (args is Map<String, dynamic> && args.containsKey('feeAllocations')) {
      try {
        final feeAllocations = args['feeAllocations'] as List;
        AppLogger.info(
          '🔄 Smart Retry: Pre-filling ${feeAllocations.length} fees',
        );

        bool dataChanged = false;

        for (final allocation in feeAllocations) {
          if (allocation is Map<String, dynamic>) {
            final feeId = allocation['feeHeadId'];
            final amount = allocation['amount'];

            if (feeId != null && amount != null) {
              // Update controller text
              if (_amountControllers.containsKey(feeId)) {
                _amountControllers[feeId]?.text = amount.toString();
                _selectedFees[feeId] = true;
                dataChanged = true;
              }
            }
          }
        }

        if (dataChanged) {
          _calculateTotal();
          AppLogger.info('✅ Smart Retry: Data pre-filled successfully');
        }
        _isRetryDataLoaded = true;
      } catch (e) {
        AppLogger.error('❌ Smart Retry Error: $e');
      }
    }
  }

  void _initializeControllers() {
    final feeHeads = context.read<AppState>().feeHeads;
    print(
      '🔧 [DEBUG] Initializing controllers for ${feeHeads.length} fee heads',
    );

    for (final feeHead in feeHeads) {
      _amountControllers[feeHead.id] = TextEditingController(
        text: '', // Start with empty field instead of auto-filling
      );
      _amountFocusNodes[feeHead.id] = FocusNode();
      _selectedFees[feeHead.id] = false; // Start unselected
      print(
        '🔧 [DEBUG] Created controller for ${feeHead.name} (${feeHead.id})',
      );
    }

    print('🔧 [DEBUG] Total controllers created: ${_amountControllers.length}');

    // Initialize state without triggering calculation
    _totalSelectedAmount = 0.0;
    _calculationErrors = [];
    _selectedAmountsBreakdown = {};
  }

  @override
  void dispose() {
    RazorpayService.dispose();
    _pulseController.dispose();
    _shakeController.dispose();
    for (final controller in _amountControllers.values) {
      controller.dispose();
    }
    for (final focusNode in _amountFocusNodes.values) {
      focusNode.dispose();
    }
    super.dispose();
  }

  void _calculateTotal({String? activeFeeId, String? activeValue}) {
    _calculateTotalSync(activeFeeId: activeFeeId, activeValue: activeValue);
  }

  void _calculateTotalSync({String? activeFeeId, String? activeValue}) {
    print('🔄 Calculating Total... Active: $activeFeeId = $activeValue');
    double total = 0.0;
    List<String> calculationErrors = [];
    Map<String, double> selectedAmounts = {};
    Map<String, String> validationStatus = {};

    // Process all selected fees
    for (final entry in _selectedFees.entries) {
      if (entry.value) {
        final feeId = entry.key;
        
        // Use active value if this is the fee being edited
        String amountText;
        if (feeId == activeFeeId && activeValue != null) {
          amountText = activeValue;
        } else {
          // Fallback to controller text, or '0' if controller missing (shouldn't happen)
          amountText = _amountControllers[feeId]?.text ?? '0';
        }

        // Use robust parsing that handles commas/spaces
        final amount = PaymentValidator.parseAmount(amountText) ?? 0.0;
        print('   - Fee: $feeId, Text: "$amountText", Parsed: $amount');

        final feeHead = context.read<AppState>().feeHeads.firstWhere(
          (f) => f.id == feeId,
        );

        // Always add to total for display, even if invalid (unless 0/empty)
        if (amount > 0) {
          total += amount;
          selectedAmounts[feeId] = amount;
        }

        // Enhanced validation with detailed feedback
        if (amount <= 0) {
          // Only auto-deselect if it's NOT the active fee (to allow typing)
          if (feeId == activeFeeId) {
             // User is typing, don't show error yet
          } else {
             // User left it empty, treat as not selected for calculation
             continue;
          }
        } else if (amount < 100) {
          calculationErrors.add('Minimum ₹100 required for ${feeHead.name}');
          validationStatus[feeId] = 'below_minimum';
        } else if (amount > feeHead.due) {
          calculationErrors.add(
            'Amount exceeds ₹${NumberFormat('#,##0').format(feeHead.due)} due for ${feeHead.name}',
          );
          validationStatus[feeId] = 'exceeds_due';
        } else {
          // Valid amount
          validationStatus[feeId] = 'valid';
        }
      }
    }

    print('🔄 Final total calculated: $total');
    print('🔄 Selected amounts: $selectedAmounts');
    print('🔄 Calculation errors: $calculationErrors');

    // Update state (this will be called within setState when needed)
    _totalSelectedAmount = total;
    _calculationErrors = calculationErrors;
    _selectedAmountsBreakdown = selectedAmounts;

    // Provide feedback (only if not within setState)
    if (activeFeeId == null) {
      _provideFeedback(calculationErrors, validationStatus);
    }
  }

  void _provideFeedback(
    List<String> errors,
    Map<String, String> validationStatus,
  ) {
    // Only show critical errors that prevent payment
    final criticalErrors = errors
        .where(
          (error) =>
              error.contains('exceeds') || error.contains('Enter amount'),
        )
        .toList();

    if (criticalErrors.isNotEmpty && mounted) {
      // Show only the first critical error to avoid spam
      _showValidationMessage(criticalErrors.first, isError: true);
    }

    // Show success feedback for auto-selections
    final autoSelected = validationStatus.entries
        .where((entry) => entry.value == 'auto_selected')
        .toList();

    if (autoSelected.isNotEmpty && mounted) {
      final feeNames = autoSelected
          .map((entry) => _getFeeHeadName(entry.key))
          .join(', ');
      _showValidationMessage('Auto-selected: $feeNames', isError: false);
    }
  }

  String _getFeeHeadName(String feeId) {
    try {
      return context
          .read<AppState>()
          .feeHeads
          .firstWhere((f) => f.id == feeId)
          .name;
    } catch (e) {
      return 'Fee';
    }
  }

  void _showCalculationErrors(List<String> errors) {
    if (errors.isEmpty) return;

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.warning_rounded, color: Colors.white),
                SizedBox(width: 8),
                Text(
                  'Calculation Issues:',
                  style: TextStyle(fontWeight: FontWeight.bold),
                ),
              ],
            ),
            const SizedBox(height: 4),
            ...errors.map(
              (error) => Padding(
                padding: const EdgeInsets.only(left: 28, top: 2),
                child: Text('• $error', style: const TextStyle(fontSize: 12)),
              ),
            ),
          ],
        ),
        backgroundColor: Colors.orange,
        behavior: SnackBarBehavior.floating,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(12)),
        ),
        margin: const EdgeInsets.all(16),
        duration: const Duration(seconds: 4),
        action: SnackBarAction(
          label: 'Fix Issues',
          textColor: Colors.white,
          onPressed: _showCalculationBreakdown,
        ),
      ),
    );
  }

  void _showCalculationBreakdown() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        padding: const EdgeInsets.all(20),
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header
            Row(
              children: [
                const Icon(Icons.calculate_rounded, color: Color(0xFF0A2647)),
                const SizedBox(width: 12),
                const Text(
                  'Payment Calculation',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF0A2647),
                  ),
                ),
                const Spacer(),
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.close_rounded),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // Calculation breakdown
            if (_selectedAmountsBreakdown.isNotEmpty) ...[
              const Text(
                'Valid Amounts:',
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: Colors.green,
                ),
              ),
              const SizedBox(height: 8),
              ..._selectedAmountsBreakdown.entries.map((entry) {
                final feeName = _getFeeHeadName(entry.key);
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.check_circle,
                        color: Colors.green,
                        size: 16,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          feeName.isNotEmpty ? feeName : 'Unknown Fee',
                        ),
                      ),
                      Text(
                        '₹${NumberFormat('#,##0').format(entry.value)}',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                );
              }),
              const Divider(),
            ],

            // Errors
            if (_calculationErrors.isNotEmpty) ...[
              const Text(
                'Issues to Fix:',
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: Colors.red,
                ),
              ),
              const SizedBox(height: 8),
              ..._calculationErrors.map(
                (error) => Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(Icons.error, color: Colors.red, size: 16),
                      const SizedBox(width: 8),
                      Expanded(child: Text(error)),
                    ],
                  ),
                ),
              ),
              const Divider(),
            ],

            // Total
            Row(
              children: [
                const Text(
                  'Total Amount:',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
                const Spacer(),
                Text(
                  '₹${NumberFormat('#,##0').format(_totalSelectedAmount)}',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF0A2647),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => Navigator.pop(context),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF0A2647),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
                child: const Text(
                  'Got it',
                  style: TextStyle(color: Colors.white),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showValidationMessage(String message, {bool isError = true}) {
    if (!mounted) return;

    // Clear existing snackbars to prevent stacking/looping visual effect
    ScaffoldMessenger.of(context).hideCurrentSnackBar();

    // Use different display methods based on error type
    if (isError) {
      // Critical errors - show as snackbar
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              Icon(Icons.error_rounded, color: Colors.white),
              const SizedBox(width: 12),
              Expanded(child: Text(message)),
            ],
          ),
          backgroundColor: Colors.red,
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          margin: const EdgeInsets.all(16),
          duration: const Duration(seconds: 3),
        ),
      );
    } else {
      // Info messages - show as brief toast
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              Icon(
                message.contains('Auto-selected')
                    ? Icons.check_circle_rounded
                    : Icons.info_rounded,
                color: Colors.white,
                size: 18,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(message, style: const TextStyle(fontSize: 13)),
              ),
            ],
          ),
          backgroundColor: message.contains('Auto-selected')
              ? Colors.green
              : Colors.blue,
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          margin: const EdgeInsets.fromLTRB(
            16,
            16,
            16,
            100,
          ), // Higher margin to avoid bottom bar
          duration: const Duration(seconds: 1),
        ),
      );
    }
  }

  void _onFeeSelectionChanged(String feeId, bool selected) {
    setState(() {
      _selectedFees[feeId] = selected;
      // Don't clear amount when deselecting - keep user's entered amount
      // This fixes the issue where clicking the tick symbol clears the entered amount

      // Calculate total within setState to prevent race conditions
      _calculateTotalSync();
    });
    HapticFeedback.selectionClick();
  }

  void _onAmountChanged(String feeId, String value) {
    print('🔍 [DEBUG] _onAmountChanged called: $feeId = $value');

    final feeHead = context.read<AppState>().feeHeads.firstWhere(
      (f) => f.id == feeId,
    );

    // Parse amount from input
    double amount = PaymentValidator.parseAmount(value) ?? 0.0;
    String effectiveValue = value; // Value to be used for calculation

    print('🔍 [DEBUG] Parsed amount: $amount');

    // 1. Immediate Capping Logic
    if (amount > feeHead.due) {
      amount = feeHead.due;

      // Update text field to capped value
      final cappedValue = amount.toStringAsFixed(
        0,
      ); // Remove decimals for cleaner UX
      _amountControllers[feeId]?.text = cappedValue;
      _amountControllers[feeId]?.selection = TextSelection.fromPosition(
        TextPosition(offset: cappedValue.length),
      );

      effectiveValue = cappedValue; // Use capped value for calculation
      HapticFeedback.mediumImpact();

      // Show warning only once per session or if significantly over
      if (!_cappedAmounts.contains(feeId)) {
        _cappedAmounts.add(feeId);
        _showValidationMessage(
          'Amount capped at ₹${NumberFormat('#,##0').format(feeHead.due)} (maximum due)',
          isError: false,
        );
      }
    } else {
      _cappedAmounts.remove(feeId);
    }

    // 2. CRITICAL FIX: Update both selection AND calculation in single setState
    // Only auto-select if amount is > 0. If 0, we don't force deselect here to avoid flickering,
    // but _calculateTotalSync handles 0 amounts by ignoring them or treating as unselected.
    // Actually, let's keep the logic: if amount > 0, select it. If 0, deselect.
    final shouldSelect = amount > 0;
    
    // ALWAYS update in setState to prevent race conditions
    setState(() {
      // Update selection state
      if (shouldSelect) {
         _selectedFees[feeId] = true;
      } else {
         // If amount is 0, we can deselect, OR keep it selected but invalid.
         // Let's deselect to keep UI clean.
         _selectedFees[feeId] = false;
      }

      // Immediately calculate total within same setState
      _calculateTotalSync(activeFeeId: feeId, activeValue: effectiveValue);
    });

    if (shouldSelect) {
      HapticFeedback.selectionClick();
    }
  }

  void _validateAmount(String feeId, String value) {
    final feeHead = context.read<AppState>().feeHeads.firstWhere(
      (f) => f.id == feeId,
    );
    final amount = PaymentValidator.parseAmount(value) ?? 0.0;

    // Validation: min ≤ amount ≤ remaining
    if (amount > feeHead.due) {
      _amountControllers[feeId]?.text = feeHead.due.toString();
      HapticFeedback.mediumImpact();
      _showValidationMessage(
        'Amount cannot exceed ₹${NumberFormat('#,##0').format(feeHead.due)}',
        isError: true,
      );
    } else if (amount > 0 && amount < 100) {
      _showValidationMessage('Minimum payment amount is ₹100', isError: true);
    }

    // Note: Total calculation is handled by _onAmountChanged, no need to call here
  }

  Future<void> _joinQueue() async {
    // Comprehensive validation before payment
    final validationResult = _validatePaymentCalculation();

    if (!validationResult.isValid) {
      setState(() => _errorMessage = validationResult.errorMessage);
      _shakeController.forward().then((_) => _shakeController.reverse());
      HapticFeedback.mediumImpact();

      // Show detailed breakdown for complex errors
      if (validationResult.showBreakdown) {
        _showCalculationBreakdown();
      } else {
        _showValidationMessage(validationResult.errorMessage, isError: true);
      }
      return;
    }

    // All validations passed - proceed to payment
    await _proceedToPayment();
  }

  PaymentValidationResult _validatePaymentCalculation() {
    // Check if any fees are selected
    final selectedFees = _selectedFees.entries
        .where((entry) => entry.value)
        .toList();
    if (selectedFees.isEmpty) {
      return PaymentValidationResult(
        isValid: false,
        errorMessage: 'Please select at least one fee to pay',
        showBreakdown: false,
      );
    }

    // Validate total amount
    if (_totalSelectedAmount <= 0) {
      return PaymentValidationResult(
        isValid: false,
        errorMessage: 'Total payment amount must be greater than ₹0',
        showBreakdown: false,
      );
    }

    // CRITICAL FIX: Only check for BLOCKING errors, not all calculation errors
    // Filter out non-blocking errors like "minimum amount" warnings
    final blockingErrors = _calculationErrors
        .where(
          (error) =>
              error.contains('Enter amount') ||
              error.contains('exceeds') ||
              error.contains('required'),
        )
        .toList();

    // Only block payment if there are actual blocking errors AND no valid amounts
    if (blockingErrors.isNotEmpty && _selectedAmountsBreakdown.isEmpty) {
      return PaymentValidationResult(
        isValid: false,
        errorMessage: 'Please fix calculation issues before proceeding',
        showBreakdown: true,
      );
    }

    // If we have valid amounts in breakdown, allow payment even with minor warnings
    if (_selectedAmountsBreakdown.isNotEmpty && _totalSelectedAmount > 0) {
      return PaymentValidationResult(
        isValid: true,
        errorMessage: '',
        showBreakdown: false,
      );
    }

    // Validate each selected fee individually (final safety check)
    List<String> criticalErrors = [];
    for (final entry in selectedFees) {
      final feeId = entry.key;
      final amountText = _amountControllers[feeId]?.text ?? '0';
      final amount = PaymentValidator.parseAmount(amountText) ?? 0.0;
      final feeHead = context.read<AppState>().feeHeads.firstWhere(
        (f) => f.id == feeId,
      );

      if (amount <= 0) {
        criticalErrors.add('${feeHead.name}: Enter a valid amount');
      } else if (amount > feeHead.due) {
        criticalErrors.add(
          '${feeHead.name}: Amount exceeds ₹${NumberFormat('#,##0').format(feeHead.due)} due',
        );
      }
      // Note: We don't block for minimum amount (₹100) - let backend handle it
    }

    if (criticalErrors.isNotEmpty) {
      return PaymentValidationResult(
        isValid: false,
        errorMessage: 'Fix critical errors before proceeding',
        showBreakdown: true,
      );
    }

    // All validations passed
    return PaymentValidationResult(
      isValid: true,
      errorMessage: '',
      showBreakdown: false,
    );
  }

  void _startQueueTimer() {
    Future.doWhile(() async {
      await Future.delayed(const Duration(seconds: 1));
      if (!mounted || !_isInQueue) return false;

      setState(() {
        if (_queuePosition > 1) {
          _queuePosition--;
        } else {
          _queuePosition = 0;
          _queueETA = 0;
        }
      });

      return _queuePosition > 0;
    });
  }

  Future<void> _proceedToPayment() async {
    setState(() => _isLoading = true);
    HapticFeedback.lightImpact();

    // Show initial progress message
    _showProgressMessage('Creating payment order...', Colors.blue);

    try {
      AppLogger.info('🔍 Starting payment process...');

      final appState = context.read<AppState>();
      final student = appState.currentStudent;

      if (student == null) {
        throw Exception('Student information not available');
      }

      AppLogger.info('🔍 Student: ${student.hallTicket}');

      // Prepare fee allocations using the validated breakdown
      final feeAllocations = <Map<String, dynamic>>[];
      for (final entry in _selectedAmountsBreakdown.entries) {
        feeAllocations.add({'feeHeadId': entry.key, 'amount': entry.value});
        print('🔍 [PayNow] Added allocation: ${entry.key} = ₹${entry.value}');
      }

      if (feeAllocations.isEmpty) {
        throw Exception('No valid fee allocations found');
      }

      print('🔍 [PayNow] Total allocations: ${feeAllocations.length}');
      print('🔍 [PayNow] Total amount: ₹$_totalSelectedAmount');

      // Create Razorpay order
      print('🔍 [PayNow] Creating Razorpay order...');
      final orderResponse = await RazorpayService.createOrder(
        hallTicket: student.hallTicket,
        feeAllocations: feeAllocations,
        totalAmount: _totalSelectedAmount,
        studentEmail: student.email,
        studentName: student.name,
      );

      print('🔍 [PayNow] Order response: $orderResponse');

      if (orderResponse == null) {
        throw Exception('Failed to create payment order - null response');
      }

      if (!orderResponse['success']) {
        final message = orderResponse['message'] ?? 'Unknown error';
        final errors = orderResponse['errors'] ?? [];
        throw Exception(
          'Payment order failed: $message. Errors: ${errors.join(', ')}',
        );
      }

      // Store payment ID and order ID for verification and failure recording
      _currentPaymentId = orderResponse['paymentId'];
      _currentOrderId =
          orderResponse['orderId']; // 🚀 NEW: Store order ID for failure recording
      print('🔍 [PayNow] Payment ID: $_currentPaymentId');
      print('🔍 [PayNow] Order ID: $_currentOrderId');

      // Show gateway opening message
      _showProgressMessage('Opening payment gateway...', Colors.orange);

      // Open Razorpay payment
      print('🔍 [PayNow] Opening Razorpay payment gateway...');
      RazorpayService.openPayment(
        orderId: orderResponse['orderId'],
        keyId: orderResponse['razorpayKeyId'],
        amountPaise: (_totalSelectedAmount * 100).round().toInt(),
        name: 'BITS PAY',
        description: 'College Fee Payment',
        studentEmail: student.email,
        studentPhone: student.phone, // Assuming student.phone is available
        notes: {
          'hallTicket': student.hallTicket,
          'paymentId': _currentPaymentId!,
        },
      );

      AppLogger.info('✅ Razorpay payment gateway opened successfully');

      // Reset loading state after gateway opens to prevent UI blocking
      setState(() => _isLoading = false);
    } catch (e) {
      AppLogger.error('❌ Payment initiation error: $e');
      setState(() => _isLoading = false);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                const Icon(Icons.error_rounded, color: Colors.white),
                const SizedBox(width: 12),
                Expanded(child: Text('Payment failed: ${e.toString()}')),
              ],
            ),
            backgroundColor: Colors.red,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
            margin: const EdgeInsets.all(16),
            duration: const Duration(seconds: 5),
          ),
        );
      }
    }
  }

  void _handlePaymentSuccess(PaymentSuccessResponse response) async {
    print('✅ [PayNow] Payment Success Callback Received');
    print('   - Payment ID: ${response.paymentId}');
    print('   - Order ID: ${response.orderId}');
    print('   - Signature: ${response.signature}');

    if (!mounted) return;
    
    // Show loading overlay immediately while verifying
    setState(() => _isLoading = true);
    
    // Show success message immediately
    _showPaymentSuccess(response.paymentId ?? 'unknown');

    try {
      print('🔍 [PayNow] Verifying payment on backend...');
      final student = context.read<AppState>().currentStudent;
      
      // Verify payment on backend
      // Note: verifyPayment returns boolean in some versions, but map in others?
      // The previous view_file showed it returns Future<bool>.
      // Wait, line 71 says `static Future<bool> verifyPayment`.
      // So `verificationResult` will be a bool!
      
      final isVerified = await RazorpayService.verifyPayment(
        razorpayOrderId: response.orderId!,
        razorpayPaymentId: response.paymentId!,
        razorpaySignature: response.signature!,
        paymentId: _currentPaymentId ?? '',
        hallTicket: student?.hallTicket ?? '',
      );
      
      print('🔍 [PayNow] Verification result: $isVerified');

      if (isVerified) {
        print('✅ [PayNow] Payment verified successfully');
        // Refresh data
        if (mounted) {
           await context.read<AppState>().refreshStudentData();
           // Navigate to success screen
           _navigateToSuccessScreen(response.paymentId!);
        }
      } else {
        print('❌ [PayNow] Payment verification failed');
        _handlePaymentError(
          PaymentFailureResponse(
            Razorpay.PAYMENT_CANCELLED, 
            'Payment verification failed',
            null
          )
        );
      }
    } catch (e) {
      print('❌ [PayNow] Error during verification: $e');
      _handlePaymentError(
          PaymentFailureResponse(
            Razorpay.NETWORK_ERROR, 
            'Verification error: $e',
            null
          )
        );
    }
  }

  void _navigateToSuccessScreen(String paymentId) {
    Navigator.of(context).pushReplacementNamed(
      '/payment-success',
      arguments: PaymentCallbackData(
        isSuccess: true,
        paymentId: paymentId,
        orderId: _currentOrderId ?? 'unknown',
      ),
    );
  }

  void _showProgressMessage(String message, Color backgroundColor) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
              ),
            ),
            const SizedBox(width: 12),
            Text(message),
          ],
        ),
        backgroundColor: backgroundColor,
        behavior: SnackBarBehavior.floating,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(12)),
        ),
        margin: const EdgeInsets.all(16),
        duration: const Duration(seconds: 1),
      ),
    );
  }

  void _showVerificationInProgress() {
    _showProgressMessage('Verifying payment...', Colors.blue);
  }

  void _showPaymentSuccess(String paymentId) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.celebration_rounded, color: Colors.white),
                SizedBox(width: 12),
                Text(
                  'Payment Successful!',
                  style: TextStyle(fontWeight: FontWeight.bold),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              'Payment ID: $paymentId',
              style: const TextStyle(fontSize: 12, color: Colors.white70),
            ),
            const Text(
              'Receipt sent to your email',
              style: TextStyle(fontSize: 12, color: Colors.white70),
            ),
          ],
        ),
        backgroundColor: Colors.green,
        behavior: SnackBarBehavior.floating,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(12)),
        ),
        margin: const EdgeInsets.all(16),
        duration: const Duration(seconds: 4),
      ),
    );
  }

  Future<void> _showEnhancedPaymentSuccess(
    String paymentId,
    String orderId,
  ) async {
    return showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (BuildContext context) {
        return Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
          ),
          elevation: 16,
          child: Container(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(context).size.height * 0.75,
              maxWidth: MediaQuery.of(context).size.width * 0.9,
            ),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Colors.white, Colors.green[50]!],
              ),
            ),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Compact Success Icon
                  TweenAnimationBuilder<double>(
                    duration: const Duration(milliseconds: 600),
                    tween: Tween(begin: 0.0, end: 1.0),
                    builder: (context, value, child) {
                      return Transform.scale(
                        scale: value,
                        child: Container(
                          width: 70,
                          height: 70,
                          decoration: BoxDecoration(
                            color: Colors.green[100],
                            shape: BoxShape.circle,
                            boxShadow: [
                              BoxShadow(
                                color: Colors.green.withOpacity(0.3),
                                blurRadius: 15,
                                spreadRadius: 3,
                              ),
                            ],
                          ),
                          child: Icon(
                            Icons.check_circle,
                            color: Colors.green[600],
                            size: 40,
                          ),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 16),

                  // Compact Success Title
                  const Text(
                    '🎉 Payment Successful!',
                    style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF0A2647),
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 16),

                  // Compact Payment Details Card
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.grey[200]!),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.05),
                          blurRadius: 8,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: Column(
                      children: [
                        // Amount - Prominent but compact
                        Container(
                          padding: const EdgeInsets.symmetric(
                            vertical: 8,
                            horizontal: 16,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.green[50],
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: Colors.green[200]!),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.currency_rupee,
                                color: Colors.green[700],
                                size: 20,
                              ),
                              Text(
                                NumberFormat(
                                  '#,##0',
                                ).format(_totalSelectedAmount),
                                style: TextStyle(
                                  fontSize: 24,
                                  fontWeight: FontWeight.bold,
                                  color: Colors.green[700],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),

                        // Compact Transaction Details
                        _buildCompactDetailRow(
                          'Payment ID',
                          paymentId,
                          Icons.receipt_long,
                        ),
                        const SizedBox(height: 8),
                        _buildCompactDetailRow(
                          'Order ID',
                          orderId,
                          Icons.confirmation_number,
                        ),
                        const SizedBox(height: 8),
                        _buildCompactDetailRow(
                          'Date & Time',
                          DateFormat(
                            'MMM dd, yyyy • hh:mm a',
                          ).format(DateTime.now()),
                          Icons.access_time,
                        ),
                        const SizedBox(height: 8),
                        _buildCompactDetailRow(
                          'Status',
                          'Completed ✅',
                          Icons.check_circle_outline,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Compact Fee Breakdown (if multiple fees)
                  if (_selectedAmountsBreakdown.length > 1) ...[
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.blue[50],
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: Colors.blue[200]!),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(
                                Icons.receipt,
                                color: Colors.blue[700],
                                size: 16,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                'Fee Breakdown',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                  color: Colors.blue[800],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          ..._selectedAmountsBreakdown.entries.map((entry) {
                            final feeName = _getFeeHeadName(entry.key);
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 4),
                              child: Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      feeName.isNotEmpty
                                          ? feeName
                                          : 'Unknown Fee',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: Colors.blue[700],
                                      ),
                                    ),
                                  ),
                                  Text(
                                    '₹${NumberFormat('#,##0').format(entry.value)}',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: Colors.blue[800],
                                    ),
                                  ),
                                ],
                              ),
                            );
                          }),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),
                  ],

                  // Compact Info Message
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.amber[50],
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: Colors.amber[200]!),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.email_rounded,
                          color: Colors.amber[700],
                          size: 16,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Receipt sent to your registered email',
                            style: TextStyle(
                              color: Colors.amber[800],
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Compact Action Buttons
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () {
                            Navigator.of(context).pop();
                            Navigator.of(context).pushNamed('/history');
                          },
                          icon: const Icon(Icons.history_rounded, size: 18),
                          label: const Text('View History'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: const Color(0xFF0A2647),
                            side: const BorderSide(
                              color: Color(0xFF0A2647),
                              width: 1.5,
                            ),
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: () {
                            Navigator.of(context).pop();
                            Navigator.of(context).pushNamedAndRemoveUntil(
                              '/main',
                              (route) => false,
                            );
                          },
                          icon: const Icon(Icons.home_rounded, size: 18),
                          label: const Text('Back to Home'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF0A2647),
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(8),
                            ),
                            elevation: 2,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildEnhancedDetailRow(String label, String value, IconData icon) {
    return Row(
      children: [
        Icon(icon, size: 18, color: Colors.grey[600]),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  color: Colors.grey[600],
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 14,
                  color: Color(0xFF0A2647),
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildCompactDetailRow(String label, String value, IconData icon) {
    return Row(
      children: [
        Icon(icon, size: 14, color: Colors.grey[600]),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(
                  fontSize: 10,
                  color: Colors.grey[600],
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 1),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFF0A2647),
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildDetailRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: TextStyle(
            color: Colors.grey[600],
            fontSize: 12,
            fontWeight: FontWeight.w500,
          ),
        ),
        Text(
          value,
          style: const TextStyle(
            color: Color(0xFF0A2647),
            fontSize: 12,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  void _showPaymentError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.error_rounded, color: Colors.white),
            const SizedBox(width: 12),
            Expanded(child: Text(message)),
          ],
        ),
        backgroundColor: Colors.red,
        behavior: SnackBarBehavior.floating,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(12)),
        ),
        margin: const EdgeInsets.all(16),
        duration: const Duration(seconds: 5),
        action: SnackBarAction(
          label: 'Retry',
          textColor: Colors.white,
          onPressed: () {
            // Allow user to retry payment
            setState(() => _isLoading = false);
          },
        ),
      ),
    );
  }

  void _handlePaymentError(PaymentFailureResponse response) async {
    print('🚨 DEBUG: _handlePaymentError called with code: ${response.code}');
    AppLogger.error('❌ Payment failed: ${response.code} - ${response.message}');

    // Immediately reset loading state to prevent black screen
    if (mounted) {
      setState(() => _isLoading = false);
    }

    // 🚀 NEW: Record payment failure on backend for actual failures (not cancellations)
    // SPECIAL CASE: In test mode, "Failure" button sends code 2 (cancellation) but should be treated as failure
    final isTestModeFailure =
        response.code == 2 &&
        (response.message == null || response.message == 'undefined');

    if ((response.code != 2 || isTestModeFailure) && _currentOrderId != null) {
      try {
        print('🚨 DEBUG: Recording payment failure for code: ${response.code}');
        AppLogger.info('📝 Recording payment failure on backend...');
        await _recordPaymentFailure(
          errorCode: isTestModeFailure
              ? 'TEST_MODE_FAILURE'
              : (response.code?.toString() ?? 'PAYMENT_FAILED'),
          errorMessage: isTestModeFailure
              ? 'Test mode payment failure'
              : (response.message ?? 'Payment failed'),
          razorpayPaymentId:
              null, // PaymentFailureResponse doesn't have paymentId
        );
        AppLogger.info('✅ Payment failure recorded successfully');
      } catch (e) {
        AppLogger.error('❌ Failed to record payment failure: $e');
      }
    }

    if (mounted) {
      // Determine error type and show appropriate message
      String errorMessage = 'Payment failed';
      String? actionLabel;
      VoidCallback? actionCallback;

      if (response.code == 2) {
        // Error code 2 is cancellation
        errorMessage = 'Payment was cancelled by user';
        actionLabel = null; // No retry for cancelled payments
      } else if (response.code == 0) {
        // Network error
        errorMessage =
            'Network connection failed. Please check your internet and try again.';
        actionLabel = 'Retry';
        actionCallback = () => _joinQueue();
      } else if (response.code?.toString().contains('INVALID_CREDENTIALS') ==
          true) {
        errorMessage = 'Payment configuration error. Please contact support.';
        actionLabel = 'Retry';
        actionCallback = () => _joinQueue();
      } else if (response.code?.toString().contains('AMOUNT_LIMIT_EXCEEDED') ==
          true) {
        errorMessage =
            'Payment amount exceeds limit. Please try with a smaller amount.';
        actionLabel = 'Retry';
        actionCallback = () => _joinQueue();
      } else {
        // 🚀 NEW: For actual failures, navigate to failure screen instead of just showing SnackBar
        errorMessage =
            'Payment failed and has been recorded. You can retry from payment history.';
        actionLabel = 'View History';
        actionCallback = () => Navigator.of(context).pushNamed('/history');
      }

      // 🚀 NEW: For actual payment failures (not cancellations), navigate to failure screen
      // SPECIAL CASE: Handle test mode failures (code 2 with undefined message)
      // Also handle cases where message contains "failure" or "failed" even if code is 2
      final isTestModeFailure =
          response.code == 2 &&
          (response.message == null ||
              response.message == 'undefined' ||
              response.message!.toLowerCase().contains('fail') ||
              response.message!.isEmpty);

      if (response.code != 2 || isTestModeFailure) {
        print(
          '🚨 DEBUG: Navigating to failure screen for code: ${response.code} (isTestMode: $isTestModeFailure)',
        );
        _navigateToFailureScreen(response);
        return;
      } else {
        print(
          '🚨 DEBUG: This is a real cancellation (code 2), showing SnackBar',
        );
      }

      // Show SnackBar for cancellations only
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.error_rounded, color: Colors.white),
                  const SizedBox(width: 12),
                  Expanded(child: Text(errorMessage)),
                ],
              ),
              if (response.code != null) ...[
                const SizedBox(height: 4),
                Text(
                  'Error Code: ${response.code}',
                  style: const TextStyle(fontSize: 12, color: Colors.white70),
                ),
              ],
            ],
          ),
          backgroundColor: Colors.red,
          behavior: SnackBarBehavior.floating,
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(12)),
          ),
          margin: const EdgeInsets.all(16),
          duration: const Duration(seconds: 5),
          action: actionLabel != null && actionCallback != null
              ? SnackBarAction(
                  label: actionLabel,
                  textColor: Colors.white,
                  onPressed: actionCallback,
                )
              : null,
        ),
      );
    }
  }

  // 🚀 NEW: Record payment failure on backend
  Future<void> _recordPaymentFailure({
    required String errorCode,
    required String errorMessage,
    String? razorpayPaymentId,
  }) async {
    try {
      final appState = context.read<AppState>();
      final student = appState.currentStudent;

      if (student == null || _currentOrderId == null) {
        AppLogger.error('❌ Cannot record failure: missing student or order ID');
        return;
      }

      // Use the Razorpay order ID for failure recording
      final orderId = _currentOrderId!;

      final response = await RazorpayService.recordPaymentFailure(
        orderId: orderId,
        errorCode: errorCode,
        errorMessage: errorMessage,
        razorpayPaymentId: razorpayPaymentId,
      );

      if (response['success'] == true) {
        AppLogger.info(
          '✅ Payment failure recorded: ${response['transactionId']}',
        );

        // Refresh student data to update payment history
        await appState.refreshStudentData();
      } else {
        AppLogger.error(
          '❌ Failed to record payment failure: ${response['message']}',
        );
      }
    } catch (e) {
      AppLogger.error('❌ Error recording payment failure: $e');
    }
  }

  // 🚀 NEW: Navigate to failure screen with proper error details
  void _navigateToFailureScreen(PaymentFailureResponse response) {
    if (!mounted) return;
    
    Navigator.of(context).pushReplacementNamed(
      '/payment-failure',
      arguments: PaymentCallbackData(
        isSuccess: false,
        orderId: _currentOrderId ?? 'unknown',
        errorCode: response.code?.toString() ?? 'PAYMENT_FAILED',
        reason: response.message ?? 'Payment failed',
        canRetry: true,
        actionText: 'Try again or use a different payment method',
        errorCategory: 'payment_error',
        originalOrderDetails: {
          'feeAllocations': _selectedAmountsBreakdown.entries
              .map((e) => {'feeHeadId': e.key, 'amount': e.value})
              .toList(),
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Ensure controllers are initialized if fee heads are available
    final feeHeads = context.watch<AppState>().feeHeads;
    if (feeHeads.isNotEmpty && _amountControllers.isEmpty) {
      _initializeControllers();
      // Trigger a rebuild to show the controllers
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) setState(() {});
      });
    }

    final student = context.watch<AppState>().currentStudent;

    return Scaffold(
      backgroundColor: Colors.grey[50],
      appBar: _buildAppBar(),
      body: Stack(
        children: [
          Column(
            children: [
              // Fee Heads List
              Expanded(
                child: SingleChildScrollView(
                  physics: const BouncingScrollPhysics(),
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    children: [
                      // Info Row
                      _buildInfoRow(student),
                      const SizedBox(height: 20),

                      // Fee Heads List
                      _buildFeeHeadsList(feeHeads),
                      const SizedBox(height: 100), // Space for bottom bar
                    ],
                  ),
                ),
              ),

              // Fixed Bottom Cart Summary Bar
              _buildCartSummaryBar(),
            ],
          ),
          
          // Loading Overlay
          if (_isLoading)
            Container(
              color: Colors.black.withOpacity(0.5),
              child: Center(
                child: Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.1),
                        blurRadius: 20,
                        spreadRadius: 5,
                      ),
                    ],
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const CircularProgressIndicator(
                        valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF0A2647)),
                      ),
                      const SizedBox(height: 16),
                      const Text(
                        'Processing Payment...',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          color: Color(0xFF0A2647),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Please do not close the app',
                        style: TextStyle(
                          fontSize: 12,
                          color: Colors.grey[600],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  PreferredSizeWidget _buildAppBar() {
    return AppBar(
      backgroundColor: const Color(0xFF0A2647),
      elevation: 0,
      leading: IconButton(
        icon: const Icon(Icons.arrow_back_ios_new_rounded, color: Colors.white),
        onPressed: () {
          HapticFeedback.lightImpact();
          Navigator.pop(context);
        },
      ),
      title: const Text(
        'Pay Now',
        style: TextStyle(
          color: Colors.white,
          fontSize: 20,
          fontWeight: FontWeight.w800,
        ),
      ),
      centerTitle: true,
    );
  }

  Widget _buildInfoRow(student) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.blue[50],
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.blue[200]!),
      ),
      child: Column(
        children: [
          Row(
            children: [
              Icon(Icons.email_rounded, color: Colors.blue[700], size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Receipts will be emailed to: ${student?.email ?? 'student@email.com'}',
                  style: TextStyle(
                    color: Colors.blue[800],
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Icon(Icons.security_rounded, color: Colors.green[700], size: 20),
              const SizedBox(width: 8),
              Text(
                'Payments are verified server-side before posting',
                style: TextStyle(
                  color: Colors.green[800],
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildFeeHeadsList(List<FeeHead> feeHeads) {
    return Column(
      children: feeHeads.map((feeHead) {
        final isSelected = _selectedFees[feeHead.id] ?? false;
        final isPaid = feeHead.due == 0;
        final isFullOnly = feeHead.isFullOnly;

        return Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: _buildFeeHeadCard(feeHead, isSelected, isPaid, isFullOnly),
        );
      }).toList(),
    );
  }

  Widget _buildFeeHeadCard(
    FeeHead feeHead,
    bool isSelected,
    bool isPaid,
    bool isFullOnly,
  ) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isSelected ? const Color(0xFF0A2647) : Colors.grey[300]!,
          width: isSelected ? 2 : 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Fee Name and Status
            Row(
              children: [
                Expanded(
                  child: Text(
                    feeHead.name,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF0A2647),
                    ),
                  ),
                ),
                if (isPaid)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.green[100],
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'PAID',
                      style: TextStyle(
                        color: Colors.green[800],
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
              ],
            ),

            const SizedBox(height: 8),

            // Remaining Amount
            Text(
              'Remaining: ₹${NumberFormat('#,##0').format(feeHead.due)}',
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: feeHead.due > 0 ? Colors.red[700] : Colors.green[700],
              ),
            ),

            if (!isPaid) ...[
              const SizedBox(height: 16),

              // Amount Input
              if (isFullOnly) ...[
                // Full Payment Only Toggle
                GestureDetector(
                  onTap: () => _onFeeSelectionChanged(feeHead.id, !isSelected),
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: isSelected
                          ? const Color(0xFF0A2647)
                          : Colors.grey[100],
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: isSelected
                            ? const Color(0xFF0A2647)
                            : Colors.grey[300]!,
                        width: 2,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          isSelected
                              ? Icons.check_circle
                              : Icons.radio_button_unchecked,
                          color: isSelected ? Colors.white : Colors.grey[600],
                          size: 24,
                        ),
                        const SizedBox(width: 12),
                        Text(
                          'Pay full ₹${NumberFormat('#,##0').format(feeHead.due)}',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: isSelected ? Colors.white : Colors.grey[800],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ] else ...[
                // Partial Payment Input
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _amountControllers[feeHead.id],
                        focusNode: _amountFocusNodes[feeHead.id],
                        keyboardType: TextInputType.number,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF0A2647),
                        ),
                        decoration: InputDecoration(
                          labelText: 'Amount to pay',
                          hintText: 'Min: ₹100',
                          prefixText: '₹',
                          prefixStyle: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF0A2647),
                          ),
                          filled: true,
                          fillColor: Colors.grey[50],
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: Colors.grey[300]!),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: Colors.grey[300]!),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                              color: Color(0xFF0A2647),
                              width: 2,
                            ),
                          ),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 16,
                          ),
                        ),
                        onChanged: (value) =>
                            _onAmountChanged(feeHead.id, value),
                        onFieldSubmitted: (value) =>
                            _validateAmount(feeHead.id, value),
                      ),
                    ),
                    const SizedBox(width: 12),
                    GestureDetector(
                      onTap: () =>
                          _onFeeSelectionChanged(feeHead.id, !isSelected),
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? const Color(0xFF0A2647)
                              : Colors.grey[100],
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isSelected
                                ? const Color(0xFF0A2647)
                                : Colors.grey[300]!,
                            width: 2,
                          ),
                        ),
                        child: Icon(
                          isSelected ? Icons.check : Icons.add,
                          color: isSelected ? Colors.white : Colors.grey[600],
                          size: 24,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildCartSummaryBar() {
    final hasValidPayment =
        _totalSelectedAmount > 0 && _calculationErrors.isEmpty;
    final selectedCount = _selectedAmountsBreakdown.length;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, -5),
          ),
        ],
      ),
      child: SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Enhanced fee breakdown with validation status
            if (selectedCount > 0) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: hasValidPayment ? Colors.green[50] : Colors.orange[50],
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: hasValidPayment
                        ? Colors.green[200]!
                        : Colors.orange[200]!,
                    width: 1,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          hasValidPayment
                              ? Icons.check_circle_rounded
                              : Icons.warning_rounded,
                          color: hasValidPayment
                              ? Colors.green[700]
                              : Colors.orange[700],
                          size: 16,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          hasValidPayment
                              ? 'Payment Ready ($selectedCount fee${selectedCount > 1 ? 's' : ''})'
                              : 'Issues Found ($selectedCount fee${selectedCount > 1 ? 's' : ''})',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: hasValidPayment
                                ? Colors.green[700]
                                : Colors.orange[700],
                          ),
                        ),
                      ],
                    ),
                    if (selectedCount > 1) ...[
                      const SizedBox(height: 8),
                      ..._selectedAmountsBreakdown.entries.map((entry) {
                        final feeName = _getFeeHeadName(entry.key);
                        final isValid = entry.value >= 100;
                        final displayName = feeName.isNotEmpty
                            ? feeName
                            : 'Unknown Fee';
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 2),
                          child: Row(
                            children: [
                              Icon(
                                isValid ? Icons.check : Icons.error_outline,
                                color: isValid
                                    ? Colors.green[600]
                                    : Colors.red[600],
                                size: 12,
                              ),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  displayName.length > 20
                                      ? '${displayName.substring(0, 20)}...'
                                      : displayName,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: Colors.grey[700],
                                  ),
                                ),
                              ),
                              Text(
                                '₹${NumberFormat('#,##0').format(entry.value)}',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                  color: isValid
                                      ? Colors.green[700]
                                      : Colors.red[600],
                                ),
                              ),
                            ],
                          ),
                        );
                      }),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 12),
            ],

            // Total and payment button row
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        selectedCount > 0
                            ? 'Total Amount'
                            : 'Select fees to pay',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: Colors.grey[600],
                        ),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Text(
                            '₹${NumberFormat('#,##0').format(_totalSelectedAmount)}',
                            style: TextStyle(
                              fontSize: 24,
                              fontWeight: FontWeight.w900,
                              color: hasValidPayment
                                  ? const Color(0xFF0A2647)
                                  : Colors.grey[400],
                            ),
                          ),
                          if (_calculationErrors.isNotEmpty) ...[
                            const SizedBox(width: 8),
                            Tooltip(
                              message: _calculationErrors.join('\n'),
                              child: Icon(
                                Icons.warning_rounded,
                                color: Colors.orange[600],
                                size: 20,
                              ),
                            ),
                          ],
                        ],
                      ),
                      if (_calculationErrors.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          _calculationErrors.length == 1
                              ? _calculationErrors.first
                              : '${_calculationErrors.length} issues to fix',
                          style: TextStyle(
                            fontSize: 11,
                            color: Colors.orange[600],
                            fontWeight: FontWeight.w500,
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  flex: 2,
                  child: ElevatedButton(
                    onPressed: hasValidPayment ? _joinQueue : null,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: hasValidPayment
                          ? const Color(0xFF0A2647)
                          : Colors.grey[300],
                      foregroundColor: hasValidPayment
                          ? Colors.white
                          : Colors.grey[500],
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      elevation: 0,
                    ),
                    child: _isLoading
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              valueColor: AlwaysStoppedAnimation<Color>(
                                Colors.white,
                              ),
                            ),
                          )
                        : const Text(
                            'Pay Now',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  // Legacy method - keeping for compatibility but not used in new design
  Widget _buildFeeCard(FeeHead feeHead, bool isSelected) {
    final isOverdue =
        feeHead.dueDate.isBefore(DateTime.now()) && feeHead.due > 0;
    final isPaid = feeHead.due == 0;

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: isSelected
              ? const Color(0xFF0A2647)
              : isOverdue
              ? Colors.red.shade200
              : isPaid
              ? Colors.green.shade200
              : Colors.grey.shade200,
          width: isSelected ? 2.5 : 2,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.06),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header Row
            Row(
              children: [
                // Checkbox
                InkWell(
                  onTap: () => _onFeeSelectionChanged(feeHead.id, !isSelected),
                  borderRadius: BorderRadius.circular(8),
                  child: Container(
                    width: 28,
                    height: 28,
                    decoration: BoxDecoration(
                      gradient: isSelected
                          ? const LinearGradient(
                              colors: [Color(0xFF0A2647), Color(0xFF2C74B3)],
                            )
                          : null,
                      color: isSelected ? null : Colors.transparent,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: isSelected
                            ? const Color(0xFF0A2647)
                            : Colors.grey.shade400,
                        width: 2,
                      ),
                    ),
                    child: isSelected
                        ? const Icon(Icons.check, size: 18, color: Colors.white)
                        : null,
                  ),
                ),
                const SizedBox(width: 16),

                // Fee Info
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        feeHead.name,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF0A2647),
                          letterSpacing: -0.3,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Due: ${DateFormat('MMM dd, yyyy').format(feeHead.dueDate)}',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: isOverdue
                              ? Colors.red.shade700
                              : Colors.grey[600],
                        ),
                      ),
                    ],
                  ),
                ),

                // Status Badge
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: isPaid
                        ? Colors.green.shade50
                        : isOverdue
                        ? Colors.red.shade50
                        : Colors.blue.shade50,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: isPaid
                          ? Colors.green.shade200
                          : isOverdue
                          ? Colors.red.shade200
                          : Colors.blue.shade200,
                    ),
                  ),
                  child: Text(
                    isPaid
                        ? 'PAID'
                        : isOverdue
                        ? 'OVERDUE'
                        : 'PENDING',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w900,
                      color: isPaid
                          ? Colors.green.shade700
                          : isOverdue
                          ? Colors.red.shade700
                          : Colors.blue.shade700,
                      letterSpacing: 0.5,
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 20),

            // Amount Details
            Row(
              children: [
                Expanded(
                  child: _buildAmountDetail(
                    'Total',
                    feeHead.total,
                    Colors.grey.shade700,
                  ),
                ),
                Container(width: 1, height: 40, color: Colors.grey.shade300),
                Expanded(
                  child: _buildAmountDetail(
                    'Paid',
                    feeHead.paid,
                    Colors.green.shade700,
                  ),
                ),
                Container(width: 1, height: 40, color: Colors.grey.shade300),
                Expanded(
                  child: _buildAmountDetail(
                    'Due',
                    feeHead.due,
                    feeHead.due > 0
                        ? Colors.red.shade700
                        : Colors.green.shade700,
                  ),
                ),
              ],
            ),

            // Amount Input (if selected and not paid)
            if (isSelected && !isPaid) ...[
              const SizedBox(height: 20),
              Divider(color: Colors.grey.shade200, height: 1),
              const SizedBox(height: 20),

              Text(
                'Amount to Pay',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: Colors.grey[700],
                ),
              ),
              const SizedBox(height: 12),

              Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.08),
                      blurRadius: 18,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: TextFormField(
                  controller: _amountControllers[feeHead.id],
                  focusNode: _amountFocusNodes[feeHead.id],
                  keyboardType: TextInputType.number,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0A2647),
                  ),
                  decoration: InputDecoration(
                    hintText: 'Enter amount',
                    hintStyle: TextStyle(
                      color: Colors.grey[400],
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                    prefixIcon: Container(
                      margin: const EdgeInsets.all(14),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF0A2647), Color(0xFF2C74B3)],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(12),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(0xFF0A2647).withOpacity(0.3),
                            blurRadius: 8,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: const Icon(
                        Icons.currency_rupee_rounded,
                        color: Colors.white,
                        size: 22,
                      ),
                    ),
                    suffixText: '₹',
                    suffixStyle: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0A2647),
                    ),
                    filled: true,
                    fillColor: Colors.grey[50],
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16),
                      borderSide: BorderSide.none,
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16),
                      borderSide: BorderSide(
                        color: Colors.grey.shade200,
                        width: 2,
                      ),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16),
                      borderSide: const BorderSide(
                        color: Color(0xFF0A2647),
                        width: 2.5,
                      ),
                    ),
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 20,
                    ),
                  ),
                  onChanged: (value) => _onAmountChanged(feeHead.id, value),
                  onFieldSubmitted: (value) =>
                      _validateAmount(feeHead.id, value),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildAmountDetail(String label, double amount, Color color) {
    return Column(
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: Colors.grey[600],
          ),
        ),
        const SizedBox(height: 6),
        Text(
          '₹${NumberFormat('#,##0').format(amount)}',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w900,
            color: color,
            letterSpacing: -0.3,
          ),
        ),
      ],
    );
  }

  Widget _buildQueueStatus() {
    return FadeInUp(
      duration: const Duration(milliseconds: 800),
      child: Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [Color(0xFF0A2647), Color(0xFF144272), Color(0xFF2C74B3)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(24),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF0A2647).withOpacity(0.4),
              blurRadius: 25,
              offset: const Offset(0, 12),
            ),
          ],
        ),
        child: Column(
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(
                    Icons.queue_rounded,
                    color: Colors.white,
                    size: 28,
                  ),
                ),
                const SizedBox(width: 16),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'In Queue',
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w900,
                          color: Colors.white,
                          letterSpacing: -0.3,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Please wait for your turn',
                        style: TextStyle(
                          color: Colors.white70,
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            Row(
              children: [
                Expanded(
                  child: _buildQueueInfo(
                    'Position',
                    '$_queuePosition',
                    Icons.people_rounded,
                  ),
                ),
                Container(
                  width: 1,
                  height: 50,
                  color: Colors.white.withOpacity(0.3),
                ),
                Expanded(
                  child: _buildQueueInfo(
                    'ETA',
                    '${_queueETA}m',
                    Icons.timer_rounded,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildQueueInfo(String label, String value, IconData icon) {
    return Column(
      children: [
        Icon(icon, color: Colors.white.withOpacity(0.8), size: 24),
        const SizedBox(height: 8),
        Text(
          value,
          style: const TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.w900,
            color: Colors.white,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: Colors.white.withOpacity(0.8),
          ),
        ),
      ],
    );
  }

  Widget _buildTotalSummary() {
    return FadeInUp(
      duration: const Duration(milliseconds: 1000),
      child: Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: const Color(0xFF0A2647).withOpacity(0.2),
            width: 2,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.08),
              blurRadius: 25,
              offset: const Offset(0, 12),
            ),
          ],
        ),
        child: Column(
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF0A2647), Color(0xFF2C74B3)],
                    ),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(
                    Icons.receipt_long_rounded,
                    color: Colors.white,
                    size: 24,
                  ),
                ),
                const SizedBox(width: 16),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Payment Summary',
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w900,
                          color: Color(0xFF0A2647),
                          letterSpacing: -0.3,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Total amount to be paid',
                        style: TextStyle(
                          color: Colors.grey,
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF0A2647).withOpacity(0.05),
                    const Color(0xFF2C74B3).withOpacity(0.03),
                  ],
                ),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: const Color(0xFF0A2647).withOpacity(0.1),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Total Amount',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF0A2647),
                    ),
                  ),
                  Text(
                    '₹${NumberFormat('#,##0.00').format(_totalSelectedAmount)}',
                    style: const TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                      color: Color(0xFF0A2647),
                      letterSpacing: -0.5,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButtons() {
    return FadeInUp(
      duration: const Duration(milliseconds: 1200),
      child: Column(
        children: [
          if (!_isInQueue)
            _buildActionButton(
              label: 'Join Queue',
              icon: Icons.queue_rounded,
              onPressed: _isLoading ? null : _joinQueue,
              isLoading: _isLoading,
            )
          else
            _buildActionButton(
              label: _queuePosition > 0
                  ? 'Waiting in Queue...'
                  : 'Proceed to Pay',
              icon: _queuePosition > 0
                  ? Icons.hourglass_empty_rounded
                  : Icons.payment_rounded,
              onPressed: _queuePosition > 0 ? null : _proceedToPayment,
              isLoading: _isLoading,
            ),

          if (_errorMessage != null) ...[
            const SizedBox(height: 16),
            SlideInLeft(
              duration: const Duration(milliseconds: 400),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 14,
                ),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Colors.red.shade50,
                      Colors.red.shade100.withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: Colors.red.shade400, width: 1.5),
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.error_outline_rounded,
                      color: Colors.red[700],
                      size: 24,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Text(
                        _errorMessage!,
                        style: TextStyle(
                          color: Colors.red[800],
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildActionButton({
    required String label,
    required IconData icon,
    VoidCallback? onPressed,
    bool isLoading = false,
  }) {
    return Container(
      width: double.infinity,
      height: 60,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: const LinearGradient(
          colors: [Color(0xFF0A2647), Color(0xFF144272), Color(0xFF2C74B3)],
          begin: Alignment.centerLeft,
          end: Alignment.centerRight,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0A2647).withOpacity(0.6),
            blurRadius: 25,
            spreadRadius: 2,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: ElevatedButton(
        onPressed: onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.transparent,
          shadowColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
          ),
        ),
        child: isLoading
            ? const Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  SizedBox(
                    height: 24,
                    width: 24,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.8,
                      valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                    ),
                  ),
                  SizedBox(width: 14),
                  Text(
                    'Processing...',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                      letterSpacing: 0.6,
                    ),
                  ),
                ],
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    label,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                      letterSpacing: 1.2,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Container(
                    padding: const EdgeInsets.all(5),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.25),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(icon, color: Colors.white, size: 22),
                  ),
                ],
              ),
      ),
    );
  }
}
