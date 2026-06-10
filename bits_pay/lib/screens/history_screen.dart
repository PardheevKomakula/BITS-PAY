import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';
import '../providers/app_state.dart';
import '../models/payment_transaction.dart';
import '../services/api_service.dart';
// 🚀 NEW: Import proper logging

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  bool _isLoading = false;
  String _selectedFilter = 'all';
  int _currentPage = 1;
  final int _itemsPerPage = 10;
  bool _hasMore = true;
  List<PaymentTransaction> _allTransactions = [];
  List<PaymentTransaction> _filteredTransactions = [];

  @override
  void initState() {
    super.initState();
    _loadTransactions();
  }

  Future<void> _loadTransactions() async {
    if (_isLoading) return;

    setState(() {
      _isLoading = true;
    });

    try {
      final appState = Provider.of<AppState>(context, listen: false);
      final apiService = ApiService();

      final response = await apiService.getPaymentHistoryWithAuth(
        page: _currentPage,
        limit: _itemsPerPage,
        status: _selectedFilter == 'all' ? 'all' : _selectedFilter,
      );

      if (response['success'] == true) {
        final List<dynamic> transactionData =
            response['data']['transactions'] ?? [];
        final List<PaymentTransaction> newTransactions = transactionData
            .map((data) {
              print('🔍 [History] Parsing transaction: ${data['id']} - status: ${data['status']}');
              return PaymentTransaction.fromJson(data);
            })
            .toList();

        print('🔍 [History] Loaded ${newTransactions.length} new transactions');
        
        setState(() {
          if (_currentPage == 1) {
            _allTransactions = newTransactions;
          } else {
            _allTransactions.addAll(newTransactions);
          }

          print('🔍 [History] Total transactions after loading: ${_allTransactions.length}');

          // CRITICAL: Sort all transactions by date (newest first) after loading
          _allTransactions.sort((a, b) {
            try {
              final dateA = a.completedAt ?? a.createdAt;
              final dateB = b.completedAt ?? b.createdAt;
              return dateB.compareTo(dateA); // Newest first (descending order)
            } catch (e) {
              print('Error sorting all transactions: $e');
              return 0;
            }
          });

          print(
            '🔍 [History] Loaded and sorted ${_allTransactions.length} total transactions',
          );

          _applyFilter();
          _hasMore = newTransactions.length == _itemsPerPage;
        });
      }
    } catch (e) {
      print('Error loading transactions: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to load payment history: ${e.toString()}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  void _applyFilter() {
    print('🔍 [History] Applying filter: $_selectedFilter');
    print('🔍 [History] All transactions count: ${_allTransactions.length}');
    
    // Debug: Print all transaction statuses
    for (int i = 0; i < _allTransactions.length; i++) {
      final transaction = _allTransactions[i];
      print('🔍 [History] Transaction $i: status="${transaction.status}", amount=₹${transaction.amount}');
    }
    
    setState(() {
      if (_selectedFilter == 'all') {
        _filteredTransactions = List.from(_allTransactions);
        print('🔍 [History] No filter applied - showing all ${_filteredTransactions.length} transactions');
      } else {
        _filteredTransactions = _allTransactions
            .where((transaction) => transaction.status.name == _selectedFilter)
            .toList();
        print('🔍 [History] Filtered by status "$_selectedFilter" - ${_filteredTransactions.length} transactions match');
      }

      // CRITICAL: Sort by date (newest first) to ensure proper order
      _filteredTransactions.sort((a, b) {
        try {
          final dateA = a.completedAt ?? a.createdAt;
          final dateB = b.completedAt ?? b.createdAt;
          return dateB.compareTo(dateA); // Newest first (descending order)
        } catch (e) {
          print('Error sorting transactions: $e');
          return 0;
        }
      });

      print(
        '🔍 [History] Final filtered and sorted ${_filteredTransactions.length} transactions',
      );
      if (_filteredTransactions.isNotEmpty) {
        print(
          '🔍 [History] First transaction date: ${_filteredTransactions.first.completedAt ?? _filteredTransactions.first.createdAt}',
        );
        print(
          '🔍 [History] Last transaction date: ${_filteredTransactions.last.completedAt ?? _filteredTransactions.last.createdAt}',
        );
      }
    });
  }

  Future<void> _refreshTransactions() async {
    _currentPage = 1;
    _hasMore = true;
    _allTransactions.clear();
    _filteredTransactions.clear();

    // Also refresh the app state history cache
    final appState = Provider.of<AppState>(context, listen: false);
    await appState.refreshPaymentHistory();

    await _loadTransactions();
  }

  Future<void> _retryPayment(PaymentTransaction failedTransaction) async {
    try {
      // Check retry eligibility first
      if (failedTransaction.retryCount >= 3) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                const Icon(Icons.warning, color: Colors.white),
                const SizedBox(width: 12),
                const Text('Maximum retry attempts (3) reached'),
              ],
            ),
            backgroundColor: Colors.orange,
            behavior: SnackBarBehavior.floating,
          ),
        );
        return;
      }

      // Show enhanced confirmation dialog
      final shouldRetry = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: Row(
            children: [
              Icon(Icons.refresh, color: Colors.orange.shade600),
              const SizedBox(width: 8),
              const Text('Retry Payment'),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Retry payment of ₹${failedTransaction.amount.toStringAsFixed(2)}?',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
              ),
              const SizedBox(height: 12),
              
              // Retry count info
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.blue[50],
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: Colors.blue[200]!),
                ),
                child: Row(
                  children: [
                    Icon(Icons.info_outline, color: Colors.blue[700], size: 16),
                    const SizedBox(width: 6),
                    Text(
                      'Attempt ${failedTransaction.retryCount + 1} of 3',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.blue[700],
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
              
              if (failedTransaction.userFriendlyMessage != null) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Colors.red[50],
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: Colors.red[200]!),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Previous error:',
                        style: TextStyle(
                          fontSize: 11,
                          color: Colors.red[600],
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        failedTransaction.userFriendlyMessage!,
                        style: TextStyle(
                          fontSize: 12,
                          color: Colors.red[700],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              
              if (failedTransaction.actionText != null) ...[
                const SizedBox(height: 8),
                Text(
                  failedTransaction.actionText!,
                  style: TextStyle(
                    fontSize: 11,
                    color: Colors.grey[600],
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(context).pop(true),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.orange.shade600,
              ),
              child: const Text('Retry Payment', style: TextStyle(color: Colors.white)),
            ),
          ],
        ),
      );

      if (shouldRetry != true) return;

      // Show loading indicator with retry count
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => AlertDialog(
          content: Row(
            children: [
              const CircularProgressIndicator(),
              const SizedBox(width: 16),
              Expanded(
                child: Text('Creating retry payment (${failedTransaction.retryCount + 1}/3)...'),
              ),
            ],
          ),
        ),
      );

      // Use PaymentCallbackHandler to retry payment
      final callbackHandler = PaymentCallbackHandler();
      final result = await callbackHandler.retryPayment(
        originalOrderId: failedTransaction.orderId,
        hallTicket:
            'current_user', // TODO: Get actual hall ticket from user session
        originalOrderDetails: {
          'amount': failedTransaction.amount,
          'allocations': failedTransaction.feeAllocations
              .map(
                (allocation) => {
                  'feeHeadId': allocation.feeHeadId,
                  'feeHeadName': allocation.feeHeadName,
                  'amount': allocation.amount,
                },
              )
              .toList(),
        },
      );

      // Close loading dialog
      Navigator.of(context).pop();

      if (result.success) {
        // Show success with retry count
        final retryCount = result.data?['retryCount'] ?? (failedTransaction.retryCount + 1);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                const Icon(Icons.check_circle, color: Colors.white),
                const SizedBox(width: 12),
                Expanded(
                  child: Text('Retry payment initiated (attempt $retryCount of 3)'),
                ),
              ],
            ),
            backgroundColor: Colors.green,
            behavior: SnackBarBehavior.floating,
            duration: const Duration(seconds: 4),
          ),
        );

        // Refresh transactions to show updated status
        _refreshTransactions();
      } else {
        // Show enhanced error message
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.error, color: Colors.white),
                    const SizedBox(width: 12),
                    const Text('Retry Failed', style: TextStyle(fontWeight: FontWeight.bold)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  result.message,
                  style: const TextStyle(fontSize: 13),
                ),
              ],
            ),
            backgroundColor: Colors.red,
            behavior: SnackBarBehavior.floating,
            duration: const Duration(seconds: 5),
            action: SnackBarAction(
              label: 'Dismiss',
              textColor: Colors.white,
              onPressed: () {},
            ),
          ),
        );
      }
    } catch (e) {
      // Close loading dialog if still open
      if (Navigator.canPop(context)) {
        Navigator.of(context).pop();
      }

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              const Icon(Icons.error, color: Colors.white),
              const SizedBox(width: 12),
              Expanded(child: Text('Error retrying payment: $e')),
            ],
          ),
          backgroundColor: Colors.red,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  void _loadMoreTransactions() {
    if (_hasMore && !_isLoading) {
      _currentPage++;
      _loadTransactions();
    }
  }

  // Download methods removed - receipts are sent via email automatically

  String _getPaymentMethodText(PaymentMethod method) {
    switch (method) {
      case PaymentMethod.upi:
        return 'UPI';
      case PaymentMethod.card:
        return 'Card';
      case PaymentMethod.netbanking:
        return 'Net Banking';
      case PaymentMethod.wallet:
        return 'Wallet';
    }
  }

  String _formatTransactionDate(DateTime dateTime) {
    try {
      // Convert to local timezone if needed
      final localDateTime = dateTime.toLocal();

      // Format with proper timezone handling
      return DateFormat('MMM dd, yyyy • hh:mm a').format(localDateTime);
    } catch (e) {
      print('Error formatting date: $e');
      // Fallback to simple format
      return dateTime.toString().substring(0, 16);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Payment History'),
        backgroundColor: const Color(0xFF0A2647),
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _refreshTransactions,
          ),
        ],
      ),
      body: Column(
        children: [
          // Filter Tabs
          Container(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                _buildFilterChip('All', 'all'),
                const SizedBox(width: 8),
                _buildFilterChip('Success', 'success'),
                const SizedBox(width: 8),
                _buildFilterChip('Failed', 'failed'),
                const SizedBox(width: 8),
                _buildFilterChip('Pending', 'pending'),
              ],
            ),
          ),

          // Transaction List
          Expanded(
            child: _filteredTransactions.isEmpty && !_isLoading
                ? _buildEmptyState()
                : RefreshIndicator(
                    onRefresh: _refreshTransactions,
                    child: ListView.builder(
                      padding: const EdgeInsets.all(16),
                      itemCount:
                          _filteredTransactions.length + (_hasMore ? 1 : 0),
                      itemBuilder: (context, index) {
                        if (index == _filteredTransactions.length) {
                          // Load more indicator
                          if (_hasMore) {
                            _loadMoreTransactions();
                            return const Padding(
                              padding: EdgeInsets.all(16),
                              child: Center(child: CircularProgressIndicator()),
                            );
                          }
                          return const SizedBox.shrink();
                        }

                        final transaction = _filteredTransactions[index];
                        return _buildTransactionCard(transaction);
                      },
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChip(String label, String value) {
    final isSelected = _selectedFilter == value;
    return GestureDetector(
      onTap: () {
        setState(() {
          _selectedFilter = value;
          _applyFilter();
        });
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFF0A2647) : Colors.grey[200],
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: isSelected ? Colors.white : Colors.black,
            fontWeight: FontWeight.w500,
          ),
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return const Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.receipt_long, size: 64, color: Colors.grey),
          SizedBox(height: 16),
          Text(
            'No transactions found',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w500,
              color: Colors.grey,
            ),
          ),
          SizedBox(height: 8),
          Text(
            'Your payment history will appear here',
            style: TextStyle(fontSize: 14, color: Colors.grey),
          ),
        ],
      ),
    );
  }

  Widget _buildTransactionCard(PaymentTransaction transaction) {
    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header Row
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  '₹${transaction.amount.toStringAsFixed(2)}',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF0A2647),
                  ),
                ),
                _buildStatusBadge(transaction.status),
              ],
            ),

            const SizedBox(height: 8),

            Text(
              _formatTransactionDate(
                transaction.completedAt ?? transaction.createdAt,
              ),
              style: TextStyle(fontSize: 14, color: Colors.grey[600]),
            ),

            const SizedBox(height: 12),

            // Transaction Details
            _buildDetailRow('Payment ID', transaction.paymentId),
            if (transaction.receiptNumber != null)
              _buildDetailRow('Receipt No.', transaction.receiptNumber!),
            _buildDetailRow(
              'Payment Method',
              _getPaymentMethodText(transaction.method),
            ),

            // Failure-specific details
            if (transaction.isFailed) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.red[50],
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.red[200]!),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.error_outline,
                          color: Colors.red[700],
                          size: 16,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'Payment Failed',
                          style: TextStyle(
                            color: Colors.red[800],
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (transaction.retryCount > 0) ...[
                          const Spacer(),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.orange[100],
                              borderRadius: BorderRadius.circular(4),
                              border: Border.all(color: Colors.orange[300]!),
                            ),
                            child: Text(
                              'Retry ${transaction.retryCount}/3',
                              style: TextStyle(
                                color: Colors.orange[800],
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    if (transaction.userFriendlyMessage != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        transaction.userFriendlyMessage!,
                        style: TextStyle(color: Colors.red[700], fontSize: 13),
                      ),
                    ],
                    if (transaction.actionText != null) ...[
                      const SizedBox(height: 4),
                      Text(
                        transaction.actionText!,
                        style: TextStyle(
                          color: Colors.red[600],
                          fontSize: 12,
                          fontStyle: FontStyle.italic,
                        ),
                      ),
                    ],
                    if (transaction.errorCode != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        'Error Code: ${transaction.errorCode}',
                        style: TextStyle(
                          color: Colors.red[600],
                          fontSize: 11,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],

            // Fee Allocations
            if (transaction.feeAllocations.isNotEmpty) ...[
              const SizedBox(height: 12),
              const Text(
                'Fee Breakdown:',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              ...transaction.feeAllocations.map((allocation) {
                print(
                  '🔍 [History] Using feeAllocations: ${allocation.feeHeadName} - ₹${allocation.amount}',
                );
                return _buildAllocationRow(
                  allocation.feeHeadName,
                  allocation.amount,
                );
              }),
            ] else if (transaction.allocations.isNotEmpty) ...[
              // Fallback to old allocation format if new format not available
              const SizedBox(height: 12),
              const Text(
                'Fee Breakdown:',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              ...transaction.allocations.entries.map((entry) {
                final feeName = _getFeeHeadName(entry.key);
                print(
                  '🔍 [History] Using allocations fallback: ${entry.key} -> $feeName - ₹${entry.value}',
                );
                return _buildAllocationRow(feeName, entry.value);
              }),
            ],

            const SizedBox(height: 16),

            // Action buttons based on transaction status
            if (transaction.isFailed && transaction.canRetry) ...[
              // Retry button for failed payments
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () => _retryPayment(transaction),
                  icon: const Icon(Icons.refresh, size: 18),
                  label: const Text('Retry Payment'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.orange.shade600,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
              ),
            ] else if (transaction.isSuccess) ...[
              // Receipt info message for successful payments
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
            ] else if (transaction.isPending) ...[
              // Status info for pending payments
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.blue[50],
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.blue[200]!),
                ),
                child: Row(
                  children: [
                    Icon(Icons.info_outline, color: Colors.blue[700], size: 16),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Payment is being processed. You will receive confirmation shortly.',
                        style: TextStyle(
                          color: Colors.blue[800],
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildStatusBadge(PaymentStatus status) {
    Color color;
    String text;

    switch (status) {
      case PaymentStatus.success:
        color = Colors.green;
        text = 'SUCCESS';
        break;
      case PaymentStatus.failed:
        color = Colors.red;
        text = 'FAILED';
        break;
      case PaymentStatus.pending:
      case PaymentStatus.processing:
      case PaymentStatus.awaitingWebhook:
        color = Colors.orange;
        text = 'PENDING';
        break;
      case PaymentStatus.cancelled:
        color = Colors.grey;
        text = 'CANCELLED';
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        text,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 12,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }

  Widget _buildDetailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 100,
            child: Text(
              '$label:',
              style: TextStyle(fontSize: 13, color: Colors.grey[600]),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAllocationRow(String feeHeadName, double amount) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Text(
              feeHeadName,
              style: const TextStyle(fontSize: 13),
              overflow: TextOverflow.ellipsis,
            ),
          ),
          Text(
            '₹${amount.toStringAsFixed(2)}',
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
          ),
        ],
      ),
    );
  }

  String _getFeeHeadName(String feeHeadId) {
    try {
      print('🔍 [History] Looking up fee head name for ID: $feeHeadId');

      // Get fee heads from app state
      final appState = Provider.of<AppState>(context, listen: false);
      final feeHeads = appState.feeHeads;

      print('🔍 [History] Available fee heads: ${feeHeads.length}');
      for (final fee in feeHeads) {
        print('🔍 [History] Fee head: ${fee.id} -> ${fee.name}');
      }

      // Find the fee head with matching ID
      final feeHead = feeHeads.firstWhere(
        (fee) => fee.id == feeHeadId,
        orElse: () => throw Exception('Fee head not found'),
      );

      print('✅ [History] Found fee head: ${feeHead.name}');
      return feeHead.name;
    } catch (e) {
      print('⚠️ [History] Fee head lookup failed: $e');
      // Fallback: try to create a readable name from the ID or return a generic name
      return _createReadableFeeNameFromId(feeHeadId);
    }
  }

  String _createReadableFeeNameFromId(String feeHeadId) {
    // If we can't find the fee head, try to create a readable name
    // This is a fallback for cases where fee heads aren't loaded yet

    print('🔍 [History] Creating readable name for fee ID: $feeHeadId');

    // Check for common fee head patterns (case insensitive)
    final lowerFeeId = feeHeadId.toLowerCase();

    // Comprehensive fee name mapping for Indian colleges
    final feeNameMap = {
      'hostel': 'Hostel Fee',
      'tuition': 'Tuition Fee',
      'academic': 'Academic Fee',
      'library': 'Library Fee',
      'lab': 'Laboratory Fee',
      'laboratory': 'Laboratory Fee',
      'exam': 'Examination Fee',
      'examination': 'Examination Fee',
      'sports': 'Sports Fee',
      'medical': 'Medical Fee',
      'university': 'University Fee',
      'bus': 'Bus Fee',
      'transport': 'Transportation Fee',
      'mess': 'Mess Fee',
      'canteen': 'Canteen Fee',
      'development': 'Development Fee',
      'caution': 'Caution Deposit',
      'security': 'Security Deposit',
      'admission': 'Admission Fee',
      'registration': 'Registration Fee',
      'activity': 'Activity Fee',
      'cultural': 'Cultural Fee',
      'technical': 'Technical Fee',
      'placement': 'Placement Fee',
      'alumni': 'Alumni Fee',
      'magazine': 'Magazine Fee',
      'identity': 'Identity Card Fee',
      'id': 'Identity Card Fee',
      'convocation': 'Convocation Fee',
      'graduation': 'Graduation Fee',
      'internet': 'Internet Fee',
      'wifi': 'WiFi Fee',
      'computer': 'Computer Fee',
      'maintenance': 'Maintenance Fee',
      'infrastructure': 'Infrastructure Fee',
      'electricity': 'Electricity Fee',
      'water': 'Water Fee',
      'laundry': 'Laundry Fee',
      'gym': 'Gymnasium Fee',
      'gymnasium': 'Gymnasium Fee',
      'insurance': 'Insurance Fee',
      'welfare': 'Student Welfare Fee',
      'union': 'Student Union Fee',
      'council': 'Student Council Fee',
    };

    // Check for exact matches first
    for (final entry in feeNameMap.entries) {
      if (lowerFeeId.contains(entry.key)) {
        print('✅ [History] Matched pattern "${entry.key}" -> ${entry.value}');
        return entry.value;
      }
    }

    // If no pattern matches, try to make a readable name from the ID itself
    String readableName = feeHeadId;

    // Handle common ID formats
    if (RegExp(r'^[a-zA-Z0-9]{20,}$').hasMatch(feeHeadId)) {
      // If it's a long random ID, just call it College Fee
      readableName = 'College Fee';
    } else {
      // Try to clean up the ID to make it readable
      readableName = feeHeadId
          .replaceAll('_', ' ')
          .replaceAll('-', ' ')
          .replaceAll(RegExp(r'[0-9]+'), '') // Remove numbers
          .split(' ')
          .where((word) => word.isNotEmpty)
          .map(
            (word) => word[0].toUpperCase() + word.substring(1).toLowerCase(),
          )
          .join(' ');

      if (readableName.trim().isEmpty || readableName.length < 3) {
        readableName = 'College Fee';
      } else {
        readableName += ' Fee'; // Add "Fee" suffix if not present
      }
    }

    print('🔍 [History] Generated readable name: $readableName');
    return readableName;
  }
}
