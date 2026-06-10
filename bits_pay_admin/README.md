# BITS PAY Admin System

This folder contains the complete admin system for BITS PAY, including the web dashboard and backend extensions.

## Structure

```
bits_pay_admin/
└── admin_dashboard/         # React.js Admin Web Dashboard
    ├── src/
    │   ├── components/      # Reusable UI components
    │   ├── pages/          # Page components
    │   ├── services/       # API service functions
    │   ├── utils/          # Utility functions
    │   ├── context/        # React contexts
    │   ├── config/         # Configuration files
    │   ├── styles/         # CSS and styling
    │   └── hooks/          # Custom React hooks
    ├── public/             # Static assets
    └── package.json        # Dependencies and scripts
```

## Backend Extensions

The admin system extends the existing `bits_pay_backend` with:
- Admin authentication routes (`/api/admin/auth/`)
- Dashboard metrics (`/api/admin/dashboard/`)
- Student management (`/api/admin/students/`)
- Transaction management (`/api/admin/transactions/`)
- Reports and analytics (`/api/admin/reports/`)

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- Running bits_pay_backend server

### Installation

1. **Install admin dashboard dependencies:**
   ```bash
   cd admin_dashboard
   npm install
   ```

2. **Start the admin dashboard:**
   ```bash
   npm start
   ```

3. **Access the admin panel:**
   - URL: `http://localhost:3001`
   - Default credentials: `admin` / `Admin@123`

## Development

### Admin Dashboard (React.js)
- **Port:** 3001
- **API Proxy:** Configured to proxy API requests to backend (port 3000)
- **Build:** `npm run build` for production build

### Backend Extensions
- **Admin Routes:** `/api/admin/*`
- **Authentication:** Separate JWT tokens for admin
- **Middleware:** Admin-specific authentication and authorization

## Features

### Phase 1 (Current)
- [x] Admin authentication system
- [x] Basic dashboard with metrics
- [ ] Student list and search
- [ ] Transaction viewing
- [ ] Basic reports

### Phase 2 (Planned)
- [ ] Advanced analytics and charts
- [ ] Fee structure management
- [ ] Notification system
- [ ] Export functionality
- [ ] System settings

### Phase 3 (Future)
- [ ] Advanced reporting
- [ ] Bulk operations
- [ ] Email campaigns
- [ ] Audit trails
- [ ] Performance optimization

## Configuration

### Environment Variables
Create `.env` file in `admin_dashboard/`:
```env
REACT_APP_API_BASE_URL=http://localhost:3000/api
REACT_APP_ADMIN_API_BASE_URL=http://localhost:3000/api/admin
PORT=3001
```

### Admin Credentials
Default admin credentials are configured in `bits_pay_backend/config/admin.js`:
- Username: `admin`
- Password: `Admin@123`
- **⚠️ Change these in production!**

## Security

- Admin authentication uses separate JWT tokens
- Role-based access control (super_admin, admin, viewer)
- Protected routes and API endpoints
- Session timeout and security headers

## Deployment

### Development
```bash
# Start backend (from bits_pay_backend/)
npm run dev

# Start admin dashboard (from admin_dashboard/)
npm start
```

### Production
```bash
# Build admin dashboard
npm run build

# Deploy built files to web server
# Configure reverse proxy for /admin route
```

## API Documentation

### Admin Authentication
- `POST /api/admin/auth/login` - Admin login
- `POST /api/admin/auth/logout` - Admin logout
- `GET /api/admin/auth/profile` - Get admin profile

### Dashboard
- `GET /api/admin/dashboard/metrics` - Key metrics
- `GET /api/admin/dashboard/analytics` - Analytics data
- `GET /api/admin/dashboard/recent-activity` - Recent activity

## Support

For issues and questions:
1. Check the console for error messages
2. Verify backend server is running
3. Check network connectivity
4. Review authentication tokens

## License

This admin system is part of the BITS PAY project.