import { JWT } from 'google-auth-library';

const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const REQUEST_TIMEOUT_MS = 10 * 1000;

let cached = { raw: null, account: null };

function parseServiceAccount(raw) {
  try {
    const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    const { project_id: projectId, client_email: email, private_key: key } = JSON.parse(json);
    if (!projectId || !email || !key) return null;
    return { projectId, client: new JWT({ email, key, scopes: [FCM_SCOPE] }) };
  } catch {
    return null;
  }
}

/** Service account Firebase dari environment, berupa JSON langsung atau base64-nya. */
function getAccount() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (raw !== cached.raw) {
    cached = { raw, account: raw ? parseServiceAccount(raw) : null };
    if (raw && !cached.account) console.warn('[Push] FIREBASE_SERVICE_ACCOUNT tidak bisa dibaca.');
  }
  return cached.account;
}

export function isPushConfigured() {
  return Boolean(getAccount());
}

/**
 * Mengirim satu notifikasi lewat FCM HTTP v1.
 * @returns {Promise<'sent'|'unregistered'|'failed'>} 'unregistered' berarti aplikasi sudah dihapus dari HP itu.
 */
export async function sendPush(deviceToken, { type, title, body, channel, urgent = false, ttlSeconds = 86400 }) {
  const account = getAccount();
  if (!account) return 'failed';
  try {
    const { token } = await account.client.getAccessToken();
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${account.projectId}/messages:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      body: JSON.stringify({
        message: {
          token: deviceToken,
          notification: { title, body },
          data: { type },
          android: {
            priority: urgent ? 'HIGH' : 'NORMAL',
            ttl: `${ttlSeconds}s`,
            notification: { channel_id: channel }
          }
        }
      })
    });
    if (res.ok) return 'sent';
    const { error } = await res.json().catch(() => ({}));
    const code = error?.details?.find((d) => d.errorCode)?.errorCode || error?.status || res.status;
    if (code === 'UNREGISTERED') return 'unregistered';
    console.warn('[Push] Firebase menolak notifikasi:', code);
    return 'failed';
  } catch (err) {
    console.warn('[Push] Notifikasi gagal dikirim:', err?.code || err?.name || 'UNKNOWN');
    return 'failed';
  }
}
