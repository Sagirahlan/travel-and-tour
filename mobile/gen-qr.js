
const QRCode = require('qrcode');
(async () => {
  await QRCode.toFile('expo-qr.png', 'exp://10.152.86.196:8081', {
    width: 420, margin: 3,
    color: { dark: '#000000', light: '#ffffff' },
  });
  const txt = await QRCode.toString('exp://10.152.86.196:8081', { type: 'terminal', small: true });
  console.log(txt);
})();
