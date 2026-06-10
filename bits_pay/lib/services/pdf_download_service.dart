import 'dart:io';
import 'package:dio/dio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:open_file/open_file.dart';
import 'api_service.dart';

class PdfDownloadService {
  static final Dio _dio = Dio();

  /// Download PDF receipt with authentication
  static Future<bool> downloadReceipt(String paymentId) async {
    try {
      print('📄 Starting PDF download for payment: $paymentId');

      // Get auth token
      final apiService = ApiService();
      final authToken = await apiService.getAuthToken();
      
      if (authToken == null) {
        print('❌ No auth token found');
        return false;
      }

      // Request storage permission
      if (Platform.isAndroid) {
        final permission = await Permission.storage.request();
        if (!permission.isGranted) {
          print('❌ Storage permission denied');
          return false;
        }
      }

      // Get download directory
      Directory? downloadDir;
      if (Platform.isAndroid) {
        downloadDir = Directory('/storage/emulated/0/Download');
        if (!await downloadDir.exists()) {
          downloadDir = await getExternalStorageDirectory();
        }
      } else {
        downloadDir = await getApplicationDocumentsDirectory();
      }

      if (downloadDir == null) {
        print('❌ Could not access download directory');
        return false;
      }

      // Create filename
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      final filename = 'BITS-PAY-Receipt-$paymentId-$timestamp.pdf';
      final filePath = '${downloadDir.path}/$filename';

      print('📁 Download path: $filePath');

      // Prepare download URL
      final downloadUrl = '${ApiService.baseUrl}/payments/receipt-pdf/$paymentId';
      print('🔗 Download URL: $downloadUrl');

      // Configure Dio with auth headers
      _dio.options.headers = {
        'Authorization': 'Bearer $authToken',
        'Content-Type': 'application/json',
      };

      // Download the file
      print('⬇️ Starting download...');
      final response = await _dio.download(
        downloadUrl,
        filePath,
        options: Options(
          responseType: ResponseType.bytes,
          followRedirects: false,
          validateStatus: (status) {
            return status! < 500;
          },
        ),
        onReceiveProgress: (received, total) {
          if (total != -1) {
            final progress = (received / total * 100).toStringAsFixed(0);
            print('📊 Download progress: $progress%');
          }
        },
      );

      if (response.statusCode == 200) {
        print('✅ PDF downloaded successfully: $filePath');
        
        // Try to open the file
        try {
          await OpenFile.open(filePath);
          print('📱 PDF opened successfully');
        } catch (e) {
          print('⚠️ Could not open PDF automatically: $e');
        }
        
        return true;
      } else {
        print('❌ Download failed with status: ${response.statusCode}');
        print('📄 Response: ${response.data}');
        return false;
      }

    } catch (e) {
      print('❌ PDF download error: $e');
      return false;
    }
  }

  /// Get PDF URL for external browser opening (with auth token)
  static Future<String?> getPdfUrlWithAuth(String paymentId) async {
    try {
      final apiService = ApiService();
      final authToken = await apiService.getAuthToken();
      
      if (authToken == null) {
        return null;
      }

      // For browser opening, we need to include the token in the URL
      // Note: This is less secure but necessary for browser downloads
      final baseUrl = ApiService.baseUrl;
      return '$baseUrl/payments/receipt-pdf/$paymentId?token=$authToken';
      
    } catch (e) {
      print('❌ Error getting PDF URL: $e');
      return null;
    }
  }
}