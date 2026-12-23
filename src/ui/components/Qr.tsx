/**
 * Qr.tsx
 * Purpose: show a QR code (qrcode library) and scan one from the camera (jsQR), for
 * offline pairing (F5) and result handoff (F12). Scanning runs on-device; frames are
 * never stored. jsQR is used because the BarcodeDetector API is missing on many desktop
 * browsers (playbook §15).
 */
import { useEffect, useRef, useState, type JSX } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import s from './qr.module.css';

/** Render text as a QR code on a canvas. */
export function QrCode({ text, label }: { text: string; label: string }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) {
      void QRCode.toCanvas(ref.current, text, {
        errorCorrectionLevel: 'L',
        margin: 2,
        width: 320,
        color: { dark: '#11181c', light: '#ffffff' },
      });
    }
  }, [text]);
  return <canvas ref={ref} className={s.code} role="img" aria-label={label} />;
}

interface ScannerProps {
  onResult: (text: string) => void;
  /** Which camera to prefer: 'environment' on phones, 'user' on laptops. */
  facing?: 'environment' | 'user';
  hint: string;
}

/** Live camera QR scanner. Stops the camera as soon as a code is read or on unmount. */
export function QrScanner({ onResult, facing = 'environment', hint }: ScannerProps): JSX.Element {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const scan = (): void => {
      const v = video.current;
      if (stopped || !v || !ctx) return;
      if (v.readyState >= 2 && v.videoWidth > 0) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        ctx.drawImage(v, 0, 0);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code?.data) {
          stopped = true;
          onResult(code.data);
          return;
        }
      }
      raf = requestAnimationFrame(scan);
    };

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } }, audio: false })
      .then((st) => {
        stream = st;
        if (video.current) {
          video.current.srcObject = st;
          void video.current.play();
          raf = requestAnimationFrame(scan);
        }
      })
      .catch(() => setError('Camera unavailable. Allow camera access to scan.'));

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, onResult]);

  return (
    <div className={s.scanner}>
      <video ref={video} className={s.video} playsInline muted aria-label={hint} />
      <span className={s.frame} aria-hidden="true" />
      <p className={s.hint}>{error ?? hint}</p>
    </div>
  );
}
