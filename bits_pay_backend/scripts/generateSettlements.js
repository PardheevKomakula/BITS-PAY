// Generate settlement data for BITS PAY
require('dotenv').config();
const FirebaseService = require('../services/firebaseService');

// Generate settlement data
function generateSettlement(index) {
  const baseDate = new Date();
  const settlementDate = new Date(baseDate.getTime() - (index * 24 * 60 * 60 * 1000)); // Each settlement is 1 day apart
  
  const transactionCount = Math.floor(Math.random() * 20) + 5; // 5-25 transactions per settlement
  const amount = (Math.floor(Math.random() * 200000) + 50000); // 50k to 250k
  const fees = Math.floor(amount * 0.02); // 2% fees
  const tax = Math.floor(fees * 0.18); // 18% GST on fees
  const netAmount = amount - fees - tax;
  
  const statuses = ['processed', 'settled', 'pending', 'initiated'];
  const status = index < 3 ? 'pending' : statuses[Math.floor(Math.random() * 2)]; // First 3 are pending
  
  return {
    settlementId: `setl_${Date.now()}_${index.toString().padStart(3, '0')}`,
    settlementDate: settlementDate,
    amount: amount,
    fees: fees,
    tax: tax,
    netAmount: netAmount,
    transactionCount: transactionCount,
    status: status,
    gatewaySettlementId: status === 'processed' || status === 'settled' ? `gw_setl_${Math.random().toString(36).substr(2, 9)}` : null,
    createdAt: new Date(settlementDate.getTime() - (2 * 60 * 60 * 1000)), // Created 2 hours before settlement
    processedAt: status === 'processed' || status === 'settled' ? settlementDate : null,
    transactions: [], // Will be populated with actual transaction IDs in real implementation
  };
}

// Generate all settlements
async function generateAllSettlements() {
  try {
    console.log('🏦 [Generate] Starting settlement generation...');
    
    const settlements = [];
    const settlementCount = 15; // Generate 15 settlements
    
    for (let i = 0; i < settlementCount; i++) {
      const settlement = generateSettlement(i);
      settlements.push(settlement);
    }
    
    console.log(`📊 [Generate] Generated ${settlements.length} settlements`);
    
    // Add settlements to Firebase
    const firebaseService = require('../services/firebaseService');
    
    for (let i = 0; i < settlements.length; i++) {
      console.log(`📦 [Generate] Adding settlement ${i + 1}/${settlements.length}...`);
      
      const docRef = await firebaseService.db.collection('settlements').add({
        ...settlements[i],
        createdAt: firebaseService.admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebaseService.admin.firestore.FieldValue.serverTimestamp(),
      });
      
      console.log(`✅ [Generate] Settlement ${i + 1} added with ID: ${docRef.id}`);
      
      // Small delay between additions
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log(`🎉 [Generate] Successfully added ${settlements.length} settlements to Firebase!`);
    
    // Show summary
    console.log('\n📊 [Generate] Settlement Summary:');
    console.log(`Total Settlements: ${settlements.length}`);
    
    // Count by status
    const statusCounts = {};
    settlements.forEach(settlement => {
      statusCounts[settlement.status] = (statusCounts[settlement.status] || 0) + 1;
    });
    
    Object.entries(statusCounts).forEach(([status, count]) => {
      console.log(`${status}: ${count} settlements`);
    });
    
    // Calculate totals
    const totalAmount = settlements.reduce((sum, s) => sum + s.amount, 0);
    const totalFees = settlements.reduce((sum, s) => sum + s.fees, 0);
    const totalNet = settlements.reduce((sum, s) => sum + s.netAmount, 0);
    
    console.log(`\n💰 [Generate] Financial Summary:`);
    console.log(`Total Amount: ₹${totalAmount.toLocaleString()}`);
    console.log(`Total Fees: ₹${totalFees.toLocaleString()}`);
    console.log(`Total Net: ₹${totalNet.toLocaleString()}`);
    
    return settlements;
    
  } catch (error) {
    console.error('❌ [Generate] Error generating settlements:', error);
    throw error;
  }
}

// Run the generation
if (require.main === module) {
  generateAllSettlements()
    .then(() => {
      console.log('✅ [Generate] Settlement generation completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ [Generate] Settlement generation failed:', error);
      process.exit(1);
    });
}

module.exports = { generateAllSettlements };