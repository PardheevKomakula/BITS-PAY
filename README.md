# 💳 BITS Pay - Online Fee Management System

![Status](https://img.shields.io/badge/status-active-success.svg)
![Flutter](https://img.shields.io/badge/Flutter-3.32.7-blue.svg)
![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS%20%7C%20Web-lightgrey.svg)

> **Empowering You To Succeed, Affordably!**

A modern, professional mobile application for college fee management designed for **Balaji Institute of Technology (BITS), Narasampet**. Built with Flutter, featuring secure payment processing, queue management, and a stunning user interface.

---

## ✨ Features

### 🎨 **Professional UI/UX**
- **Deep Navy Blue Gradient** theme matching college branding
- **Smooth Animations** with fade-in, scale, and slide effects
- **Modern Material Design 3** components
- **Glassmorphism** effects and elevated cards
- **Responsive** design for all screen sizes

### 🔐 **Authentication & Registration**
- **Multi-step Registration** with OTP verification
- **Email Verification** (6-digit OTP, 10-min validity)
- **Hall Ticket Pattern Validation** with live feedback
- **Password Strength Meter** with visual indicators
- **Social Login Options** (Google, Facebook, Apple - Coming Soon)

### 💰 **Fee Management**
- **Real-time Fee Dashboard** with progress bars
- **Multiple Fee Categories**: Tuition, Hostel, Library, Exam, Lab, Sports, Medical
- **Partial Payment Support** with minimum amount rules
- **Payment History** with detailed receipts
- **Overdue Tracking** with color-coded alerts

### 💳 **Payment Processing**
- **Razorpay Integration** (Test Mode ready)
- **UPI, Cards, Net Banking** support
- **Queue Management** for rush hour (200-500 concurrent users)
- **Webhook Verification** for payment security
- **Automated Email Receipts** via Amazon SES

### 📊 **Queue System**
- **Live Position Tracking** with ETA display
- **Fair Processing** (10-20 jobs/minute rate)
- **Real-time Updates** via polling
- **Payment Verification** via webhooks only

---

## 🏗️ Architecture

```
bits_pay/
├── lib/
│   ├── constants/
│   │   └── app_constants.dart       # Mock data & configuration
│   ├── models/
│   │   ├── student.dart            # Student data model
│   │   ├── fee_head.dart           # Fee category model
│   │   ├── payment_transaction.dart # Payment model
│   │   └── queue_ticket.dart       # Queue management model
│   ├── providers/
│   │   └── app_state.dart          # State management (Provider)
│   ├── screens/
│   │   ├── splash_screen.dart      # Animated splash screen
│   │   ├── login_screen_pro.dart   # Professional login
│   │   ├── register_screen_pro.dart # Multi-step registration
│   │   ├── main_screen.dart        # Bottom navigation container
│   │   ├── home_screen.dart        # Dashboard with fee overview
│   │   ├── pay_now_screen.dart     # Payment interface
│   │   └── history_screen.dart     # Payment history
│   ├── services/              # API services (future)
│   ├── widgets/               # Reusable widgets (future)
│   └── main.dart              # App entry point
├── assets/
│   └── images/
│       └── college_logo.png   # College logo (add yours!)
└── pubspec.yaml               # Dependencies
```

---

## 🚀 Getting Started

### Prerequisites
- **Flutter SDK** 3.32.7 or higher
- **Dart** 3.8.1 or higher
- **Android Studio** / **VS Code** with Flutter plugins
- **Chrome** (for web testing)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd bits_pay
   ```

2. **Install dependencies**
   ```bash
   flutter pub get
   ```

3. **Add College Logo** (Optional)
   - Place your logo at: `assets/images/college_logo.png`
   - See `HOW_TO_ADD_LOGO.md` for details

4. **Run the app**
   ```bash
   # For Chrome (Web)
   flutter run -d chrome
   
   # For Android
   flutter run -d android
   
   # For Windows
   flutter run -d windows
   ```

---

## 🎯 Demo Credentials

### For Testing Login:
- **Hall Ticket**: `2024CS001`, `2024EC002`, `2024ME003`
- **Password**: `demo123`

### For Testing Registration:
- **Hall Ticket Pattern**: `^[0-9]{2}[A-Z]{1,2}[0-9A-Z]{7}$`
- **Example**: `24CS0001234`
- **OTP**: Any 6-digit number (demo mode)

---

## 📱 Screens Overview

### 1. **Splash Screen**
- Animated college logo with Hero transition
- Deep blue gradient background
- "BITS Narasampet" branding
- Smooth fade-in animations

### 2. **Login Screen**
- Top section: College logo, name, welcome message
- Bottom section: Login form in elevated card
- Username (Hall Ticket) and Password fields
- Social login buttons (placeholders)
- "Don't have an account? Signup" link

### 3. **Registration Screen** (3 Steps)

#### **Step 1: Personal Details**
- Full Name (3-60 chars, letters/spaces/dots)
- Hall Ticket (live format validation with ✓/✗)
- Email (standard validation)
- "Send OTP" button

#### **Step 2: Email Verification**
- Beautiful 6-digit PIN input boxes
- 60-second countdown timer
- "Resend OTP" button
- "Verify OTP" button

#### **Step 3: Create Password**
- Password input with strength meter
- Real-time strength indicator (Weak/Medium/Strong)
- Confirm password validation
- Terms & Conditions checkbox
- "Create Account" button

### 4. **Home Dashboard**
- Student profile card with avatar
- Fee summary cards (Outstanding/Paid)
- Individual fee cards with:
  - Progress bars
  - Paid/Due amounts
  - Due dates with overdue warnings
- Quick pay action button

### 5. **Pay Now** ✅
- Fee selection with checkboxes
- Partial payment inputs
- Queue position display
- Payment method selection
- Cart summary with total calculation
- Validation and error handling

### 6. **History** (Coming Soon)
- Payment transaction list
- Filters and search
- Receipt downloads
- Per-head allocations

---

## 🛠️ Tech Stack

### **Frontend**
- **Flutter** 3.32.7 - Cross-platform framework
- **Dart** 3.8.1 - Programming language
- **Material Design 3** - UI components

### **State Management**
- **Provider** 6.1.2 - Efficient state management

### **UI Libraries**
- **animate_do** 3.3.4 - Smooth animations
- **pin_code_fields** 8.0.1 - OTP input
- **intl** 0.19.0 - Date/number formatting

### **Payment & Services** (Planned)
- **Razorpay** - Payment gateway (Test Mode)
- **Amazon SES** - Email service
- **HTTP** - API communication

### **Data Storage**
- **Shared Preferences** - Local session storage
- **PostgreSQL** - Backend database (planned)

---

## 🎨 Design System

### **Color Palette**
```dart
Primary Gradient:
  - #1A237E (Deep Indigo)
  - #0D47A1 (Dark Blue)
  - #01579B (Darker Blue)

Success: #4CAF50 (Green)
Error: #F44336 (Red)
Warning: #FF9800 (Orange)
Info: #2196F3 (Blue)
```

### **Typography**
- **Headlines**: Bold, 24-32px
- **Titles**: SemiBold, 18-20px
- **Body**: Regular, 14-16px
- **Captions**: Light, 12-13px

### **Spacing**
- **Grid System**: 8px base
- **Card Padding**: 24px
- **Section Spacing**: 30-40px
- **Border Radius**: 12-16px

---

## 🔒 Security Features

### **Registration**
- ✅ Hall ticket must exist in Student Master
- ✅ Email OTP verification (10-min validity)
- ✅ Rate limiting (3 OTPs per 10 minutes)
- ✅ OTP attempt limiting (max 5 tries)
- ✅ Password strength requirements
- ✅ Server-side OTP hashing

### **Payment**
- ✅ Webhook signature verification (HMAC)
- ✅ Never trust client-side redirects
- ✅ Queue-based fair processing
- ✅ Idempotency keys for duplicate prevention
- ✅ Session management with force-logout

---

## 📊 Next Steps

### **Phase 1: Backend Integration** (Current)
- [ ] Set up Node.js/Express backend
- [ ] Implement PostgreSQL database
- [ ] Create REST APIs for auth and fees
- [ ] Set up Razorpay Test Mode
- [ ] Configure Amazon SES sandbox

### **Phase 2: Core Features**
- [ ] Complete Pay Now screen
- [ ] Implement queue management
- [ ] Add payment integration
- [ ] Build History screen with filters
- [ ] Generate PDF receipts

### **Phase 3: Advanced Features**
- [ ] Forgot Password flow
- [ ] Profile management
- [ ] Receipt email automation
- [ ] Push notifications
- [ ] Dark mode support

### **Phase 4: Production**
- [ ] Switch to Razorpay Live Mode
- [ ] Deploy backend to cloud
- [ ] Production SES configuration
- [ ] App store deployment
- [ ] User onboarding tutorial

---

## 🤝 Contributing

This is a college project for BITS Narasampet. Contributions are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is for educational purposes as part of the BITS Narasampet curriculum.

---

## 👥 Authors

**Student Developer** - BITS Narasampet

---

## 🙏 Acknowledgments

- **BITS Narasampet** - For the opportunity
- **Flutter Team** - Amazing framework
- **Razorpay** - Payment gateway
- **Material Design** - Design system

---

## 📞 Support

For support, email: fees-demo@bitswgl.ac.in

---

**Made with ❤️ for BITS Narasampet**

