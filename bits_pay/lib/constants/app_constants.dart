
class AppConstants {

  // App configuration
  static const String appName = 'BITS Pay';
  static const String collegeName = 'Balaji Institute of Technology & Science';
  static const String collegeLogo = 'assets/images/college_logo.png';
  
  // Queue configuration
  static const int queueProcessingRate = 15; // jobs per minute
  static const int minQueuePosition = 80;
  static const int maxQueuePosition = 200;
  
  // Payment configuration
  static const double minPaymentAmount = 100.0;
  static const String currency = 'INR';
  
}
