/**
 * Helper pemuat dinamis Midtrans Snap.js (Sandbox / Production)
 * Menjamin script snap.js hanya disuntikkan satu kali dengan data-client-key yang sesuai.
 */

let activeSnapPromise = null;
let loadedKeySignature = '';

export function loadMidtransSnapScript(snapJsUrl, clientKey) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Midtrans Snap hanya dapat dijalankan di browser.'));
  }

  const cleanUrl = String(snapJsUrl || 'https://app.sandbox.midtrans.com/snap/snap.js').trim();
  const cleanKey = String(clientKey || '').trim();
  if (!cleanKey) {
    return Promise.reject(new Error('MIDTRANS_CLIENT_KEY belum tersedia.'));
  }

  const signature = `${cleanUrl}::${cleanKey}`;
  if (window.snap && typeof window.snap.pay === 'function' && loadedKeySignature === signature) {
    return Promise.resolve(window.snap);
  }

  if (activeSnapPromise && loadedKeySignature === signature) {
    return activeSnapPromise;
  }

  // Hapus tag script snap lama jika terjadi pergantian environment / clientKey
  const existingScript = document.getElementById('trisis-midtrans-snap-js');
  if (existingScript && loadedKeySignature !== signature) {
    existingScript.remove();
    activeSnapPromise = null;
  }

  loadedKeySignature = signature;
  activeSnapPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'trisis-midtrans-snap-js';
    script.src = cleanUrl;
    script.async = true;
    script.setAttribute('data-client-key', cleanKey);

    script.onload = () => {
      if (window.snap && typeof window.snap.pay === 'function') {
        resolve(window.snap);
      } else {
        activeSnapPromise = null;
        reject(new Error('Midtrans Snap gagal diinisialisasi oleh browser.'));
      }
    };

    script.onerror = () => {
      activeSnapPromise = null;
      reject(new Error('Gagal memuat script Midtrans Snap. Periksa koneksi internet Anda.'));
    };

    document.head.appendChild(script);
  });

  return activeSnapPromise;
}
