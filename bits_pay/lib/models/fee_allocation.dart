class FeeAllocation {
  final String feeHeadId;
  final String feeHeadName;
  final double amount;

  FeeAllocation({
    required this.feeHeadId,
    required this.feeHeadName,
    required this.amount,
  });

  factory FeeAllocation.fromJson(Map<String, dynamic> json) {
    return FeeAllocation(
      feeHeadId: json['feeHeadId'] ?? '',
      feeHeadName: json['feeHeadName'] ?? json['name'] ?? 'Unknown Fee',
      amount: (json['amount'] ?? 0).toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'feeHeadId': feeHeadId,
      'feeHeadName': feeHeadName,
      'amount': amount,
    };
  }
}