const os = require('os');

function getCurrentIPs() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  
  console.log('🌐 Your Computer\'s Network Information:\n');
  
  for (const [name, addresses] of Object.entries(interfaces)) {
    if (addresses) {
      for (const addr of addresses) {
        if (addr.family === 'IPv4' && !addr.internal) {
          ips.push({ interface: name, ip: addr.address });
          console.log(`📡 ${name}: ${addr.address}`);
        }
      }
    }
  }
  
  console.log('\n🔧 Flutter Configuration:');
  
  if (ips.length > 0) {
    const primaryIP = ips[0].ip;
    console.log(`\n📱 Update your Flutter app with this IP:`);
    console.log(`   Server IP: ${primaryIP}`);
    console.log(`   Base URL: http://${primaryIP}:3000/api`);
    console.log(`   Health URL: http://${primaryIP}:3000/health`);
    
    console.log(`\n📝 In network_config.dart, update:`);
    console.log(`   static const String _wifiIP = '${primaryIP}';`);
  } else {
    console.log('❌ No network interfaces found');
  }
  
  console.log('\n💡 Tips:');
  console.log('   • Use the WiFi IP for mobile testing');
  console.log('   • Make sure your phone and computer are on the same network');
  console.log('   • Run this script again if you change networks');
  
  return ips;
}

getCurrentIPs();