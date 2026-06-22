import { useCallback, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Camera } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '../lib/utils';

const VIDEO_CONSTRAINTS = {
  width: 640,
  height: 480,
  facingMode: 'user',
};

export const JPEG_QUALITY = 0.75;

export async function captureCompressedJpeg(webcamRef) {
  const screenshot = webcamRef.current?.getScreenshot({
    width: 640,
    height: 480,
  });

  if (!screenshot) {
    return null;
  }

  const blob = await fetch(screenshot).then((res) => res.blob());
  if (blob.type === 'image/jpeg') {
    return blob;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(
        (jpegBlob) => {
          if (!jpegBlob) {
            reject(new Error('Failed to compress image'));
            return;
          }
          resolve(jpegBlob);
        },
        'image/jpeg',
        JPEG_QUALITY,
      );
    };
    img.onerror = () => reject(new Error('Failed to load capture'));
    img.src = screenshot;
  });
}

export default function WebcamCapture({
  onCapture,
  disabled = false,
  buttonLabel = 'Capture',
  className,
}) {
  const webcamRef = useRef(null);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState('');

  const handleCapture = useCallback(async () => {
    setError('');
    setCapturing(true);

    try {
      const blob = await captureCompressedJpeg(webcamRef);
      if (!blob) {
        throw new Error('Webcam capture failed');
      }
      await onCapture(blob);
    } catch (err) {
      setError(err.message || 'Capture failed');
    } finally {
      setCapturing(false);
    }
  }, [onCapture]);

  return (
    <div className={cn('space-y-4', className)}>
      <div className="overflow-hidden rounded-lg border border-border bg-black">
        <Webcam
          ref={webcamRef}
          audio={false}
          screenshotFormat="image/jpeg"
          screenshotQuality={JPEG_QUALITY}
          videoConstraints={VIDEO_CONSTRAINTS}
          className="w-full max-w-xl"
        />
      </div>
      <Button type="button" onClick={handleCapture} disabled={disabled || capturing}>
        <Camera className="h-4 w-4" />
        {capturing ? 'Processing...' : buttonLabel}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
