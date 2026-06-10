enum FeeCategory {
  tuition,
  hostel,
  library,
  university,
  lab,
  exam,
  sports,
  medical,
}

class FeeHead {
  final String id;
  final FeeCategory category;
  final String name;
  final double total;
  final double paid;
  final double due;
  final DateTime dueDate;
  final double minPayment;
  final bool isFullOnly;

  FeeHead({
    required this.id,
    required this.category,
    required this.name,
    required this.total,
    required this.paid,
    required this.due,
    required this.dueDate,
    required this.minPayment,
    this.isFullOnly = false,
  });

  factory FeeHead.fromJson(Map<String, dynamic> json) {
    // Handle Firebase data structure
    String feeName = json['name'] ?? '';
    FeeCategory category = FeeCategory.tuition;
    
    // Map fee names to categories
    if (feeName.toLowerCase().contains('tuition')) {
      category = FeeCategory.tuition;
    } else if (feeName.toLowerCase().contains('hostel')) category = FeeCategory.hostel;
    else if (feeName.toLowerCase().contains('library')) category = FeeCategory.library;
    else if (feeName.toLowerCase().contains('university')) category = FeeCategory.university;
    else if (feeName.toLowerCase().contains('lab') || feeName.toLowerCase().contains('crt')) category = FeeCategory.lab;
    else if (feeName.toLowerCase().contains('exam')) category = FeeCategory.exam;
    else if (feeName.toLowerCase().contains('sports')) category = FeeCategory.sports;
    else if (feeName.toLowerCase().contains('medical')) category = FeeCategory.medical;
    
    // Handle Firebase timestamp
    DateTime dueDate = DateTime.now();
    if (json['dueDate'] != null) {
      if (json['dueDate'] is Map && json['dueDate']['_seconds'] != null) {
        // Firebase Timestamp
        dueDate = DateTime.fromMillisecondsSinceEpoch(json['dueDate']['_seconds'] * 1000);
      } else if (json['dueDate'] is String) {
        dueDate = DateTime.parse(json['dueDate']);
      }
    }
    
    return FeeHead(
      id: json['id'] ?? '',
      category: category,
      name: feeName,
      total: (json['totalAmount'] ?? json['total'] ?? 0).toDouble(),
      paid: (json['paidAmount'] ?? json['paid'] ?? 0).toDouble(),
      due: (json['dueAmount'] ?? json['due'] ?? 0).toDouble(),
      dueDate: dueDate,
      minPayment: (json['minPayment'] ?? (json['dueAmount'] ?? json['due'] ?? 0)).toDouble(),
      isFullOnly: json['isFullPaymentOnly'] ?? json['isFullOnly'] ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'category': category.name,
      'name': name,
      'total': total,
      'paid': paid,
      'due': due,
      'dueDate': dueDate.toIso8601String(),
      'minPayment': minPayment,
      'isFullOnly': isFullOnly,
    };
  }

  FeeHead copyWith({
    String? id,
    FeeCategory? category,
    String? name,
    double? total,
    double? paid,
    double? due,
    DateTime? dueDate,
    double? minPayment,
    bool? isFullOnly,
  }) {
    return FeeHead(
      id: id ?? this.id,
      category: category ?? this.category,
      name: name ?? this.name,
      total: total ?? this.total,
      paid: paid ?? this.paid,
      due: due ?? this.due,
      dueDate: dueDate ?? this.dueDate,
      minPayment: minPayment ?? this.minPayment,
      isFullOnly: isFullOnly ?? this.isFullOnly,
    );
  }
}
