import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { CheckCircle2, Circle, Loader2, ScanFace, Video } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '../lib/utils';
import {
  LIVENESS_CHALLENGES,
  createLivenessSession,
  processLivenessFrame,
} from '../lib/liveness';
import { JPEG_QUALITY } from './WebcamCapture';
import { useFaceLandmarker } from '../hooks/useFaceLandmarker';

const VIDEO_CONSTRAINTS = {
  width: 640,
  height: 480,
  facingMode: 'user',
};

async function videoFrameToJpeg(video) {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengambil frame dari kamera'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

export default function LivenessCapture({
  onComplete,
  disabled = false,
  className,
  startLabel = 'Mulai verifikasi liveness',
  fullWidth = false,
}) {
  const webcamRef = useRef(null);
  const sessionRef = useRef(createLivenessSession(LIVENESS_CHALLENGES));
  const runningRef = useRef(false);

  const { landmarker, loading: modelLoading, error: modelError } = useFaceLandmarker();
  const [active, setActive] = useState(false);
  const [challengeIndex, setChallengeIndex] = useState(0);
  const [faceDetected, setFaceDetected] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const reset = useCallback(() => {
    sessionRef.current = createLivenessSession(LIVENESS_CHALLENGES);
    runningRef.current = false;
    setActive(false);
    setChallengeIndex(0);
    setFaceDetected(false);
    setSubmitting(false);
    setError('');
    setDone(false);
  }, []);

  const finishLiveness = useCallback(async () => {
    if (runningRef.current) {
      return;
    }
    runningRef.current = true;
    setSubmitting(true);
    setDone(true);

    try {
      const video = webcamRef.current?.video;
      if (!video) {
        throw new Error('Kamera tidak tersedia');
      }
      const blob = await videoFrameToJpeg(video);
      await onComplete(blob);
    } catch (err) {
      setError(err.message || 'Verifikasi gagal');
      reset();
    } finally {
      setSubmitting(false);
    }
  }, [onComplete, reset]);

  useEffect(() => {
    if (!active || !landmarker || done) {
      return undefined;
    }

    let frameId;
    const tick = () => {
      const video = webcamRef.current?.video;
      if (!video || video.readyState < 2) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      const results = landmarker.detectForVideo(video, performance.now());
      const outcome = processLivenessFrame(sessionRef.current, results);
      sessionRef.current = outcome.session;
      setFaceDetected(outcome.faceDetected);
      setChallengeIndex(outcome.session.challengeIndex);

      if (outcome.allDone) {
        finishLiveness();
        return;
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [active, landmarker, done, finishLiveness]);

  const start = () => {
    setError('');
    sessionRef.current = createLivenessSession(LIVENESS_CHALLENGES);
    runningRef.current = false;
    setChallengeIndex(0);
    setFaceDetected(false);
    setDone(false);
    setActive(true);
  };

  const currentChallenge = LIVENESS_CHALLENGES[challengeIndex];
  const modelReady = !modelLoading && !modelError;

  return (
    <div className={cn('space-y-4', className)}>
      <div className="overflow-hidden rounded-lg border border-border bg-black">
        <Webcam
          ref={webcamRef}
          audio={false}
          videoConstraints={VIDEO_CONSTRAINTS}
          className={cn('w-full', !fullWidth && 'max-w-xl')}
        />
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
        <p className="text-sm font-medium">Verifikasi wajah hidup (anti-foto)</p>
        <p className="text-xs text-muted-foreground">
          Ikuti instruksi secara berurutan. Foto statis atau layar ponsel tidak dapat digunakan.
        </p>
        <ol className="space-y-2">
          {LIVENESS_CHALLENGES.map((challenge, index) => {
            const completed = index < challengeIndex;
            const current = index === challengeIndex && active && !done;
            return (
              <li
                key={challenge.id}
                className={cn(
                  'flex items-center gap-2 text-sm',
                  completed && 'text-success',
                  current && 'font-medium text-foreground',
                  !completed && !current && 'text-muted-foreground',
                )}
              >
                {completed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : current ? (
                  <ScanFace className="h-4 w-4 shrink-0 animate-pulse" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0" />
                )}
                {challenge.instruction}
              </li>
            );
          })}
        </ol>
        {active && currentChallenge && !done && (
          <p className="text-sm text-primary">Sekarang: {currentChallenge.instruction}</p>
        )}
        {active && !faceDetected && !done && (
          <p className="text-xs text-amber-600">Posisikan wajah di depan kamera</p>
        )}
        {done && submitting && (
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Liveness berhasil — memproses...
          </p>
        )}
      </div>

      {!active && (
        <Button
          type="button"
          onClick={start}
          disabled={disabled || submitting || !modelReady}
        >
          {modelLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Memuat model...
            </>
          ) : (
            <>
              <Video className="h-4 w-4" />
              {startLabel}
            </>
          )}
        </Button>
      )}

      {active && !done && (
        <Button type="button" variant="outline" onClick={reset} disabled={submitting}>
          Ulangi
        </Button>
      )}

      {(error || modelError) && (
        <p className="text-sm text-destructive">{error || modelError}</p>
      )}
    </div>
  );
}
