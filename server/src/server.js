import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const { validateSecurityConfig } = await import('./config/security.js');
const { default: app } = await import('./app.js');
const { testConnection } = await import('./config/db.js');
const { startReminderSchedule } = await import('./services/notificationService.js');

// Wajib validasi JWT_SECRET sebelum server menerima traffic (menolak start di produksi jika kosong/default)
validateSecurityConfig();

const PORT = process.env.PORT || 5000;

await testConnection();
startReminderSchedule();

app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🚀 TRISIS GYM API SERVER IS RUNNING`);
  console.log(`📍 URL: http://localhost:${PORT}`);
  console.log(`📡 Health Check: http://localhost:${PORT}/api/health`);
  console.log(`======================================================\n`);
});
