import { useEffect, useState } from 'react';

export const ANDROID_APK_URL = '/TrisisGym.apk';

/**
 * Mengecek apakah file APK benar-benar ada di server, supaya tombol unduh tidak pernah
 * mengarah ke file kosong atau halaman web.
 */
export function useAndroidAppDownload(enabled) {
  const [state, setState] = useState({ available: false, sizeLabel: '' });

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    fetch(ANDROID_APK_URL, { method: 'HEAD', cache: 'no-store', signal: controller.signal })
      .then((res) => {
        const type = res.headers.get('content-type') || '';
        if (!res.ok || type.includes('text/html')) return;
        const bytes = Number(res.headers.get('content-length')) || 0;
        setState({
          available: true,
          sizeLabel: bytes ? `${(bytes / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB` : ''
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [enabled]);

  return state;
}
