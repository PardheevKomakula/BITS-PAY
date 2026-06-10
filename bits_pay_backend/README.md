# BITS PAY Backend API

Mock API server for BITS PAY - Online Fee Management System for College

## Features

- **Authentication System**
  - User registration with OTP verification
  - Login with hall ticket and password
  - JWT token-based authentication

- **Payment Management**
  - Fee structure management
  - Payment order creation
  - Payment verification (Razorpay integration ready)
  - Payment history and receipts

- **Queue System**
  - Smart queue management for high-load scenarios
  - Position tracking and ETA calculation
  - Demo mode with simulated load

- **Student Management**
  - Student profiles and dashboard
  - Fee details and outstanding amounts
  - Transaction history

## Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   # Development mode with auto-reload
   npm run dev
   
   # Production mode
   npm start
   ```

3. **Server will start on:**
   - URL: `http://localhost:3000`
   - Health check: `http://localhost:3000/health`

## API Endpoints

### Authentication
- `POST /api/auth/register/send-otp` - Send OTP for registration
- `POST /api/auth/register/verify-otp` - Verify OTP
- `POST /api/auth/register/complete` - Complete registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile

### Payments
- `GET /api/payments/fees/:hallTicket` - Get student fee details
- `POST /api/payments/create-order` - Create payment order
- `POST /api/payments/verify` - Verify payment
- `GET /api/payments/history/:hallTicket` - Get payment history
- `GET /api/payments/transaction/:paymentId` - Get transaction details
- `GET /api/payments/receipt/:paymentId` - Generate receipt

### Queue System
- `POST /api/queue/join` - Join payment queue
- `GET /api/queue/status/:ticketId` - Get queue status
- `POST /api/queue/leave/:ticketId` - Leave queue
- `GET /api/queue/stats` - Get queue statistics
### Students
- `GET /api/students/profile/:hallTicket` - Get student profile
- `GET /api/students/dashboard/:hallTicket` - Get dashboard data
- `GET /api/students/all` - Get all students (admin)
- `PUT /api/students/profile/:hallTicket` - Update profile
- `GET /api/students/notifications/:hallTicket` - Get notifications

## Configuration

Edit `config.js` to customize:
- Server port
- JWT settings
- Email configuration
- Razorpay keys
- CORS origins

## Development

### Project Structure
```
bits_pay_backend/
├── server.js          # Main server file
├── config.js          # Configuration
├── package.json       # Dependencies
├── routes/            # API routes
│   ├── auth.js        # Authentication routes
│   ├── payments.js    # Payment routes
│   ├── queue.js       # Queue system routes
│   └── students.js    # Student routes
├── data/              # Data files
│   └── mockData.js    # Legacy data (deprecated)
└── utils/             # Utility functions
```

### Adding New Endpoints

1. Create route file in `routes/` directory
2. Import and use in `server.js`
3. Add authentication middleware if needed
4. Update this README

## Integration with Flutter App

The Flutter app should make HTTP requests to:
- Base URL: `http://localhost:3000/api`
- Include JWT token in Authorization header: `Bearer <token>`
- Handle JSON responses with `success` and `message` fields

## Production Deployment

1. Set environment variables
2. Configure real database
3. Set up email service
4. Configure Razorpay production keys
5. Enable HTTPS
6. Set up monitoring and logging

## License

MIT License - See LICENSE file for details
