import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

export default function QrCodeCanvas({
  value,
  size = 192,
  className = '',
  errorCorrectionLevel = 'M',
  ariaLabel = 'Kode QR Member Trisis Gym'
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;

    QRCode.toCanvas(
      canvas,
      String(value),
      {
        width: size,
        margin: 1,
        errorCorrectionLevel,
        color: {
          dark: '#09090b',
          light: '#ffffff'
        }
      },
      (err) => {
        if (err) {
          console.warn('Gagal merender QR Code:', err);
        }
      }
    );
  }, [value, size, errorCorrectionLevel]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      role="img"
      aria-label={ariaLabel}
      className={className}
    />
  );
}
