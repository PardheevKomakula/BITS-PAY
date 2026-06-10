#!/usr/bin/env node

/**
 * Test script to verify production setup
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 Testing BITS PAY Production Setup...\n');

// Test 1: Check required files
console.log('📁 Checking required files...');
const requiredFiles = [
  '.env',
  'package.json',
  'server.js',
  'ecosystem.config.js',
  'services/logger.js',
  'middleware/webhookAuth.js'
];

let filesOk = true;
requiredFiles.forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`  ✅ ${file}`);
  } else {
    console.log(`  ❌ ${file} - MISSING`);
    filesOk = false;
  }
});

// Test 2: Check environment variables
console.log('\n🔧 Checking environment variables...');
require('dotenv').config();

const requiredEnvVars = [
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'JWT_SECRET',
  'FIREBASE_PROJECT_ID'
];

let envOk = true;
requiredEnvVars.forEach(envVar => {
  if (process.env[envVar]) {
    console.log(`  ✅ ${envVar}`);
  } else {
    console.log(`  ❌ ${envVar} - NOT SET`);
    envOk = false;
  }
});

// Test 3: Check dependencies
console.log('\n📦 Checking dependencies...');
const packageJson = require('../package.json');
const requiredDeps = [
  'express',
  'razorpay',
  'helmet',
  'compression',
  'express-rate-limit',
  'winston',
  'winston-daily-rotate-file'
];

let depsOk = true;
requiredDeps.forEach(dep => {
  if (packageJson.dependencies[dep]) {
    console.log(`  ✅ ${dep}`);
  } else {
    console.log(`  ❌ ${dep} - NOT INSTALLED`);
    depsOk = false;
  }
});

// Test 4: Check directories
console.log('\n📂 Checking directories...');
const requiredDirs = ['logs', 'uploads', 'uploads/receipts'];

requiredDirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`  ✅ ${dir} - CREATED`);
  } else {
    console.log(`  ✅ ${dir} - EXISTS`);
  }
});

// Test 5: Test logger
console.log('\n📝 Testing logger...');
try {
  const { logger } = require('../services/logger');
  logger.info('Test log message');
  console.log('  ✅ Logger working');
} catch (error) {
  console.log(`  ❌ Logger error: ${error.message}`);
}

// Summary
console.log('\n📊 Setup Summary:');
console.log(`  Files: ${filesOk ? '✅ OK' : '❌ ISSUES'}`);
console.log(`  Environment: ${envOk ? '✅ OK' : '❌ ISSUES'}`);
console.log(`  Dependencies: ${depsOk ? '✅ OK' : '❌ ISSUES'}`);

if (filesOk && envOk && depsOk) {
  console.log('\n🎉 Production setup is ready!');
  console.log('\nNext steps:');
  console.log('1. Update .env with your production values');
  console.log('2. Set up SSL certificate for your domain');
  console.log('3. Configure Razorpay webhook in dashboard');
  console.log('4. Run: npm start (or use PM2: pm2 start ecosystem.config.js)');
} else {
  console.log('\n⚠️  Please fix the issues above before deploying to production');
}

console.log('\n🔗 Useful commands:');
console.log('  npm start                    - Start server normally');
console.log('  npm run dev                  - Start with nodemon');
console.log('  pm2 start ecosystem.config.js - Start with PM2');
console.log('  node scripts/test-production-setup.js - Run this test again');