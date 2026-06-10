const Razorpay = require('razorpay');
require('dotenv').config();

// Razorpay configuration
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_RWYAKUVqzSiQmu', // Test key
  key_secret: process.env.RAZORPAY_KEY_SECRET || '3f8O3TT8ittAyqvjYYDoMMoM', // Replace with your actual secret
});

// Razorpay configuration object
const razorpayConfig = {
  key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_RWYAKUVqzSiQmu',
  currency: 'INR',
  name: 'BITS PAY',
  description: 'College Fee Payment System',
  theme: {
    color: '#0A2647'
  },
  prefill: {
    name: '',
    email: '',
    contact: ''
  },
  notes: {
    college: 'BITS PAY',
    system: 'Fee Management'
  },
  handler: function (response) {
    console.log('Payment successful:', response);
  },
  modal: {
    ondismiss: function() {
      console.log('Payment modal dismissed');
    }
  }
};

module.exports = {
  razorpay,
  razorpayConfig
};
