#!/bin/bash

# BITS PAY Backend Deployment Script
# This script helps deploy the backend for 24/7 hosting

set -e  # Exit on any error

echo "🚀 Starting BITS PAY Backend Deployment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root (not recommended for production)
if [ "$EUID" -eq 0 ]; then
    print_warning "Running as root is not recommended for production deployment"
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Check Node.js version
print_status "Checking Node.js version..."
NODE_VERSION=$(node --version)
print_success "Node.js version: $NODE_VERSION"

# Check if PM2 is installed
if ! command -v pm2 &> /dev/null; then
    print_warning "PM2 is not installed. Installing PM2 globally..."
    npm install -g pm2
    print_success "PM2 installed successfully"
else
    print_success "PM2 is already installed"
fi

# Install dependencies
print_status "Installing dependencies..."
npm install --production
print_success "Dependencies installed"

# Create necessary directories
print_status "Creating necessary directories..."
mkdir -p logs
mkdir -p uploads/receipts
print_success "Directories created"

# Set proper permissions
print_status "Setting file permissions..."
chmod +x scripts/*.sh
chmod 755 logs
chmod 755 uploads
print_success "Permissions set"

# Check environment configuration
print_status "Checking environment configuration..."
if [ ! -f ".env" ]; then
    print_error ".env file not found!"
    print_status "Creating .env from template..."
    cp .env.example .env 2>/dev/null || echo "Please create .env file manually"
    print_warning "Please configure your .env file before starting the server"
    exit 1
fi

# Validate critical environment variables
source .env
REQUIRED_VARS=("RAZORPAY_KEY_ID" "RAZORPAY_KEY_SECRET" "JWT_SECRET" "FIREBASE_PROJECT_ID")
MISSING_VARS=()

for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        MISSING_VARS+=("$var")
    fi
done

if [ ${#MISSING_VARS[@]} -ne 0 ]; then
    print_error "Missing required environment variables:"
    for var in "${MISSING_VARS[@]}"; do
        echo "  - $var"
    done
    exit 1
fi

print_success "Environment configuration validated"

# Create PM2 ecosystem file
print_status "Creating PM2 ecosystem configuration..."
cat > ecosystem.config.js << EOF
module.exports = {
  apps: [{
    name: 'bits-pay-backend',
    script: 'server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: ${PORT:-3000}
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_file: './logs/pm2-combined.log',
    time: true,
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024',
    watch: false,
    ignore_watch: ['node_modules', 'logs', 'uploads'],
    restart_delay: 4000,
    max_restarts: 10,
    min_uptime: '10s'
  }]
};
EOF
print_success "PM2 ecosystem configuration created"

# Function to setup SSL with Let's Encrypt (optional)
setup_ssl() {
    print_status "Setting up SSL with Let's Encrypt..."
    
    read -p "Enter your domain name: " DOMAIN
    if [ -z "$DOMAIN" ]; then
        print_warning "No domain provided, skipping SSL setup"
        return
    fi
    
    # Check if certbot is installed
    if ! command -v certbot &> /dev/null; then
        print_status "Installing certbot..."
        sudo apt update
        sudo apt install -y certbot
    fi
    
    # Generate SSL certificate
    print_status "Generating SSL certificate for $DOMAIN..."
    sudo certbot certonly --standalone -d $DOMAIN
    
    if [ $? -eq 0 ]; then
        print_success "SSL certificate generated successfully"
        print_status "Certificate files are located at: /etc/letsencrypt/live/$DOMAIN/"
        
        # Update environment with SSL paths
        echo "" >> .env
        echo "# SSL Configuration" >> .env
        echo "SSL_CERT_PATH=/etc/letsencrypt/live/$DOMAIN/fullchain.pem" >> .env
        echo "SSL_KEY_PATH=/etc/letsencrypt/live/$DOMAIN/privkey.pem" >> .env
        echo "DOMAIN=$DOMAIN" >> .env
        
        print_success "SSL configuration added to .env file"
    else
        print_error "Failed to generate SSL certificate"
    fi
}

# Ask if user wants to setup SSL
read -p "Do you want to setup SSL with Let's Encrypt? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    setup_ssl
fi

# Function to setup Nginx reverse proxy (optional)
setup_nginx() {
    print_status "Setting up Nginx reverse proxy..."
    
    # Check if nginx is installed
    if ! command -v nginx &> /dev/null; then
        print_status "Installing Nginx..."
        sudo apt update
        sudo apt install -y nginx
    fi
    
    # Create Nginx configuration
    NGINX_CONFIG="/etc/nginx/sites-available/bits-pay"
    sudo tee $NGINX_CONFIG > /dev/null << EOF
server {
    listen 80;
    server_name ${DOMAIN:-localhost};
    
    # Redirect HTTP to HTTPS
    return 301 https://\$server_name\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name ${DOMAIN:-localhost};
    
    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/${DOMAIN:-localhost}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${DOMAIN:-localhost}/privkey.pem;
    
    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    
    # Proxy to Node.js application
    location / {
        proxy_pass http://localhost:${PORT:-3000};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        
        # Timeout settings
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
    
    # Health check endpoint
    location /health {
        access_log off;
        proxy_pass http://localhost:${PORT:-3000}/health;
    }
}
EOF
    
    # Enable the site
    sudo ln -sf $NGINX_CONFIG /etc/nginx/sites-enabled/
    sudo nginx -t && sudo systemctl reload nginx
    
    print_success "Nginx reverse proxy configured"
}

# Ask if user wants to setup Nginx
if [ ! -z "$DOMAIN" ]; then
    read -p "Do you want to setup Nginx reverse proxy? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        setup_nginx
    fi
fi

# Start the application with PM2
print_status "Starting application with PM2..."
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 startup script
pm2 startup

print_success "🎉 Deployment completed successfully!"
print_status "Application is running with PM2"
print_status "Use the following commands to manage your application:"
echo "  pm2 status           - Check application status"
echo "  pm2 logs bits-pay-backend - View application logs"
echo "  pm2 restart bits-pay-backend - Restart application"
echo "  pm2 stop bits-pay-backend - Stop application"
echo "  pm2 monit           - Monitor application"

# Display important information
echo ""
print_status "📋 Important Information:"
echo "  - Application name: bits-pay-backend"
echo "  - Port: ${PORT:-3000}"
echo "  - Environment: production"
echo "  - Logs directory: ./logs/"
echo "  - Uploads directory: ./uploads/"

if [ ! -z "$DOMAIN" ]; then
    echo "  - Domain: $DOMAIN"
    echo "  - SSL: Enabled"
fi

echo ""
print_warning "⚠️  Remember to:"
echo "  1. Configure your Razorpay webhook URL in the dashboard"
echo "  2. Update your frontend API endpoints"
echo "  3. Set up monitoring and backups"
echo "  4. Configure firewall rules"
echo "  5. Set up log rotation"

print_success "🚀 Your BITS PAY backend is now running 24/7!"