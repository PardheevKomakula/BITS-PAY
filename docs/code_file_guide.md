# BITS PAY — Complete Code File Guide
> What every single file does, explained in simple English.

---

## 📁 PROJECT STRUCTURE OVERVIEW

```
BITS_PAY/
├── bits_pay/           → Flutter Mobile App (Student)
├── bits_pay_admin/     → React Web Dashboard (Admin)
├── bits_pay_backend/   → Node.js API Server (Backend)
└── docs/               → Documentation files
```

---

---

# 📱 PART 1: FLUTTER MOBILE APP (Student App)
### Location: `bits_pay/lib/`

---

## 🚀 Entry Point

### `main.dart`
**What it does:**
This is where the entire app starts. When you open the app on your phone, Flutter runs this file first.
It sets up the Provider (state manager), wraps the whole app in security settings, and decides which screen to show first (the splash screen). Think of it as the "main switch" that turns on the entire app.

---

## 📱 SCREENS — These are the actual pages/screens you see in the app
### Location: `lib/screens/`

### `splash_screen.dart`
**What it does:**
The first screen you see when the app opens — it shows the BITS PAY logo and a loading animation for 2-3 seconds. During this time, it quietly checks if you are already logged in (by checking if a saved JWT token exists on your phone). If you are logged in, it takes you directly to the Home screen. If not, it takes you to the Login screen. Think of it as the "loading screen" that also acts as a doorman.

---

### `login_screen.dart`
**What it does:**
This is the Login page. It shows two input fields — Hall Ticket number and Password — and a Login button. When you tap Login, it sends your details to the backend server. If the backend says "correct", it saves your JWT token on the phone and takes you to the Home screen. If wrong, it shows an error message like "Invalid credentials". It also has a Forgot Password link and a Register link.

---

### `register_screen.dart`
**What it does:**
This is the Registration page for new students. It collects your Hall Ticket number, name, and email. It sends these to the backend which checks if your Hall Ticket exists in the college database. If it does, the backend sends an OTP to your email. This screen then shows an OTP input box. After you enter the correct OTP, it asks you to create a password. Once done, your account is created and you are automatically logged in.

---

### `forgot_password_screen.dart`
**What it does:**
This screen handles the "I forgot my password" flow. You enter your Hall Ticket number and email. The backend sends an OTP to your email. After entering the OTP correctly, you get to create a new password. It is a 3-step process shown on one screen that changes step by step.

---

### `main_screen.dart`
**What it does:**
This is the "container" screen that holds the bottom navigation bar. It does not show any content itself — it just manages which tab is currently selected (Home, History, Profile) and swaps the content accordingly. Think of it as the frame that holds all the main screens together.

---

### `home_screen.dart`
**What it does:**
This is the main dashboard screen that students see after logging in. It fetches the student's fee data from the backend and displays each fee category (Tuition, Hostel, Mess, Library, etc.) as a list of cards. Each card shows the fee name, total amount, amount paid, and amount still due. It also shows the total outstanding balance at the top. There is a "Pay Fees" button that takes the student to the payment screen. This is the most important screen in the student app.

---

### `pay_now_screen.dart`
**What it does:**
This is the payment screen — the biggest and most complex screen in the app. It shows all fee heads with outstanding dues and lets the student select which ones to pay. For each selected fee, the student enters the amount they want to pay (partial payment is allowed). It validates that the amount doesn't exceed the due. When the student taps "Pay Now", it calls the backend to create a Razorpay order, opens the Razorpay payment popup (UPI/Card/Netbanking), and after payment is done, sends the payment details to the backend for verification. If payment is verified successfully, it goes to the success screen. If payment fails, it goes to the failure screen.

---

### `payment_success_screen.dart`
**What it does:**
This screen is shown after a payment is successfully completed and verified. It displays a green success animation, the amount paid, which fee heads were paid, the Razorpay transaction ID, and the date and time. It also tells the student that a receipt has been emailed to them. There is a "Download Receipt" button and a "Go Home" button.

---

### `payment_failure_screen.dart`
**What it does:**
This screen is shown when a payment fails or is cancelled by the student. It shows a red failure animation and displays what went wrong (e.g., "Payment cancelled by user" or "Transaction declined"). It has a "Try Again" button that takes the student back to the Pay Now screen with their previous fee selection still intact, so they don't have to re-select everything.

---

### `history_screen.dart`
**What it does:**
This screen shows the student's complete payment history — all past transactions, newest first. Each transaction shows the date, amount, payment method (UPI/Card), status (Success/Failed), and transaction ID. The student can tap on any transaction to expand it and see the exact fee-head breakdown (e.g., ₹20,000 for Tuition, ₹10,000 for Hostel) from that payment.

---

### `network_settings_screen.dart`
**What it does:**
This screen lets the student manually enter the backend server's IP address if automatic detection fails. It also shows the current connection status. Most students will never need this screen — it is mainly for troubleshooting connectivity issues between the app and the backend server.

---

## 🗄️ MODELS — These define the "shape" of data (like blueprints for data objects)
### Location: `lib/models/`

### `student.dart`
**What it does:**
Defines what a Student object looks like in the app — fields like `hallTicket`, `name`, `email`, `branch`, `year`. When the backend sends student data as JSON, this model converts it into a proper Dart object the app can easily use.

---

### `fee_head.dart`
**What it does:**
Defines what a FeeHead object looks like — fields like `feeId`, `feeName`, `totalAmount`, `paidAmount`, `dueAmount`, `dueDate`. Every fee category (Tuition, Hostel, etc.) is represented as a FeeHead object. Also contains helper methods like `calculateDue()` to compute outstanding balance.

---

### `fee_allocation.dart`
**What it does:**
Defines what a FeeAllocation looks like — the breakdown of how a single payment was split across multiple fee heads. For example, if a student paid ₹30,000 — ₹20,000 for Tuition and ₹10,000 for Hostel — that breakdown is stored as FeeAllocation objects.

---

### `payment_transaction.dart`
**What it does:**
Defines the complete structure of a payment transaction — fields like `paymentId`, `orderId`, `amount`, `status`, `timestamp`, `method`, and a list of `feeAllocations`. Used to display payment history on the History screen.

---

### `queue_ticket.dart`
**What it does:**
Defines the structure of a queue ticket object. Contains fields like position in queue and estimated wait time. Used by the queue display feature.

---

## 🔧 SERVICES — These handle communication with the backend server
### Location: `lib/services/`

### `api_service.dart`
**What it does:**
This is the most important service file in the app. It handles ALL HTTP communication between the Flutter app and the Node.js backend. Every time the app needs to talk to the server — login, fetch fees, create payment order, verify payment, get history — it goes through this file. It automatically attaches the JWT token to every request header. If the server returns a 401 (unauthorized), it logs the user out automatically. Think of it as the app's "phone" that calls the backend.

---

### `razorpay_service.dart`
**What it does:**
This file handles everything related to the Razorpay payment gateway on the Flutter side. It initializes the Razorpay plugin, opens the payment UI with the correct order details, and listens for three events: payment success (returns paymentId, orderId, signature), payment failure (returns error), and payment external wallet (rarely used). It passes the result back to the Pay Now screen to handle accordingly.

---

### `pdf_download_service.dart`
**What it does:**
This file handles downloading the PDF receipt to the student's phone. After a successful payment, when the student taps "Download Receipt", this service fetches the PDF from the backend, saves it to the device's Downloads folder, and shows a notification that the file was saved. It uses Flutter's file system and path provider packages.

---

## 📦 PROVIDERS — These manage the app's shared data/state
### Location: `lib/providers/`

### `app_state.dart`
**What it does:**
This is the central state manager for the entire app using the Provider package. It stores data that needs to be shared across multiple screens — like the currently logged-in student's profile, their fee data, and their payment history. When data changes (e.g., after a payment, dues decrease), it notifies all screens that use that data to automatically update/rebuild. Think of it as the app's shared memory.

---

## ⚙️ CONSTANTS — Fixed values used throughout the app
### Location: `lib/constants/`

### `app_constants.dart`
**What it does:**
Stores fixed values that are used repeatedly across the app — like the app name "BITS PAY", minimum payment amount (₹100), JWT token storage key name, etc. Having them in one file means if you need to change any of these values, you only change it in one place.

---

### `network_config.dart`
**What it does:**
This is one of the larger files — it handles the logic for finding and connecting to the backend server. It stores the known server IP address, tests connection, and manages the server discovery process. It also caches the last known working IP so the app doesn't have to search every time.

---

---

# 🖥️ PART 2: REACT ADMIN DASHBOARD
### Location: `bits_pay_admin/admin_dashboard/src/`

---

## 🏠 Root Files

### `index.js`
**What it does:**
The entry point of the React app. This is the first file React runs. It simply mounts the entire React application into the `index.html` page. You will almost never need to edit this file.

---

### `App.js`
**What it does:**
The main routing file of the admin dashboard. It defines all the URL routes — which React component/page should show when the admin navigates to a particular URL (e.g., `/dashboard` shows Overview, `/students` shows Student Management, `/transactions` shows Payments page, etc.). It also checks if the admin is logged in before allowing access to protected routes.

---

### `App.css`
**What it does:**
Global CSS styles that apply across the entire admin dashboard — things like the default font, background color, and basic layout styles that every page inherits.

---

### `index.css`
**What it does:**
Very basic base CSS — resets default browser styles (margins, padding) and sets the base font. This is loaded before App.css.

---

## 📄 PAGES — These are the actual pages/screens of the admin dashboard
### Location: `src/pages/`

### `Auth/Login.js` + `Login.css`
**What it does:**
The admin login page. It shows a username and password form. When submitted, it calls the backend's admin login API. If successful, it receives a JWT token, saves it, and redirects the admin to the dashboard. The CSS file styles this login page with the BITS PAY branding and layout.

---

### `Dashboard/Overview.js` + `Overview.css`
**What it does:**
The main dashboard home page that admins see after logging in. It displays summary cards showing total fees collected, total outstanding dues, today's transactions count, and number of students with pending dues. It also shows charts (bar/line graphs) of payment trends over time. Data is fetched from the backend on page load. The CSS styles the cards and chart layout.

---

### `Students/StudentsDues.js` + `StudentsDues.css`
**What it does:**
The student management page — the most feature-rich page in the admin dashboard. It shows a searchable table of all students. The admin can search by Hall Ticket or name. Clicking a student shows their complete fee breakdown. The admin can edit individual fee amounts, add new fee heads, apply scholarship waivers, and update due dates. All changes are saved to Firebase Firestore via the backend API. The CSS file styles the table and edit forms.

---

### `Transactions/Payments.js` + `Payments.css`
**What it does:**
The transactions monitoring page. Shows a table of ALL payment transactions across all students in real-time. The admin can filter by date range, payment status (Success/Failed), Hall Ticket number, and amount range. Each row shows the student name, amount, payment method, transaction ID, date, and status. Clicking a row shows the fee-allocation breakdown of that payment. The CSS styles the transaction table and filter controls.

---

### `Reports/Reports.js` + `Reports.css`
**What it does:**
The financial reports generation page. The admin selects a date range, report type (Daily/Monthly/Custom), and which fee heads to include. The system then fetches and aggregates payment data from the backend and displays a summary table with total revenue, fee-wise breakdown, and pending dues. The admin can export the report as PDF or Excel. The CSS styles the date pickers, report table, and export buttons. (Note: `Reports_backup.js` and `Reports_broken.js` are old backup versions, not used in production.)

---

### `Notifications/`
**What it does:**
The notifications management page where admins can send fee reminder emails to students who have pending dues. Admin selects a batch or individual student and triggers the reminder email via the backend's email service.

---

### `Settlements/`
**What it does:**
The settlements page where admins can view Razorpay payout/settlement information — the breakdown of how collected online payments are transferred to the institution's bank account.

---

### `Fees/`
**What it does:**
Fee structure management page. Admins can define and manage the institution's fee categories globally — creating fee head names and default amounts that can then be assigned to students.

---

### `Settings/`
**What it does:**
Admin account settings page — change admin password, view account details, and configure system-level settings.

---

## 🧩 COMPONENTS — Reusable UI pieces used across multiple pages
### Location: `src/components/`

### `Layout/AdminLayout.js` + `AdminLayout.css`
**What it does:**
This is the master layout wrapper for the entire admin dashboard. It provides the sidebar navigation menu (Students, Transactions, Reports, etc.), the top header bar with the admin name and logout button, and the main content area where each page renders. Every admin page is wrapped inside this layout. The CSS file controls the sidebar width, colors, menu item styles, and overall page structure.

---

### `Charts/`
**What it does:**
Contains reusable chart components (bar charts, line charts, pie charts) built using Ant Design's chart components. These are used on the Overview Dashboard to visualize payment trends and collection statistics.

---

### `Tables/`
**What it does:**
Contains reusable table components with built-in search, sort, and pagination used across multiple pages (Transactions, Students) to display large datasets consistently.

---

### `Forms/`
**What it does:**
Contains reusable form components for editing fee amounts and student details. Used in the Students page when an admin edits a student's fee record.

---

### `Common/`
**What it does:**
Contains small, commonly-used UI elements like loading spinners, error message displays, confirmation dialogs, and empty-state messages — used throughout the dashboard to maintain a consistent look.

---

## 🔧 Other Admin Files

### `services/` (Admin)
**What it does:**
Contains Axios-based API call functions for the admin dashboard — similar to `api_service.dart` in Flutter. Each function corresponds to a backend API endpoint (e.g., `getStudents()`, `getTransactions()`, `generateReport()`). Automatically attaches the admin JWT token to every request.

---

### `context/`
**What it does:**
Contains the React Context for the admin authentication state — stores the logged-in admin's details and JWT token so all pages in the app can access it without prop-drilling.

---

### `hooks/`
**What it does:**
Contains custom React hooks — reusable logic functions like `useAuth()` (checks if admin is logged in) and `useFetch()` (handles loading/error states for API calls) that multiple pages share.

---

### `utils/` (Admin)
**What it does:**
Contains helper functions used across the admin dashboard — like date formatting (`formatDate()`), amount formatting in Indian number format (`₹1,00,000`), and export-to-Excel utility functions.

---

---

# ⚙️ PART 3: NODE.JS BACKEND API SERVER
### Location: `bits_pay_backend/`

---

## 🏠 Root Files

### `server.js`
**What it does:**
This is the main entry point of the backend — the file that starts the entire Node.js server. It sets up Express.js, applies all security middleware (helmet, CORS, rate limiting), connects all the route files, and starts listening for incoming requests on the configured port. When you run `node server.js`, this is what runs. Think of it as the "on switch" for the backend.

---

### `config.js`
**What it does:**
Loads and exports all configuration values — like the JWT secret key, Razorpay API keys, Firebase settings, and email credentials — from the `.env` file. All other files import configuration values from this file rather than reading `.env` directly, keeping things organized.

---

### `.env`
**What it does:**
Stores all secret/sensitive values that should NEVER be shared publicly — Razorpay API Key and Secret, Firebase Service Account credentials, JWT secret key, Gmail email and password. This file is never uploaded to GitHub. The `env.example` file shows the format without the actual secrets, as a template for others.

---

### `package.json`
**What it does:**
Lists all the Node.js packages (libraries) the backend depends on — things like `express`, `firebase-admin`, `razorpay`, `nodemailer`, `bcryptjs`, `jsonwebtoken`, `puppeteer`. When you run `npm install`, Node reads this file to know what to download.

---

### `serviceAccountKey.json`
**What it does:**
A JSON file provided by Firebase containing the private credentials that allow the backend to connect to Firebase Firestore as an admin. This is a sensitive file and should never be shared or uploaded to GitHub.

---

### `start_server.bat`
**What it does:**
A Windows batch script that starts the backend server with a single double-click. It's a convenience shortcut so you don't have to type `node server.js` in the terminal every time.

---

### `ecosystem.config.js`
**What it does:**
Configuration file for PM2 — a process manager for Node.js. It defines how to run the backend server in production (e.g., auto-restart on crash, run multiple instances). Used when deploying the server in a real environment.

---

## 🛣️ ROUTES — Define what the server does when a specific URL is called
### Location: `routes/`

### `routes/auth.js`
**What it does:**
Handles all authentication-related API endpoints:
- `POST /auth/register` — Registers a new student (validates Hall Ticket, sends OTP)
- `POST /auth/verify-otp` — Verifies the OTP sent to email
- `POST /auth/login` — Logs in a student, returns JWT token
- `POST /auth/forgot-password` — Initiates password reset via OTP
- `POST /auth/reset-password` — Saves new password after OTP verification
- `GET /auth/profile` — Fetches the logged-in student's profile

---

### `routes/payments.js`
**What it does:**
Handles all payment-related API endpoints — this is the largest and most complex route file:
- `POST /payments/create-order` — Creates a Razorpay payment order and returns orderId
- `POST /payments/verify` — Verifies HMAC signature after payment, updates Firebase, sends receipt email
- `GET /payments/history` — Returns a student's complete payment history
- `GET /payments/receipt/:paymentId` — Returns/downloads the PDF receipt for a specific payment
- Also handles payment failure logging and retry logic

---

### `routes/students.js`
**What it does:**
Handles student data API endpoints:
- `GET /students/dues` — Returns the logged-in student's complete fee breakdown
- `GET /students/profile` — Returns student profile information
- Used by the Flutter app's Home screen to fetch and display fee data

---

### `routes/firebase.js`
**What it does:**
Handles some direct Firebase-related operations exposed as API endpoints — like fetching raw student records or performing administrative data queries that need backend processing before returning to the client.

---

### `routes/admin/`
**What it does:**
Contains all admin-only route files — protected endpoints that require an admin JWT token. These include routes for fetching all students, editing fee records, viewing all transactions, generating reports, sending notification emails, and managing settlements. Regular student JWT tokens are rejected from these routes.

---

## ⚙️ SERVICES — The actual business logic that routes call
### Location: `services/`

### `services/firebaseService.js`
**What it does:**
This is the central database service. Every interaction with Firebase Firestore goes through this file. It contains functions like:
- `getStudentByHallTicket()` — Fetch a student's complete record
- `updateFeePayment()` — Reduce the outstanding due after a payment
- `savePaymentRecord()` — Insert a new payment transaction into the database
- `getAllPayments()` — Fetch all payments (for admin)
- `updateStudentFee()` — Admin function to edit a fee amount
All database reads and writes use the `firebase-admin` SDK and go through this single service, keeping Firebase logic in one place.

---

### `services/emailService.js`
**What it does:**
Handles sending all emails using Nodemailer + Gmail SMTP. Contains:
- `generateReceiptHTML()` — Builds a complete, styled HTML payment receipt using JavaScript template literals and CSS
- `generateReceiptPDF()` — Launches headless Chromium via Puppeteer, renders the HTML, and exports it as an A4 PDF buffer
- `sendPaymentReceipt()` — Sends the receipt HTML + PDF attachment to the student's email
- `sendPaymentReminder()` — Sends a due-fee reminder email to a student

---

### `services/nodemailerService.js`
**What it does:**
A more comprehensive email service file that handles OTP emails (for registration and password reset), welcome emails for new students, and various notification emails. Works alongside `emailService.js` — one handles receipts, the other handles OTP/notification emails. Both use Nodemailer with Gmail SMTP.

---

### `services/scheduledReports.js`
**What it does:**
Handles automatically generated periodic reports — like a daily summary of all payments collected that day, sent to the admin's email each evening. Uses a scheduler (like node-cron) to run at fixed times without any manual trigger.

---

### `services/logger.js`
**What it does:**
Sets up the Winston logging library. All important events in the backend — successful payments, failed verifications, email errors, server errors — are logged to both the console and log files using this service. Makes debugging much easier as you can see a full history of what the server did.

---

### `services/logoService.js`
**What it does:**
A small utility that handles fetching or encoding the college logo image for embedding into the HTML receipt template. Ensures the logo appears correctly in the email even when email clients block external image URLs.

---

### `services/discoveryService.js`
**What it does:**
Handles the UDP-based network discovery protocol — the mechanism that allows the Flutter app to automatically find the backend server's IP address on the local network. The server periodically broadcasts its IP, and the app listens for this broadcast.

---

## 🛡️ MIDDLEWARE — Code that runs on every request before the main handler
### Location: `middleware/`

### `middleware/webhookAuth.js`
**What it does:**
Verifies the authenticity of incoming Razorpay webhook requests. Razorpay sends a signature with every webhook call — this middleware verifies that signature to confirm the request genuinely came from Razorpay and not from a malicious third party pretending to be Razorpay.

---

### `middleware/admin/`
**What it does:**
Contains admin-specific middleware — primarily the admin JWT verification middleware that checks every request to admin routes. It extracts the JWT from the Authorization header, verifies it, confirms the user has admin privileges, and either allows the request through or returns a 403 Forbidden response.

---

## 🔨 UTILS — Small helper functions
### Location: `utils/`

### `utils/errorHandler.js`
**What it does:**
A centralized error handling function. When any route or service throws an error, Express passes it to this handler, which formats a consistent JSON error response (with status code and message) and sends it back to the client. Prevents the server from crashing on unhandled errors.

---

### `utils/cache.js`
**What it does:**
A simple in-memory cache — stores frequently accessed data (like student records) temporarily in the server's memory for a few minutes. This reduces the number of Firebase reads needed for repeated requests, making the API faster and staying within Firebase's free tier limits.

---

### `utils/paymentValidation.js`
**What it does:**
Contains validation functions for payment data — checks that payment amounts are positive numbers, that they don't exceed the due amount, that all required fields (orderId, paymentId, signature) are present before attempting verification, and other business-rule validations.

---

### `utils/yearCalculator.js`
**What it does:**
A utility function that calculates a student's current academic year based on their admission year. For example, if admitted in 2022 and the current year is 2024, it calculates they are in their 3rd year. Used in student profile display and fee assignment logic.

---

### `utils/logger.js`
**What it does:**
A simpler logging utility (separate from `services/logger.js`) used in some utility functions. Provides basic `log()`, `warn()`, and `error()` functions with timestamps.

---

---

# 🌐 PROJECT-LEVEL FILES

### `firestore.rules`
**What it does:**
Firebase security rules — a set of rules written in Firebase's rule syntax that control who can read and write what data in Firestore. For example, a rule might say "only the backend server (admin SDK) can write to the payments collection" or "a student can only read their own record, not others'". This is a critical security file that prevents unauthorized direct access to the database.

---

## 📊 SUMMARY TABLE

| File/Folder | Part | What It Does (1 Line) |
|---|---|---|
| `main.dart` | Flutter | Starts the app, sets up Provider, shows Splash screen |
| `splash_screen.dart` | Flutter | Loading screen, checks if already logged in |
| `login_screen.dart` | Flutter | Login page with Hall Ticket + Password |
| `register_screen.dart` | Flutter | New student registration with OTP verification |
| `forgot_password_screen.dart` | Flutter | Password reset via OTP email |
| `main_screen.dart` | Flutter | Bottom navigation bar container |
| `home_screen.dart` | Flutter | Shows fee dues dashboard for student |
| `pay_now_screen.dart` | Flutter | Full payment flow with Razorpay |
| `payment_success_screen.dart` | Flutter | Success confirmation after payment |
| `payment_failure_screen.dart` | Flutter | Failure screen with retry option |
| `history_screen.dart` | Flutter | Shows all past payment transactions |
| `api_service.dart` | Flutter | All HTTP calls to backend (the app's "phone") |
| `razorpay_service.dart` | Flutter | Opens Razorpay UI and handles payment result |
| `pdf_download_service.dart` | Flutter | Downloads receipt PDF to phone |
| `app_state.dart` | Flutter | Shared data store (student info, fees) |
| `fee_head.dart` | Flutter | Blueprint for fee category data |
| `payment_transaction.dart` | Flutter | Blueprint for transaction history data |
| `App.js` | React Admin | Routes — which page shows at which URL |
| `Login.js` | React Admin | Admin login page |
| `Overview.js` | React Admin | Dashboard home with charts and stats |
| `StudentsDues.js` | React Admin | View and edit student fee records |
| `Payments.js` | React Admin | View all transactions with filters |
| `Reports.js` | React Admin | Generate and export financial reports |
| `AdminLayout.js` | React Admin | Sidebar + header wrapper for all pages |
| `server.js` | Backend | Starts the Node.js API server |
| `routes/auth.js` | Backend | Login, register, OTP, password reset APIs |
| `routes/payments.js` | Backend | Create order, verify payment, receipt APIs |
| `routes/students.js` | Backend | Student fee data APIs |
| `firebaseService.js` | Backend | All database read/write operations |
| `emailService.js` | Backend | HTML/PDF receipt generation and email delivery |
| `nodemailerService.js` | Backend | OTP and notification emails |
| `webhookAuth.js` | Backend | Verifies Razorpay webhook requests |
| `errorHandler.js` | Backend | Handles all server errors cleanly |
| `paymentValidation.js` | Backend | Validates payment amounts before processing |
| `cache.js` | Backend | Temporary memory cache to reduce database reads |
| `firestore.rules` | Firebase | Security rules — who can access what data |
