import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'dart:async';
import 'providers/app_state.dart';
import 'screens/splash_screen.dart';
import 'screens/login_screen.dart';
import 'screens/register_screen.dart';
import 'screens/main_screen.dart';
import 'screens/pay_now_screen.dart';
import 'screens/forgot_password_screen.dart';
import 'screens/payment_success_screen.dart';
import 'screens/payment_failure_screen.dart';
import 'utils/deep_link_handler.dart';

void main() {
  print('🚀 [Flutter] Starting BITS PAY app...');
  runApp(const BitsPayApp());
}

class BitsPayApp extends StatefulWidget {
  const BitsPayApp({super.key});

  @override
  State<BitsPayApp> createState() => _BitsPayAppState();
}

class _BitsPayAppState extends State<BitsPayApp> {
  final GlobalKey<NavigatorState> _navigatorKey = GlobalKey<NavigatorState>();
  StreamSubscription<Uri>? _linkSubscription;

  @override
  void initState() {
    super.initState();
    _initializeDeepLinks();
  }

  void _initializeDeepLinks() {
    // Initialize deep link handler
    DeepLinkHandler.initialize();
    
    // Listen for incoming deep links
    _linkSubscription = DeepLinkHandler.linkStream?.listen((Uri uri) {
      print('🔗 Deep link received: $uri');
      _handleDeepLink(uri);
    });
  }

  void _handleDeepLink(Uri uri) {
    final callbackData = DeepLinkHandler.parsePaymentCallback(uri);
    if (callbackData != null) {
      print('💳 Payment callback received: $callbackData');
      
      // Use navigator key to handle navigation
      final context = _navigatorKey.currentContext;
      if (context != null) {
        DeepLinkHandler.handlePaymentCallback(context, callbackData);
      }
    }
  }

  @override
  void dispose() {
    _linkSubscription?.cancel();
    DeepLinkHandler.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (context) => AppState(),
      child: MaterialApp(
        navigatorKey: _navigatorKey,
        title: 'BITS Pay',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(
            seedColor: const Color(0xFF1976D2), // Blue theme
            brightness: Brightness.light,
          ),
          useMaterial3: true,
          appBarTheme: const AppBarTheme(
            centerTitle: true,
            elevation: 0,
          ),
          cardTheme: CardThemeData(
            elevation: 2,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
          elevatedButtonTheme: ElevatedButtonThemeData(
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(8),
              ),
            ),
          ),
        ),
        home: const SplashScreen(),
        routes: {
          '/login': (context) => const LoginScreen(),
          '/register': (context) => const RegisterScreen(),
          '/main': (context) => const MainScreen(),
          '/payment': (context) => const PayNowScreen(),
          '/forgot-password': (context) => const ForgotPasswordScreen(),
          '/payment-success': (context) => const PaymentSuccessScreen(),
          '/payment-failure': (context) => const PaymentFailureScreen(),
        },
      ),
    );
  }
}

class AppNavigator extends StatelessWidget {
  const AppNavigator({super.key});

  @override
  Widget build(BuildContext context) {
    return Consumer<AppState>(
      builder: (context, appState, child) {
        // Show main app if logged in
        if (appState.isLoggedIn) {
          return const MainScreen();
        }
        
        // Show login screen if not logged ininstantly 
        return const LoginScreen();
      },
    );
  }
}