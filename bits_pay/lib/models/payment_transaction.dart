import 'fee_allocation.dart';

enum PaymentStatus {
  pending,
  processing,
  awaitingWebhook,
  success,
  failed,
  cancelled,
}

enum PaymentMethod { upi, card, netbanking, wallet }

class PaymentTransaction {
  final String paymentId;
  final String orderId;
  final String? razorpayPaymentId;
  final PaymentMethod method;
  final double amount;
  final Map<String, double>
  allocations; // fee head id -> amount (for backward compatibility)
  final List<FeeAllocation> feeAllocations; // detailed allocations with names
  final PaymentStatus status;
  final DateTime createdAt;
  final DateTime? completedAt;
  final String? receiptNumber;
  final bool emailSent;
  
  // Failure-specific fields
  final String? errorCode;
  final String? errorDescription;
  final String? userFriendlyMessage;
  final String? errorCategory;
  final String? actionText;
  final bool canRetry;
  final int retryCount;
  final DateTime? failedAt;

  PaymentTransaction({
    required this.paymentId,
    required this.orderId,
    this.razorpayPaymentId,
    required this.method,
    required this.amount,
    required this.allocations,
    required this.feeAllocations,
    required this.status,
    required this.createdAt,
    this.completedAt,
    this.receiptNumber,
    this.emailSent = false,
    // Failure-specific fields
    this.errorCode,
    this.errorDescription,
    this.userFriendlyMessage,
    this.errorCategory,
    this.actionText,
    this.canRetry = false,
    this.retryCount = 0,
    this.failedAt,
  });

  static Map<String, double> _parseAllocations(dynamic allocations) {
    if (allocations == null) return {};

    if (allocations is List) {
      // Convert list format [{feeHeadId: 'tuition', amount: 1000}] to map {tuition: 1000.0}
      final Map<String, double> result = {};
      for (final allocation in allocations) {
        if (allocation is Map<String, dynamic>) {
          final feeHeadId = allocation['feeHeadId'] as String?;
          final amount = allocation['amount'];
          if (feeHeadId != null && amount != null) {
            result[feeHeadId] = (amount is num) ? amount.toDouble() : 0.0;
          }
        }
      }
      return result;
    } else if (allocations is Map<String, dynamic>) {
      // Convert map format {tuition: 1000} to map {tuition: 1000.0}
      return Map<String, double>.from(
        allocations.map(
          (key, value) =>
              MapEntry(key, (value is num) ? value.toDouble() : 0.0),
        ),
      );
    }

    return {};
  }

  static List<FeeAllocation> _parseFeeAllocations(dynamic allocations) {
    if (allocations == null) return [];

    if (allocations is List) {
      // Parse list format [{feeHeadId: 'id', feeHeadName: 'Hostel Fee', amount: 1000}]
      return allocations
          .whereType<Map<String, dynamic>>()
          .map((allocation) => FeeAllocation.fromJson(allocation))
          .toList();
    } else if (allocations is Map<String, dynamic>) {
      // Convert map format to list of allocations
      return allocations.entries
          .map(
            (entry) => FeeAllocation(
              feeHeadId: entry.key,
              feeHeadName: entry.key, // Fallback to ID as name
              amount: (entry.value is num) ? entry.value.toDouble() : 0.0,
            ),
          )
          .toList();
    }

    return [];
  }

  factory PaymentTransaction.fromJson(Map<String, dynamic> json) {
    final allocations = _parseAllocations(json['allocations']);
    final feeAllocations = _parseFeeAllocations(json['allocations']);

    return PaymentTransaction(
      paymentId: json['paymentId'] ?? '',
      orderId: json['orderId'] ?? '',
      razorpayPaymentId: json['razorpayPaymentId'],
      method: PaymentMethod.values.firstWhere(
        (e) => e.name == json['method'],
        orElse: () {
          print('🔍 [PaymentTransaction] Unknown method: ${json['method']}, defaulting to upi');
          return PaymentMethod.upi;
        },
      ),
      amount: (json['amount'] ?? 0).toDouble(),
      allocations: allocations,
      feeAllocations: feeAllocations,
      status: PaymentStatus.values.firstWhere(
        (e) => e.name == json['status'],
        orElse: () {
          print('🔍 [PaymentTransaction] Unknown status: ${json['status']}, defaulting to pending');
          return PaymentStatus.pending;
        },
      ),
      createdAt: _parseDateTime(json['createdAt']) ?? DateTime.now(),
      completedAt: _parseDateTime(json['completedAt']),
      receiptNumber: json['receiptNumber'],
      emailSent: json['emailSent'] ?? false,
      // Failure-specific fields
      errorCode: json['errorCode'],
      errorDescription: json['errorDescription'],
      userFriendlyMessage: json['userFriendlyMessage'],
      errorCategory: json['errorCategory'],
      actionText: json['actionText'],
      canRetry: json['canRetry'] ?? false,
      retryCount: json['retryCount'] ?? 0,
      failedAt: _parseDateTime(json['failedAt']),
    );
  }

  // Helper method to parse Firebase Timestamp or String dates
  static DateTime? _parseDateTime(dynamic timestamp) {
    if (timestamp == null) return null;
    
    // If it's already a string, parse it
    if (timestamp is String) {
      try {
        return DateTime.parse(timestamp);
      } catch (e) {
        print('Error parsing date string: $timestamp - $e');
        return null;
      }
    }
    
    // If it's a Firebase Timestamp object with _seconds
    if (timestamp is Map<String, dynamic> && timestamp.containsKey('_seconds')) {
      final seconds = timestamp['_seconds'] as int;
      final nanoseconds = timestamp['_nanoseconds'] as int? ?? 0;
      final milliseconds = seconds * 1000 + (nanoseconds / 1000000).round();
      return DateTime.fromMillisecondsSinceEpoch(milliseconds);
    }
    
    // If it's a number (milliseconds since epoch)
    if (timestamp is num) {
      return DateTime.fromMillisecondsSinceEpoch(timestamp.toInt());
    }
    
    // Fallback: try to convert to string and parse
    try {
      return DateTime.parse(timestamp.toString());
    } catch (e) {
      print('Error parsing timestamp: $timestamp - $e');
      return null;
    }
  }

  Map<String, dynamic> toJson() {
    return {
      'paymentId': paymentId,
      'orderId': orderId,
      'razorpayPaymentId': razorpayPaymentId,
      'method': method.name,
      'amount': amount,
      'allocations': feeAllocations
          .map((allocation) => allocation.toJson())
          .toList(),
      'status': status.name,
      'createdAt': createdAt.toIso8601String(),
      'completedAt': completedAt?.toIso8601String(),
      'receiptNumber': receiptNumber,
      'emailSent': emailSent,
      // Failure-specific fields
      'errorCode': errorCode,
      'errorDescription': errorDescription,
      'userFriendlyMessage': userFriendlyMessage,
      'errorCategory': errorCategory,
      'actionText': actionText,
      'canRetry': canRetry,
      'retryCount': retryCount,
      'failedAt': failedAt?.toIso8601String(),
    };
  }

  // Helper methods for UI
  bool get isFailed => status == PaymentStatus.failed;
  bool get isSuccess => status == PaymentStatus.success;
  bool get isPending => status == PaymentStatus.pending || status == PaymentStatus.processing || status == PaymentStatus.awaitingWebhook;
  
  String get displayStatus {
    switch (status) {
      case PaymentStatus.success:
        return 'Completed';
      case PaymentStatus.failed:
        return 'Failed';
      case PaymentStatus.pending:
        return 'Pending';
      case PaymentStatus.processing:
        return 'Processing';
      case PaymentStatus.awaitingWebhook:
        return 'Confirming';
      case PaymentStatus.cancelled:
        return 'Cancelled';
    }
  }
  
  String get displayMessage {
    if (isFailed && userFriendlyMessage != null) {
      return userFriendlyMessage!;
    }
    return displayStatus;
  }
}
