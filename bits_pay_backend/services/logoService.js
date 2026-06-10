const fs = require('fs');
const path = require('path');

class LogoService {
  static getLogoBase64() {
    try {
      // Try to read logo from Flutter assets (if accessible)
      const logoPath = path.join(__dirname, '../../bits_pay/assets/images/logo.png');
      
      if (fs.existsSync(logoPath)) {
        const logoBuffer = fs.readFileSync(logoPath);
        return `data:image/png;base64,${logoBuffer.toString('base64')}`;
      }
      
      // Fallback: return null to use text logo
      return null;
    } catch (error) {
      console.warn('Could not load logo for email receipt:', error.message);
      return null;
    }
  }
  
  static getLogoHTML() {
    const logoBase64 = this.getLogoBase64();
    
    if (logoBase64) {
      return `<img src="${logoBase64}" alt="BITS PAY" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`;
    } else {
      return `<div style="color: #0B3A66; font-weight: bold; font-size: 16px; line-height: 1.2;">BITS<br>PAY</div>`;
    }
  }
}

module.exports = LogoService;