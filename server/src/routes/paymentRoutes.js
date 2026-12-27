import express from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import {
  getMidtransConfig,
  createMidtransTransaction,
  verifyMidtransTransaction,
  handleMidtransNotification,
  getMyPaymentTransactions
} from '../controllers/paymentController.js';

const router = express.Router();

// Konfigurasi publik Midtrans (Client Key & status kesiapan Sandbox/Production)
router.get('/midtrans/config', authenticateToken, getMidtransConfig);

// Pembuatan transaksi Snap Token resmi ke Midtrans
router.post('/midtrans/create-transaction', authenticateToken, createMidtransTransaction);

// Verifikasi aktif status pembayaran ke Midtrans Core API (/v2/{orderId}/status)
router.post('/midtrans/verify', authenticateToken, verifyMidtransTransaction);

// Webhook HTTP Notification resmi dari server Midtrans (divalidasi dengan SHA-512 signature_key)
router.post('/midtrans/notification', handleMidtransNotification);

// Riwayat transaksi pembayaran member yang sedang login
router.get('/my-transactions', authenticateToken, getMyPaymentTransactions);

export default router;
