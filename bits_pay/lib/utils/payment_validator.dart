import '../models/fee_head.dart';

class PaymentValidationResult {
  final bool isValid;
  final List<String> errors;
  final double? validatedAmount;

  PaymentValidationResult({
    required this.isValid,
    required this.errors,
    this.validatedAmount,
  });
}

class PaymentValidator {
  static const double minPaymentAmount = 100.0;

  /// Validate payment amount for a specific fee head
  static PaymentValidationResult validatePaymentAmount(
    double amount,
    FeeHead feeHead,
  ) {
    final errors = <String>[];

    // Check if amount is positive
    if (amount <= 0) {
      errors.add('Payment amount must be greater than zero');
    }

    // Check minimum payment amount
    if (amount < minPaymentAmount) {
      errors.add('Minimum payment amount is ₹${minPaymentAmount.toInt()}');
    }

    // Check if amount exceeds due balance
    if (amount > feeHead.due) {
      errors.add(
        'Payment amount (₹${amount.toInt()}) cannot exceed due amount (₹${feeHead.due.toInt()})',
      );
    }

    // Check if fee head requires full payment only
    if (feeHead.isFullOnly && amount != feeHead.due) {
      errors.add(
        '${feeHead.name} requires full payment of ₹${feeHead.due.toInt()}',
      );
    }

    // Round amount to 2 decimal places
    final validatedAmount = (amount * 100).round() / 100;

    return PaymentValidationResult(
      isValid: errors.isEmpty,
      errors: errors,
      validatedAmount: errors.isEmpty ? validatedAmount : null,
    );
  }

  /// Validate multiple fee allocations
  static PaymentValidationResult validateFeeAllocations(
    Map<String, double> allocations,
    List<FeeHead> feeHeads,
  ) {
    final errors = <String>[];
    double totalAmount = 0.0;

    if (allocations.isEmpty) {
      errors.add('At least one fee must be selected for payment');
      return PaymentValidationResult(isValid: false, errors: errors);
    }

    for (final entry in allocations.entries) {
      final feeId = entry.key;
      final amount = entry.value;

      // Find corresponding fee head
      final feeHead = feeHeads.firstWhere(
        (f) => f.id == feeId,
        orElse: () => throw ArgumentError('Fee head not found: $feeId'),
      );

      // Validate amount for this fee head
      final validation = validatePaymentAmount(amount, feeHead);
      if (!validation.isValid) {
        errors.addAll(
          validation.errors.map((error) => '${feeHead.name}: $error'),
        );
      } else {
        totalAmount += validation.validatedAmount!;
      }
    }

    return PaymentValidationResult(
      isValid: errors.isEmpty,
      errors: errors,
      validatedAmount: errors.isEmpty ? (totalAmount * 100).round() / 100 : null,
    );
  }

  /// Validate email format
  static bool isValidEmail(String email) {
    final emailRegex = RegExp(
      r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
    );
    return emailRegex.hasMatch(email);
  }

  /// Validate hall ticket format
  static bool isValidHallTicket(String hallTicket) {
    // Assuming hall ticket format: alphanumeric, 8-12 characters
    final hallTicketRegex = RegExp(r'^[A-Z0-9]{8,12}$');
    return hallTicketRegex.hasMatch(hallTicket.toUpperCase());
  }

  /// Sanitize amount input (remove non-numeric characters except decimal point)
  static String sanitizeAmountInput(String input) {
    return input.replaceAll(RegExp(r'[^\d.]'), '');
  }

  /// Format amount for display
  static String formatAmount(double amount) {
    return '₹${amount.toStringAsFixed(0)}';
  }

  /// Parse amount from string input
  static double? parseAmount(String input) {
    final sanitized = sanitizeAmountInput(input);
    return double.tryParse(sanitized);
  }

  /// Check if payment amount meets minimum requirements
  static bool meetsMinimumAmount(double amount) {
    return amount >= minPaymentAmount;
  }

  /// Get user-friendly error message for common validation errors
  static String getUserFriendlyError(String error) {
    if (error.contains('minimum payment')) {
      return 'Please enter at least ₹${minPaymentAmount.toInt()}';
    } else if (error.contains('exceeds due amount')) {
      return 'Amount cannot be more than what you owe';
    } else if (error.contains('full payment')) {
      return 'This fee requires full payment only';
    } else if (error.contains('greater than zero')) {
      return 'Please enter a valid amount';
    }
    return error;
  }
}