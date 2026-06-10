# BITS PAY — Source Code Documentation
**Flutter | Node.js | Firebase | Razorpay**

---

## PAGE 1 — Login Screen: State & Login Logic
**File:** `bits_pay/lib/screens/login_screen.dart`

```dart
class _LoginScreenState extends State<LoginScreen>
    with TickerProviderStateMixin {

  final _formKey              = GlobalKey<FormState>();
  final _hallTicketController = TextEditingController();
  final _passwordController   = TextEditingController();
  bool _isLoading = false;
  String? _errorMessage;
  late AnimationController _shakeController;
  late AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _shakeController = AnimationController(
      duration: const Duration(milliseconds: 500), vsync: this,
    );
    _pulseController = AnimationController(
      duration: const Duration(milliseconds: 1500), vsync: this,
    )..repeat(reverse: true);
    ApiService.backgroundDiscoverServer(); // Pre-discover server
  }

  Future<void> _handleLogin() async {
    if (!_formKey.currentState!.validate()) {
      _shakeController.forward().then((_) => _shakeController.reverse());
      return;
    }
    setState(() { _isLoading = true; _errorMessage = null; });
    try {
      final response = await ApiService().login(
        hallTicket: _hallTicketController.text.trim(),
        password:   _passwordController.text,
      );
      if (response['success'] && mounted) {
        await context.read<AppState>().loginWithApiData(
          response['user'], response['studentProfile'],
        );
        Navigator.of(context).pushReplacementNamed('/main');
      } else {
        setState(() {
          _isLoading    = false;
          _errorMessage = response['message'] ?? 'Login failed';
        });
      }
    } catch (e) {
      setState(() {
        _isLoading    = false;
        _errorMessage = e.toString().replaceFirst('ApiException: ', '');
      });
    }
  }
}
```

---

## PAGE 2 — Login Screen: UI with Gradient & Animated Form
**File:** `bits_pay/lib/screens/login_screen.dart`

```dart
@override
Widget build(BuildContext context) {
  return Scaffold(
    body: Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF0A2647), Color(0xFF144272), Color(0xFF2C74B3)],
          begin: Alignment.topLeft, end: Alignment.bottomRight,
        ),
      ),
      child: SafeArea(
        child: Column(children: [
          // Animated pulsing logo
          ScaleTransition(
            scale: _pulseAnimation,
            child: Hero(
              tag: 'app_logo',
              child: CircleAvatar(radius: 60,
                child: Image.asset('assets/images/logo.png')),
            ),
          ),
          // White card panel
          Expanded(child: Container(
            decoration: const BoxDecoration(color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(45))),
            padding: const EdgeInsets.all(30),
            child: Form(key: _formKey, child: Column(children: [
              // Hall Ticket field
              TextFormField(
                controller: _hallTicketController,
                decoration: const InputDecoration(
                  labelText: 'Hall Ticket Number',
                  prefixIcon: Icon(Icons.badge_rounded)),
                validator: (v) => v!.isEmpty ? 'Required' : null,
              ),
              const SizedBox(height: 16),
              // Password field with show/hide toggle
              TextFormField(
                controller: _passwordController,
                obscureText: !_isPasswordVisible,
                decoration: InputDecoration(
                  labelText: 'Password',
                  prefixIcon: const Icon(Icons.lock_rounded),
                  suffixIcon: IconButton(
                    icon: Icon(_isPasswordVisible
                        ? Icons.visibility_rounded
                        : Icons.visibility_off_rounded),
                    onPressed: () => setState(() =>
                        _isPasswordVisible = !_isPasswordVisible),
                  )),
                validator: (v) => v!.length < 6 ? 'Min 6 chars' : null,
              ),
              const SizedBox(height: 24),
              // Login button
              SizedBox(width: double.infinity, height: 56,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _handleLogin,
                  child: _isLoading
                    ? const CircularProgressIndicator(color: Colors.white)
                    : const Text('Login',
                        style: TextStyle(fontSize: 18,
                            fontWeight: FontWeight.w800)),
                )),
            ])),
          )),
        ]),
      ),
    ),
  );
}
```

---

## PAGE 3 — API Service: HTTP Client with JWT Authentication
**File:** `bits_pay/lib/services/api_service.dart`

```dart
class ApiService {
  // Singleton pattern
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal();
  static bool _networkDiscovered = false;

  // Discover server before first request
  static Future<void> _ensureNetworkDiscovered() async {
    if (_networkDiscovered) return;
    try {
      final url = await NetworkConfig.discoverServerBulletproof()
          .timeout(const Duration(milliseconds: 3000));
      _networkDiscovered = true;
    } catch (_) {
      NetworkConfig.useInstantConnection();
      _networkDiscovered = true;
    }
  }

  // Core HTTP request (GET / POST)
  Future<Map<String, dynamic>> _makeRequest(String method,
      String endpoint, {Map<String, dynamic>? body,
      bool requiresAuth = true}) async {
    await _ensureNetworkDiscovered();
    final url     = Uri.parse('${NetworkConfig.baseUrl}$endpoint');
    final headers = {'Content-Type': 'application/json'};
    if (requiresAuth) {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('auth_token');
      if (token != null) headers['Authorization'] = 'Bearer $token';
    }
    final response = method == 'POST'
        ? await http.post(url, headers: headers,
              body: body != null ? json.encode(body) : null)
        : await http.get(url, headers: headers);
    final data = json.decode(response.body);
    if (response.statusCode >= 200 && response.statusCode < 300) return data;
    throw ApiException(message: data['message'] ?? 'Failed',
        statusCode: response.statusCode);
  }

  // Login API
  Future<Map<String, dynamic>> login({
    required String hallTicket, required String password}) async {
    final res = await _makeRequest('POST', '/auth/login',
        body: {'hallTicket': hallTicket, 'password': password},
        requiresAuth: false);
    if (res['success'] && res['token'] != null) {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('auth_token', res['token']);
    }
    return res;
  }

  // Create Razorpay payment order
  Future<Map<String, dynamic>> createPaymentOrder({
    required String hallTicket,
    required List<Map<String, dynamic>> feeAllocations,
    required double totalAmount}) async =>
      _makeRequest('POST', '/payments/create-order', body: {
        'hallTicket': hallTicket, 'feeAllocations': feeAllocations,
        'totalAmount': totalAmount});

  // Verify Razorpay payment signature
  Future<Map<String, dynamic>> verifyPayment({
    required String razorpayOrderId, required String razorpayPaymentId,
    required String razorpaySignature, required String hallTicket}) async =>
      _makeRequest('POST', '/payments/verify', body: {
        'razorpay_order_id': razorpayOrderId,
        'razorpay_payment_id': razorpayPaymentId,
        'razorpay_signature': razorpaySignature,
        'hallTicket': hallTicket});
}
```

---

## PAGE 4 — Razorpay Service: Payment Gateway Integration
**File:** `bits_pay/lib/services/razorpay_service.dart`

```dart
class RazorpayService {
  static final Razorpay _razorpay = Razorpay();

  // Register Razorpay event listeners
  static void initialize({
    Function(PaymentSuccessResponse)? onPaymentSuccess,
    Function(PaymentFailureResponse)? onPaymentError,
  }) {
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS,
        (r) => onPaymentSuccess?.call(r));
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR,
        (r) => onPaymentError?.call(r));
  }

  // Step 1: Create order on backend
  static Future<Map<String, dynamic>?> createOrder({
    required String hallTicket,
    required List<Map<String, dynamic>> feeAllocations,
    required double totalAmount,
  }) async {
    try {
      return await ApiService().createPaymentOrder(
          hallTicket: hallTicket, feeAllocations: feeAllocations,
          totalAmount: totalAmount);
    } catch (e) { return null; }
  }

  // Step 2: Open Razorpay checkout UI
  static void openPayment({
    required String orderId, required String keyId,
    required int amountPaise, required String studentEmail,
  }) {
    _razorpay.open({
      'key': keyId, 'order_id': orderId, 'amount': amountPaise,
      'currency': 'INR', 'name': 'BITS PAY',
      'description': 'College Fee Payment',
      'method': {'upi': true, 'card': true, 'netbanking': true},
      'prefill': {'email': studentEmail},
      'theme': {'color': '#0A2647'},
    });
  }

  // Step 3: Verify HMAC signature via backend
  static Future<bool> verifyPayment({
    required String razorpayOrderId, required String razorpayPaymentId,
    required String razorpaySignature, required String hallTicket,
  }) async {
    try {
      final res = await ApiService().verifyPayment(
        razorpayOrderId: razorpayOrderId,
        razorpayPaymentId: razorpayPaymentId,
        razorpaySignature: razorpaySignature,
        hallTicket: hallTicket,
      );
      return res['success'] == true;
    } catch (_) { return false; }
  }

  static void dispose() => _razorpay.clear();
}
```

---

## PAGE 5 — App State: Provider (State Management)
**File:** `bits_pay/lib/providers/app_state.dart`

```dart
class AppState extends ChangeNotifier {
  Map<String, dynamic>? _user;
  Map<String, dynamic>? _studentProfile;
  bool _isLoading = false;
  bool _isLoggedIn = false;

  Map<String, dynamic>? get user           => _user;
  Map<String, dynamic>? get studentProfile => _studentProfile;
  bool get isLoading  => _isLoading;
  bool get isLoggedIn => _isLoggedIn;

  // Called after successful login
  Future<void> loginWithApiData(Map<String, dynamic> userData,
      Map<String, dynamic>? studentData) async {
    _user = userData; _studentProfile = studentData; _isLoggedIn = true;
    notifyListeners();
  }

  // Logout: clear state and JWT token
  Future<void> logout() async {
    _user = null; _studentProfile = null; _isLoggedIn = false;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
    notifyListeners();
  }

  // Refresh fee data from backend
  Future<void> refreshStudentProfile() async {
    if (_user == null) return;
    _isLoading = true; notifyListeners();
    try {
      final res = await ApiService().getStudentProfile(_user!['hallTicket']);
      if (res['success']) _studentProfile = res['student'];
    } finally {
      _isLoading = false; notifyListeners();
    }
  }

  // Calculate total outstanding fees from feeHeads list
  double get totalOutstanding {
    final fees = (_studentProfile?['feeHeads'] as List?) ?? [];
    return fees.fold(0.0, (sum, fee) =>
        sum + ((fee['due'] ?? fee['dueAmount'] ?? 0) as num).toDouble());
  }
}
```

---

# BACKEND CODE (Node.js / Express)

---

## PAGE 6 — Auth Routes: OTP Registration (Phase 1 & 2)
**File:** `bits_pay_backend/routes/auth.js`

```javascript
const express  = require("express");
const bcrypt   = require("bcryptjs");
const jwt      = require("jsonwebtoken");
const { v4: uuidv4 }  = require("uuid");
const FirebaseService  = require("../services/firebaseService");
const NodemailerService = require("../services/nodemailerService");

const router = express.Router();
const JWT_SECRET  = process.env.JWT_SECRET || "bits_pay_secret";
const otpStorage  = new Map(); // requestId → { otpHash, expiresAt, ... }

// PHASE 1: Send OTP to student email
router.post("/register/send-otp", async (req, res) => {
  const { fullName, hallTicket, email } = req.body;
  if (!fullName || !hallTicket || !email)
    return res.status(400).json({ success: false, message: "All fields required" });

  // Check if hall ticket is in college DB
  const student = await FirebaseService.getStudentByHallTicket(hallTicket);
  if (!student)
    return res.status(404).json({ success: false,
        message: "Hall ticket not found in college records" });

  // Block duplicate registration
  if (await FirebaseService.getUserByHallTicket(hallTicket))
    return res.status(409).json({ success: false,
        message: "Account exists — go to Login" });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const requestId = uuidv4();
  otpStorage.set(requestId, {
    hallTicket: hallTicket.toUpperCase(), email,
    otpHash:   bcrypt.hashSync(otp, 10),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 min
    attempts: 0, verified: false,
  });
  await NodemailerService.sendOTPEmail(email, otp, fullName, hallTicket);
  res.json({ success: true, requestId, resendAfterSeconds: 60 });
});

// PHASE 2: Verify OTP
router.post("/register/verify-otp", async (req, res) => {
  const { otp, requestId } = req.body;
  const store = otpStorage.get(requestId);
  if (!store)           return res.status(404).json({ success: false, message: "Invalid request" });
  if (new Date() > store.expiresAt) {
    otpStorage.delete(requestId);
    return res.status(400).json({ success: false, message: "OTP expired" });
  }
  if (store.attempts >= 5) {
    otpStorage.delete(requestId);
    return res.status(400).json({ success: false, message: "Too many attempts" });
  }
  if (!bcrypt.compareSync(otp, store.otpHash)) {
    store.attempts++;
    return res.status(400).json({ success: false,
        message: `Wrong OTP. ${5 - store.attempts} attempts left.` });
  }
  store.verified = true;
  res.json({ success: true, message: "OTP verified" });
});
```

---

## PAGE 7 — Auth Routes: Registration Completion & Login
**File:** `bits_pay_backend/routes/auth.js`

```javascript
// PHASE 3: Complete registration — save user + generate JWT
router.post("/register/complete", async (req, res) => {
  const { fullName, hallTicket, email, password, requestId } = req.body;
  const store = otpStorage.get(requestId);
  if (!store || !store.verified)
    return res.status(400).json({ success: false, message: "OTP not verified" });

  const userId = await FirebaseService.addUser({
    hallTicket: hallTicket.toUpperCase(), email,
    password:   bcrypt.hashSync(password, 10), // hash password
    fullName, emailVerified: true,
  });

  otpStorage.delete(requestId); // Clean up OTP
  await NodemailerService.sendWelcomeEmail(email, fullName, hallTicket);

  const token = jwt.sign(
    { userId, hallTicket: hallTicket.toUpperCase(), email },
    JWT_SECRET, { expiresIn: "24h" }           // auto-login token
  );

  res.json({ success: true, token,
    user: { id: userId, hallTicket, email, fullName },
    studentProfile: await FirebaseService.getStudentByHallTicket(hallTicket) });
});

// Login — verify credentials + return JWT
router.post("/login", async (req, res) => {
  const { hallTicket, password } = req.body;
  if (!hallTicket || !password)
    return res.status(400).json({ success: false, message: "All fields required" });

  const user = await FirebaseService.getUserByHallTicket(hallTicket);
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ success: false, message: "Invalid credentials" });

  const token = jwt.sign(
    { userId: user.id, hallTicket: user.hallTicket, email: user.email },
    JWT_SECRET, { expiresIn: "24h" }
  );
  const student = await FirebaseService.getStudentByHallTicket(user.hallTicket);
  res.json({ success: true, token,
    user: { id: user.id, hallTicket: user.hallTicket,
            email: user.email, fullName: user.fullName },
    studentProfile: student });
});

// JWT middleware — used on all protected routes
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({
      success: false, message: "Access token required" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
};
module.exports = { router, verifyToken };
```

---

## PAGE 8 — Payment Routes: Validation & Create Order
**File:** `bits_pay_backend/routes/payments.js`

```javascript
const { razorpay } = require("../config/razorpay");
const FirebaseService = require("../services/firebaseService");

// Server-side payment validation against Firebase
const validatePaymentOrder = async ({ hallTicket, feeAllocations, totalAmount }) => {
  const errors      = [];
  const studentFees = await FirebaseService.getStudentFees(hallTicket) || [];
  const validated   = [];
  let   calculated  = 0;

  for (const alloc of feeAllocations) {
    const fee = studentFees.find(f => f.id === alloc.feeHeadId);
    if (!fee)               { errors.push(`Unknown fee: ${alloc.feeHeadId}`); continue; }
    if (alloc.amount <= 0)  { errors.push(`Invalid amount: ${fee.name}`);     continue; }
    if (alloc.amount > fee.due) { errors.push(`Exceeds due: ${fee.name}`);    continue; }
    validated.push({ feeHeadId: alloc.feeHeadId,
                     feeHeadName: fee.name, amount: alloc.amount });
    calculated += alloc.amount;
  }
  if (Math.abs(calculated - totalAmount) > 0.01)
    errors.push("Total amount mismatch");

  return { isValid: errors.length === 0, errors, validated };
};

// POST /payments/create-order
router.post("/create-order", verifyToken, async (req, res) => {
  const { hallTicket, feeAllocations, totalAmount } = req.body;
  const { isValid, errors, validated } =
      await validatePaymentOrder({ hallTicket, feeAllocations, totalAmount });

  if (!isValid)
    return res.status(400).json({ success: false, errors });

  const amountPaise = Math.round(totalAmount * 100);
  const paymentId   = uuidv4();

  // Create order on Razorpay
  const order = await razorpay.orders.create({
    amount: amountPaise, currency: "INR",
    receipt: `BITS_${Date.now()}`,
    notes: {
      hallTicket: hallTicket.toUpperCase(), paymentId,
      feeAllocations: JSON.stringify(validated),
    },
  });

  // Cache pending order
  global.pendingOrders = global.pendingOrders || new Map();
  global.pendingOrders.set(order.id, {
    orderId: order.id, paymentId,
    hallTicket: hallTicket.toUpperCase(),
    feeAllocations: validated, totalAmount,
    status: "created", createdAt: new Date(),
  });

  res.json({ success: true, orderId: order.id,
    keyId: process.env.RAZORPAY_KEY_ID,
    amount: amountPaise, paymentId });
});
```

---

## PAGE 9 — Payment Routes: HMAC Verification & History
**File:** `bits_pay_backend/routes/payments.js`

```javascript
const crypto = require("crypto");

// POST /payments/verify — HMAC Signature Verification
router.post("/verify", verifyToken, async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id,
          razorpay_signature, hallTicket, paymentId } = req.body;

  // Independently recompute Razorpay's HMAC signature
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expected !== razorpay_signature)
    return res.status(400).json({ success: false,
        message: "Signature mismatch — payment rejected" });

  // Signature valid — get pending order data
  const order = global.pendingOrders?.get(razorpay_order_id);
  if (!order) return res.status(404).json({
      success: false, message: "Order not found" });

  // Update each fee due in Firebase
  for (const alloc of order.feeAllocations)
    await FirebaseService.updateFeePayment(
        hallTicket.toUpperCase(), alloc.feeHeadId, alloc.amount);

  // Save the payment record
  const firebaseId = await FirebaseService.saveTransaction({
    paymentId, razorpayPaymentId: razorpay_payment_id,
    razorpayOrderId: razorpay_order_id,
    hallTicket: hallTicket.toUpperCase(),
    amount: order.totalAmount, allocations: order.feeAllocations,
    status: "success", createdAt: new Date(),
  });

  global.pendingOrders.delete(razorpay_order_id); // cleanup
  res.json({ success: true, message: "Payment verified",
    paymentId, firebaseId, amount: order.totalAmount });
});

// GET /payments/history — Fetch student transaction history
router.get("/history", verifyToken, async (req, res) => {
  const { hallTicket } = req.user;
  const { page = 1, limit = 10, status = "all" } = req.query;
  const transactions = await FirebaseService.getTransactionsByHallTicket(
      hallTicket, { page: +page, limit: +limit, status });
  res.json({ success: true, transactions,
    pagination: { page: +page, limit: +limit } });
});
```

---

## PAGE 10 — Firebase Service & Server Entry Point
**File:** `bits_pay_backend/services/firebaseService.js` | `server.js`

```javascript
// ─── firebaseService.js ───────────────────────────────────
const db = require("firebase-admin").firestore();

class FirebaseService {
  static async getStudentByHallTicket(ht) {
    const s = await db.collection("students")
        .where("hallTicket", "==", ht.toUpperCase()).limit(1).get();
    return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() };
  }

  static async getUserByHallTicket(ht) {
    const s = await db.collection("users")
        .where("hallTicket", "==", ht.toUpperCase()).limit(1).get();
    return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() };
  }

  static async addUser(data) {
    const ref = await db.collection("users").add(data);
    return ref.id;
  }

  static async updateFeePayment(hallTicket, feeHeadId, amount) {
    const s = await db.collection("students")
        .where("hallTicket", "==", hallTicket).limit(1).get();
    if (s.empty) return false;
    const doc      = s.docs[0];
    const feeHeads = doc.data().feeHeads || [];
    const i        = feeHeads.findIndex(f => f.id === feeHeadId);
    if (i === -1) return false;
    feeHeads[i].paidAmount += amount;
    feeHeads[i].due        -= amount;
    await doc.ref.update({ feeHeads });
    return true;
  }

  static async saveTransaction(data) {
    const ref = await db.collection("transactions").add(data);
    return ref.id;
  }
  static async getStudentFees(hallTicket) {
    const s = await this.getStudentByHallTicket(hallTicket);
    return s?.feeHeads || [];
  }
}
module.exports = FirebaseService;
```

```javascript
// ─── server.js ────────────────────────────────────────────
const express = require("express");
const cors    = require("cors");
const helmet  = require("helmet");
require("dotenv").config();

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(helmet()); app.use(cors()); app.use(express.json());

app.use("/api/auth",     require("./routes/auth").router);
app.use("/api/payments", require("./routes/payments"));
app.use("/api/firebase", require("./routes/firebase"));
app.use("/api/admin",    require("./routes/admin"));

app.get("/health", (_, res) =>
    res.json({ status: "OK", timestamp: new Date() }));

app.listen(PORT, "0.0.0.0", () =>
    console.log(`BITS PAY API running on port ${PORT}`));
```
