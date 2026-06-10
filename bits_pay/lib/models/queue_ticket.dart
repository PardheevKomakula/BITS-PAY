enum QueueState {
  pending,
  processing,
  awaitingWebhook,
  success,
  failed,
  cancelled,
}

class QueueTicket {
  final String ticketId;
  final String studentId;
  final Map<String, double> cartSnapshot; // fee head id -> amount
  final DateTime createdAt;
  final int position;
  final int etaSeconds;
  final QueueState state;
  final int retryCount;

  QueueTicket({
    required this.ticketId,
    required this.studentId,
    required this.cartSnapshot,
    required this.createdAt,
    required this.position,
    required this.etaSeconds,
    required this.state,
    this.retryCount = 0,
  });

  factory QueueTicket.fromJson(Map<String, dynamic> json) {
    return QueueTicket(
      ticketId: json['ticketId'] ?? '',
      studentId: json['studentId'] ?? '',
      cartSnapshot: Map<String, double>.from(
        json['cartSnapshot'] ?? {},
      ),
      createdAt: DateTime.parse(json['createdAt'] ?? DateTime.now().toIso8601String()),
      position: json['position'] ?? 0,
      etaSeconds: json['etaSeconds'] ?? 0,
      state: QueueState.values.firstWhere(
        (e) => e.name == json['state'],
        orElse: () => QueueState.pending,
      ),
      retryCount: json['retryCount'] ?? 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'ticketId': ticketId,
      'studentId': studentId,
      'cartSnapshot': cartSnapshot,
      'createdAt': createdAt.toIso8601String(),
      'position': position,
      'etaSeconds': etaSeconds,
      'state': state.name,
      'retryCount': retryCount,
    };
  }

  QueueTicket copyWith({
    String? ticketId,
    String? studentId,
    Map<String, double>? cartSnapshot,
    DateTime? createdAt,
    int? position,
    int? etaSeconds,
    QueueState? state,
    int? retryCount,
  }) {
    return QueueTicket(
      ticketId: ticketId ?? this.ticketId,
      studentId: studentId ?? this.studentId,
      cartSnapshot: cartSnapshot ?? this.cartSnapshot,
      createdAt: createdAt ?? this.createdAt,
      position: position ?? this.position,
      etaSeconds: etaSeconds ?? this.etaSeconds,
      state: state ?? this.state,
      retryCount: retryCount ?? this.retryCount,
    );
  }
}
