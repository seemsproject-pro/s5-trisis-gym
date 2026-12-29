import { useEffect, useState } from 'react';

export const ANDROID_APK_URL = '/TrisisGym.apk';

const UNAVAILABLE = { available: false, sizeLabel: '' };

/** Halaman web (fallback SPA) atau status gagal berarti file APK belum ada di server. */
export function readApkResponse(res) {
  const type = res.headers.get('content-type') || '';
  if (!res.ok || type.includes('text/html')) return UNAVAILABLE;
  const bytes = Number(res.headers.get('content-length')) || 0;
  return {
    available: true,
    sizeLabel: bytes ? `${(bytes / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB` : ''
  };
}

/**
 * Mengecek apakah file APK benar-benar ada di server, supaya tombol unduh tidak pernah
 * mengarah ke file kosong atau halaman web.
 */
export function useAndroidAppDownload(enabled) {
  const [state, setState] = useState(UNAVAILABLE);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    fetch(ANDROID_APK_URL, { method: 'HEAD', cache: 'no-store', signal: controller.signal })
      .then((res) => setState(readApkResponse(res)))
      .catch(() => {});
    return () => controller.abort();
  }, [enabled]);

  return state;
}
