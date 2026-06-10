import 'dart:convert';
import 'package:flutter/foundation.dart';

class AppLogger {
  static const String _tag = 'BITS_PAY';

  // Log levels
  static const int _DEBUG = 0;
  static const int _INFO = 1;
  static const int _WARNING = 2;
  static const int _ERROR = 3;

  static final int _currentLogLevel = kDebugMode ? _DEBUG : _WARNING;

  static void debug(String message, [Map<String, dynamic>? data]) {
    _log(_DEBUG, '🔍 [DEBUG]', message, data);
  }

  static void info(String message, [Map<String, dynamic>? data]) {
    _log(_INFO, 'ℹ️ [INFO]', message, data);
  }

  static void warning(String message, [Map<String, dynamic>? data]) {
    _log(_WARNING, '⚠️ [WARNING]', message, data);
  }

  static void error(
    String message, [
    dynamic error,
    Map<String, dynamic>? data,
  ]) {
    final errorData = <String, dynamic>{};
    if (data != null) errorData.addAll(data);
    if (error != null) errorData['error'] = error.toString();

    _log(_ERROR, '❌ [ERROR]', message, errorData);

    // In production, send to crash reporting service
    if (!kDebugMode) {
      _sendToCrashReporting(message, error, errorData);
    }
  }

  static void _log(
    int level,
    String prefix,
    String message,
    Map<String, dynamic>? data,
  ) {
    if (level < _currentLogLevel) return;

    final timestamp = DateTime.now().toIso8601String();
    final dataString = data != null ? ' ${jsonEncode(data)}' : '';

    if (kDebugMode) {
      print('$prefix [$_tag] [$timestamp] $message$dataString');
    }
  }

  static void _sendToCrashReporting(
    String message,
    dynamic error,
    Map<String, dynamic> data,
  ) {
    // TODO: Implement crash reporting service integration
    // Examples: Firebase Crashlytics, Sentry, etc.
  }

  // Network request logging
  static void logApiRequest(
    String method,
    String url, [
    Map<String, dynamic>? body,
  ]) {
    info('API Request: $method $url', {'body': body});
  }

  static void logApiResponse(
    String url,
    int statusCode, [
    Map<String, dynamic>? response,
  ]) {
    if (statusCode >= 200 && statusCode < 300) {
      info('API Success: $url', {
        'statusCode': statusCode,
        'response': response,
      });
    } else {
      error('API Error: $url', null, {
        'statusCode': statusCode,
        'response': response,
      });
    }
  }

  // Payment specific logging
  static void logPaymentEvent(String event, Map<String, dynamic> data) {
    info('Payment Event: $event', data);
  }

  static void logPaymentError(
    String event,
    dynamic error, [
    Map<String, dynamic>? data,
  ]) {
    final errorData = <String, dynamic>{'event': event};
    if (data != null) errorData.addAll(data);

    AppLogger.error('Payment Error: $event', error, errorData);
  }
}
