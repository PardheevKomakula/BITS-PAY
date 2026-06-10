import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'dart:convert';
import '../models/student.dart';
import '../models/fee_head.dart';
import '../models/payment_transaction.dart';
import '../models/fee_allocation.dart';
import '../models/queue_ticket.dart';
import '../constants/app_constants.dart';
import '../services/api_service.dart';

class AppState extends ChangeNotifier {
  // Authentication state
  Student? _currentStudent;
  bool _isLoggedIn = false;
  bool _isLoading = false;

  // Fee data
  List<FeeHead> _feeHeads = [];
  List<PaymentTransaction> _paymentHistory = [];

  // Queue state
  QueueTicket? _currentQueueTicket;
  bool _isInQueue = false;

  // Getters
  Student? get currentStudent => _currentStudent;
  bool get isLoggedIn => _isLoggedIn;
  bool get isLoading => _isLoading;
  List<FeeHead> get feeHeads => _feeHeads;
  List<PaymentTransaction> get paymentHistory => _paymentHistory;
  QueueTicket? get currentQueueTicket => _currentQueueTicket;
  bool get isInQueue => _isInQueue;

  // Calculate total outstanding amount
  double get totalOutstanding {
    return _feeHeads.fold(0.0, (sum, fee) => sum + fee.due);
  }

  // Calculate total paid amount
  double get totalPaid {
    return _feeHeads.fold(0.0, (sum, fee) => sum + fee.paid);
  }

  // Login with API data
  Future<void> loginWithApiData(
    Map<String, dynamic> userData,
    Map<String, dynamic>? studentData,
  ) async {
    print('🔍 [AppState] loginWithApiData called');
    print('🔍 [AppState] userData: $userData');
    print('🔍 [AppState] studentData: $studentData');

    _setLoading(true);

    try {
      if (studentData != null) {
        print('🔍 [AppState] Creating student from studentData');
        _currentStudent = Student.fromJson(studentData);
      } else {
        print('🔍 [AppState] Creating student from userData');
        // Create student from user data if no student profile
        _currentStudent = Student(
          hallTicket: userData['hallTicket'],
          name: userData['fullName'],
          course: 'Unknown',
          year: 1,
          section: 'Unknown',
          email: userData['email'],
          phone: '',
        );
      }

      print('🔍 [AppState] Student created: ${_currentStudent?.hallTicket}');
      _isLoggedIn = true;

      // 🚀 OPTIMIZATION: Load data in background for instant login
      // Don't await this - let the Home Screen handle the loading state
      print('🔍 [AppState] Starting background data load...');
      _loadStudentDataFromApi().then((_) {
        print('✅ [AppState] Background data load completed');
        _setLoading(false);
      }).catchError((e) {
        print('❌ [AppState] Background data load failed: $e');
        _setLoading(false);
      });

      // Notify listeners to trigger navigation immediately
      notifyListeners();
      print('✅ [AppState] Login state set - navigating immediately');
    } catch (e) {
      print('❌ [AppState] Login error: $e');
      _setLoading(false);
      rethrow;
    }
  }

  // Public method to refresh student data
  Future<void> refreshStudentData() async {
    if (_currentStudent != null) {
      await _loadStudentDataFromApi();
    }
  }

  // Public method to refresh payment history
  Future<void> refreshPaymentHistory() async {
    if (_currentStudent != null) {
      await _loadPaymentHistoryInBackground();
    }
  }

  // Add new payment to history (called after successful payment)
  Future<void> addPaymentToHistory(PaymentTransaction payment) async {
    _paymentHistory.insert(0, payment);
    await _cachePaymentHistory();
    notifyListeners();
    print('✅ [AppState] Added new payment to history: ${payment.paymentId}');
  }

  // Load student's fee data from Firebase API
  Future<void> _loadStudentDataFromApi() async {
    if (_currentStudent == null) {
      print('❌ [AppState] No current student, cannot load data');
      return;
    }

    print(
      '🔍 [AppState] Loading data for student: ${_currentStudent!.hallTicket}',
    );

    try {
      final apiService = ApiService();

      // Load only fee heads first for faster login, load history in background
      print('🔍 [AppState] Loading dashboard data for faster login...');
      final dashboardResponse = await apiService.getStudentDashboard(
        _currentStudent!.hallTicket,
      );

      // Process dashboard data immediately
      print('🔍 [AppState] Dashboard response received: $dashboardResponse');
      if (dashboardResponse['success']) {
        final dynamic dashboardData = dashboardResponse['dashboard'];
        print(
          '🔍 [AppState] Dashboard data type: ${dashboardData.runtimeType}',
        );

        if (dashboardData != null && dashboardData['feeHeads'] != null) {
          final dynamic feeData = dashboardData['feeHeads'];
          print('🔍 [AppState] Fee data length: ${feeData.length}');

          if (feeData.isNotEmpty) {
            print('🔍 [AppState] First fee item: ${feeData[0]}');
          }

          _feeHeads = feeData.map<FeeHead>((data) {
            try {
              return FeeHead.fromJson(data);
            } catch (e) {
              print('❌ [AppState] Error parsing fee head: $e');
              print('❌ [AppState] Fee head data: $data');
              rethrow;
            }
          }).toList();
          print(
            '✅ [AppState] Loaded ${_feeHeads.length} fee heads from dashboard',
          );

          // Update student totals from dashboard summary
          final summary = dashboardData['summary'];
          if (summary != null) {
            print(
              '🔍 [AppState] Dashboard summary - Total Outstanding: ₹${summary['totalDue']}, Total Paid: ₹${summary['totalPaid']}',
            );
          }
        } else {
          print('❌ [AppState] Dashboard fee data is null or not available');
          _feeHeads = [];
        }

        // Print fee details for debugging
        for (int i = 0; i < _feeHeads.length && i < 3; i++) {
          final fee = _feeHeads[i];
          print(
            '🔍 [AppState] Fee ${i + 1}: ${fee.name} - Total: ₹${fee.total}, Paid: ₹${fee.paid}, Due: ₹${fee.due}',
          );
        }
      } else {
        print(
          '❌ [AppState] Failed to load dashboard data: ${dashboardResponse['message']}',
        );
        _feeHeads = [];
      }

      // Load payment history in background (don't wait for it)
      print('🔍 [AppState] Loading payment history in background...');
      _loadPaymentHistoryInBackground();
    } catch (e) {
      print('❌ [AppState] Error loading data from Firebase: $e');
      // Set empty data if API fails
      _feeHeads = [];
      _paymentHistory = [];
    }
  }

  // Load payment history in background (doesn't block login)
  Future<void> _loadPaymentHistoryInBackground() async {
    if (_currentStudent == null) return;

    try {
      // First, load cached history from local storage for instant display
      await _loadCachedPaymentHistory();

      // Then fetch fresh data from API
      final apiService = ApiService();
      final historyResponse = await apiService.getPaymentHistoryWithAuth();

      print(
        '🔍 [AppState] Background history response received: $historyResponse',
      );
      if (historyResponse['success']) {
        final historyData = historyResponse['data']['transactions'] as List;
        print(
          '🔍 [AppState] Background history data length: ${historyData.length}',
        );

        _paymentHistory = historyData.map((data) {
          try {
            return PaymentTransaction.fromJson(data);
          } catch (e) {
            print('❌ [AppState] Error parsing payment transaction: $e');
            rethrow;
          }
        }).toList();
        print(
          '✅ [AppState] Background loaded ${_paymentHistory.length} payment transactions',
        );

        // Cache the fresh data locally
        await _cachePaymentHistory();

        // Notify listeners that history is now available
        notifyListeners();
      } else {
        print('⚠️ [AppState] Payment history not available in background');
        // Keep cached data if API fails
        if (_paymentHistory.isEmpty) {
          _paymentHistory = [];
        }
      }
    } catch (e) {
      print('❌ [AppState] Error loading payment history in background: $e');
      // Keep cached data if API fails
      if (_paymentHistory.isEmpty) {
        _paymentHistory = [];
      }
    }
  }

  // Cache payment history to local storage
  Future<void> _cachePaymentHistory() async {
    if (_currentStudent == null || _paymentHistory.isEmpty) return;

    try {
      final prefs = await SharedPreferences.getInstance();
      final cacheKey = 'payment_history_${_currentStudent!.hallTicket}';

      final historyJson = _paymentHistory.map((tx) => tx.toJson()).toList();
      await prefs.setString(cacheKey, jsonEncode(historyJson));
      await prefs.setInt(
        '${cacheKey}_timestamp',
        DateTime.now().millisecondsSinceEpoch,
      );

      print(
        '💾 [AppState] Cached ${_paymentHistory.length} transactions locally',
      );
    } catch (e) {
      print('❌ [AppState] Error caching payment history: $e');
    }
  }

  // Load cached payment history from local storage
  Future<void> _loadCachedPaymentHistory() async {
    if (_currentStudent == null) return;

    try {
      final prefs = await SharedPreferences.getInstance();
      final cacheKey = 'payment_history_${_currentStudent!.hallTicket}';

      final cachedData = prefs.getString(cacheKey);
      final cacheTimestamp = prefs.getInt('${cacheKey}_timestamp') ?? 0;

      if (cachedData != null) {
        // Check if cache is not too old (24 hours)
        final now = DateTime.now().millisecondsSinceEpoch;
        final cacheAge = now - cacheTimestamp;
        final maxCacheAge = 24 * 60 * 60 * 1000; // 24 hours

        if (cacheAge < maxCacheAge) {
          final historyJson = jsonDecode(cachedData) as List;
          _paymentHistory = historyJson
              .map((data) => PaymentTransaction.fromJson(data))
              .toList();

          print(
            '💾 [AppState] Loaded ${_paymentHistory.length} cached transactions (${(cacheAge / 1000 / 60).round()} min old)',
          );
          notifyListeners(); // Show cached data immediately
        } else {
          print('💾 [AppState] Cached data too old, will fetch fresh data');
        }
      }
    } catch (e) {
      print('❌ [AppState] Error loading cached payment history: $e');
    }
  }

  // Join payment queue
  Future<String> joinPaymentQueue(Map<String, double> cartSnapshot) async {
    _setLoading(true);

    try {
      // Simulate API call
      await Future.delayed(const Duration(seconds: 1));

      // Generate random position
      final position =
          AppConstants.minQueuePosition +
          (DateTime.now().millisecondsSinceEpoch %
              (AppConstants.maxQueuePosition - AppConstants.minQueuePosition));

      // Calculate ETA based on position and processing rate
      final etaSeconds = (position * 60 / AppConstants.queueProcessingRate)
          .round();

      _currentQueueTicket = QueueTicket(
        ticketId: 'ticket_${DateTime.now().millisecondsSinceEpoch}',
        studentId: _currentStudent!.hallTicket,
        cartSnapshot: cartSnapshot,
        createdAt: DateTime.now(),
        position: position,
        etaSeconds: etaSeconds,
        state: QueueState.pending,
      );

      _isInQueue = true;
      _setLoading(false);
      notifyListeners();

      return _currentQueueTicket!.ticketId;
    } catch (e) {
      _setLoading(false);
      rethrow;
    }
  }

  // Update queue position (simulate polling)
  Future<void> updateQueuePosition() async {
    if (_currentQueueTicket == null) return;

    try {
      // Simulate position update
      await Future.delayed(const Duration(milliseconds: 500));

      if (_currentQueueTicket!.position > 1) {
        _currentQueueTicket = _currentQueueTicket!.copyWith(
          position: _currentQueueTicket!.position - 1,
          etaSeconds:
              ((_currentQueueTicket!.position - 1) *
                      60 /
                      AppConstants.queueProcessingRate)
                  .round(),
        );
      } else {
        // It's our turn to process
        _currentQueueTicket = _currentQueueTicket!.copyWith(
          state: QueueState.processing,
          position: 0,
          etaSeconds: 0,
        );
      }

      notifyListeners();
    } catch (e) {
      // Handle error silently
    }
  }

  // Process payment (simulate payment flow)
  Future<bool> processPayment(String orderId) async {
    if (_currentQueueTicket == null) return false;

    _setLoading(true);

    try {
      // Simulate payment processing
      await Future.delayed(const Duration(seconds: 2));

      // Simulate successful payment
      final feeAllocations = _currentQueueTicket!.cartSnapshot.entries.map((
        entry,
      ) {
        // Find the fee head name from the current fee heads
        final feeHead = _feeHeads.firstWhere(
          (fee) => fee.id == entry.key,
          orElse: () => throw Exception('Fee head not found'),
        );

        return FeeAllocation(
          feeHeadId: entry.key,
          feeHeadName: feeHead.name,
          amount: entry.value,
        );
      }).toList();

      final payment = PaymentTransaction(
        paymentId: 'pay_${DateTime.now().millisecondsSinceEpoch}',
        orderId: orderId,
        razorpayPaymentId: 'pay_${DateTime.now().millisecondsSinceEpoch}',
        method: PaymentMethod.upi,
        amount: _currentQueueTicket!.cartSnapshot.values.fold(
          0.0,
          (sum, amount) => sum + amount,
        ),
        allocations: _currentQueueTicket!.cartSnapshot,
        feeAllocations: feeAllocations,
        status: PaymentStatus.success,
        createdAt: DateTime.now(),
        completedAt: DateTime.now(),
        receiptNumber: 'RCP${DateTime.now().millisecondsSinceEpoch}',
        emailSent: true,
      );

      // Add to payment history
      _paymentHistory.insert(0, payment);

      // Cache the updated history
      await _cachePaymentHistory();

      // Update fee heads
      _updateFeeHeadsAfterPayment(payment);

      // Clear queue ticket
      _currentQueueTicket = null;
      _isInQueue = false;

      _setLoading(false);
      notifyListeners();

      return true;
    } catch (e) {
      _setLoading(false);
      rethrow;
    }
  }

  // Update fee heads after successful payment
  void _updateFeeHeadsAfterPayment(PaymentTransaction payment) {
    for (final entry in payment.allocations.entries) {
      final feeHeadId = entry.key;
      final amount = entry.value;

      final index = _feeHeads.indexWhere((fee) => fee.id == feeHeadId);
      if (index != -1) {
        final feeHead = _feeHeads[index];
        _feeHeads[index] = feeHead.copyWith(
          paid: feeHead.paid + amount,
          due: feeHead.due - amount,
        );
      }
    }
  }

  // Logout (keep payment history cached locally)
  void logout() {
    _currentStudent = null;
    _isLoggedIn = false;
    _feeHeads.clear();
    // DON'T clear payment history - keep it cached for next login
    // _paymentHistory.clear(); // Removed this line
    _currentQueueTicket = null;
    _isInQueue = false;
    _setLoading(false);
    notifyListeners();
  }

  // Clear all data (for complete logout/data reset)
  Future<void> clearAllData() async {
    try {
      final prefs = await SharedPreferences.getInstance();

      // Clear cached payment history for current student
      if (_currentStudent != null) {
        final cacheKey = 'payment_history_${_currentStudent!.hallTicket}';
        await prefs.remove(cacheKey);
        await prefs.remove('${cacheKey}_timestamp');
      }

      // Clear all app data
      _currentStudent = null;
      _isLoggedIn = false;
      _feeHeads.clear();
      _paymentHistory.clear();
      _currentQueueTicket = null;
      _isInQueue = false;
      _setLoading(false);
      notifyListeners();

      print('🗑️ [AppState] All data cleared including cached history');
    } catch (e) {
      print('❌ [AppState] Error clearing all data: $e');
    }
  }

  // Helper method to set loading state
  void _setLoading(bool loading) {
    _isLoading = loading;
    notifyListeners();
  }

  // Force logout on app kill
  void forceLogout() {
    logout();
  }
}
