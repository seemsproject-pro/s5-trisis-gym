import dns from 'dns';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Prioritaskan resolusi IPv4 agar DB_HOST=localhost pada Node 20/22 terhubung ke 127.0.0.1:3306 (bukan ::1)
dns.setDefaultResultOrder?.('ipv4first');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Muat environment dari root hosting-deploy/.env maupun server/.env sebelum modul lain dievaluasi
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();
