// Debug error message mapping
const ERROR_MESSAGES = {
  'CARD_DECLINED': {
    message: 'Your card was declined. Please try a different card or payment method.',
    category: 'card',
    retryable: true,
    actionText: 'Use a different card or payment method'
  },
  'INSUFFICIENT_FUNDS': {
    message: 'Insufficient funds in your account. Please try a different payment method.',
    category: 'funds',
    retryable: true,
    actionText: 'Add funds to your account or use a different payment method'
  },
  'NETWORK_ERROR': {
    message: 'Network connection issue. Please check your internet connection and try again.',
    category: 'network',
    retryable: true,
    actionText: 'Check your internet connection and retry'
  },
  'PAYMENT_CANCELLED': {
    message: 'Payment was cancelled by user.',
    category: 'cancellation',
    retryable: true,
    actionText: 'Try again when ready'
  },
  'PAYMENT_FAILED': {
    message: 'Payment could not be processed. Please try again.',
    category: 'generic',
    retryable: true,
    actionText: 'Try again or use a different payment method'
  }
};

const getErrorMessage = (errorCode, errorDescription) => {
  console.log('🔍 Debug getErrorMessage:');
  console.log('   errorCode:', errorCode);
  console.log('   errorDescription:', errorDescription);
  console.log('   ERROR_MESSAGES keys:', Object.keys(ERROR_MESSAGES));
  console.log('   Has errorCode in ERROR_MESSAGES:', errorCode && ERROR_MESSAGES[errorCode]);
  
  // First try to match exact error code
  if (errorCode && ERROR_MESSAGES[errorCode]) {
    console.log('   ✅ Found exact match for errorCode:', errorCode);
    return ERROR_MESSAGES[errorCode];
  }

  // Try to match based on error description keywords
  if (errorDescription) {
    const description = errorDescription.toLowerCase();
    console.log('   🔍 Checking description keywords:', description);
    
    if (description.includes('insufficient') || description.includes('balance')) {
      console.log('   ✅ Matched INSUFFICIENT_FUNDS by description');
      return ERROR_MESSAGES['INSUFFICIENT_FUNDS'];
    }
    if (description.includes('declined') || description.includes('reject')) {
      console.log('   ✅ Matched CARD_DECLINED by description');
      return ERROR_MESSAGES['CARD_DECLINED'];
    }
    if (description.includes('network') || description.includes('connection')) {
      console.log('   ✅ Matched NETWORK_ERROR by description');
      return ERROR_MESSAGES['NETWORK_ERROR'];
    }
  }

  // Fallback to generic error
  console.log('   ⚠️  Falling back to PAYMENT_FAILED');
  return ERROR_MESSAGES['PAYMENT_FAILED'];
};

// Test different scenarios
console.log('🧪 Testing Error Message Mapping...\n');

const testCases = [
  { code: 'CARD_DECLINED', desc: 'Your card was declined by the bank' },
  { code: 'INSUFFICIENT_FUNDS', desc: 'Insufficient balance in account' },
  { code: 'NETWORK_ERROR', desc: 'Network connection failed' },
  { code: 'PAYMENT_CANCELLED', desc: 'Payment was cancelled by user' },
  { code: null, desc: null }, // Cancellation case
  { code: 'UNKNOWN_CODE', desc: 'Some unknown error' }
];

testCases.forEach((testCase, index) => {
  console.log(`\n${index + 1}. Testing: code="${testCase.code}", desc="${testCase.desc}"`);
  const result = getErrorMessage(testCase.code, testCase.desc);
  console.log('   Result:', {
    message: result.message,
    category: result.category,
    retryable: result.retryable,
    actionText: result.actionText
  });
});

console.log('\n🎉 Error mapping tests completed!');