import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Loader2, ScanFace, UserX } from 'lucide-react';
import { Badge } from './ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { cn } from '../lib/utils';
import {
  ENROLL_LIVENESS_CHALLENGES,
  VERIFY_LIVENESS_CHALLENGES,
  createLivenessSession,
  getCenterFaceProgress,
  processLivenessFrame,
} from '../lib/liveness';
import { clearFaceOverlay, drawFaceOverlay, syncOverlayCanvas } from '../lib/faceOverlay';
import { JPEG_QUALITY } from './WebcamCapture';
import { useFaceLandmarker } from '../hooks/useFaceLandmarker';
import { fetchHealth } from '../services/api';

const VIDEO_CONSTRAINTS = {
  width: 640,
  height: 480,
  facingMode: 'user',
};

const CAPTURE_DELAY_MS = 400;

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

function HeadTurnGuide({ challengeId, visible, centerProgress }) {
  if (!visible) {
    return null;
  }

  if (challengeId === 'centerFace') {
    const { centeredNow, progress, required } = centerProgress ?? {
      centeredNow: false,
      progress: 0,
      required: 5,
    };
    const ringPercent = Math.min(100, Math.round((progress / required) * 100));

    return (
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className={cn(
            'flex h-52 w-52 flex-col items-center justify-center gap-2 rounded-full border-2 transition-colors',
            centeredNow ? 'border-emerald-300' : 'border-amber-300/90',
          )}
          style={{
            background: `conic-gradient(${centeredNow ? 'rgba(52,211,153,0.25)' : 'rgba(251,191,36,0.2)'} ${ringPercent}%, transparent ${ringPercent}%)`,
          }}
        >
          <span className="text-xs font-medium text-white">Hadapkan lurus</span>
          <span className="text-[11px] text-white/90">
            Tahan lurus… {progress}/{required}
          </span>
        </div>
      </div>
    );
  }

  if (challengeId !== 'turnLeft' && challengeId !== 'turnRight') {
    return null;
  }

  const isLeft = challengeId === 'turnLeft';

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div
        className={cn(
          'flex h-52 w-52 items-center justify-center rounded-full border-2 border-dashed',
          isLeft ? 'border-cyan-300/80' : 'border-cyan-300/80',
        )}
      >
        <div className="flex flex-col items-center gap-2 text-white">
          {isLeft ? (
            <ArrowLeft className="h-10 w-10 animate-pulse" />
          ) : (
            <ArrowRight className="h-10 w-10 animate-pulse" />
          )}
          <span className="text-xs font-medium">
            {isLeft ? 'Putar ke kiri' : 'Putar ke kanan'}
          </span>
        </div>
      </div>
    </div>
  );
}

function VerifyResultModal({ open, result, onOpenChange, matchThreshold }) {
  const matched = result?.matched;
  const score = result?.confidence_score ?? 0;
  const belowThreshold =
    result?.face_detected && !matched && matchThreshold != null && score < matchThreshold;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {matched ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-success">
                <CheckCircle2 className="h-6 w-6" />
                Identitas terdeteksi
              </DialogTitle>
              <DialogDescription>Kehadiran berhasil dicatat</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-2xl font-semibold">{result.employee_name}</p>
              {result.employee_code && (
                <p className="font-mono text-muted-foreground">{result.employee_code}</p>
              )}
              <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                <span>
                  Confidence:{' '}
                  <span className="font-mono text-foreground">
                    {result.confidence_score?.toFixed(4)}
                  </span>
                </span>
                <span>·</span>
                <span>{result.processing_time_ms} ms</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <UserX className="h-6 w-6" />
                Wajah tidak dikenali
              </DialogTitle>
              <DialogDescription>
                {result?.face_detected
                  ? 'Wajah terdeteksi tetapi tidak cocok dengan data terdaftar'
                  : 'Wajah tidak terdeteksi pada frame verifikasi'}
              </DialogDescription>
            </DialogHeader>
            {result?.face_detected && (
              <div className="space-y-2 text-sm">
                <p className="text-muted-foreground">
                  Skor kemiripan:{' '}
                  <span className="font-mono text-foreground">{score.toFixed(4)}</span>
                  {matchThreshold != null && (
                    <>
                      {' '}
                      / ambang <span className="font-mono">{matchThreshold.toFixed(2)}</span>
                    </>
                  )}
                </p>
                {belowThreshold && (
                  <p className="text-muted-foreground">
                    Wajah terdeteksi tetapi skor di bawah ambang. Hadapkan wajah lurus ke kamera
                    dan coba re-enroll jika masalah berlanjut.
                  </p>
                )}
              </div>
            )}
            {result?.error && <p className="text-sm text-destructive">{result.error}</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EnrollResultModal({ open, result, onOpenChange }) {
  const success = result?.success;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {success ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-success">
                <CheckCircle2 className="h-6 w-6" />
                Wajah berhasil didaftarkan
              </DialogTitle>
              <DialogDescription>{result.message}</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-2">
              {result.name && <p className="text-2xl font-semibold">{result.name}</p>}
              {result.code && <p className="font-mono text-muted-foreground">{result.code}</p>}
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <UserX className="h-6 w-6" />
                Pendaftaran gagal
              </DialogTitle>
              <DialogDescription>{result?.error || 'Terjadi kesalahan saat mendaftarkan wajah'}</DialogDescription>
            </DialogHeader>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function LiveFaceScanner({
  mode = 'verify',
  challenges,
  onComplete,
  disabled = false,
  className,
  panelTitle,
}) {
  const challengeList = useMemo(
    () => challenges ?? (mode === 'enroll' ? ENROLL_LIVENESS_CHALLENGES : VERIFY_LIVENESS_CHALLENGES),
    [challenges, mode],
  );

  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const sessionRef = useRef(createLivenessSession(challengeList));
  const processingRef = useRef(false);
  const pendingCaptureRef = useRef(false);
  const overlayToneRef = useRef('active');

  const { landmarker, loading: modelLoading, error: modelError } = useFaceLandmarker();
  const [active, setActive] = useState(false);
  const [challengeIndex, setChallengeIndex] = useState(0);
  const [faceDetected, setFaceDetected] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [matchThreshold, setMatchThreshold] = useState(null);
  const [statusText, setStatusText] = useState('Memuat model deteksi wajah...');
  const [centerProgress, setCenterProgress] = useState(null);

  useEffect(() => {
    fetchHealth()
      .then((health) => setMatchThreshold(health.match_threshold))
      .catch(() => setMatchThreshold(null));
  }, []);

  const resetSession = useCallback(() => {
    sessionRef.current = createLivenessSession(challengeList);
    processingRef.current = false;
    pendingCaptureRef.current = false;
    overlayToneRef.current = 'active';
    setProcessing(false);
    setChallengeIndex(0);
    setFaceDetected(false);
    setCenterProgress(null);
    setStatusText('Hadapkan wajah lurus ke kamera');
  }, [challengeList]);

  const handleModalChange = useCallback(
    (open) => {
      setModalOpen(open);
      if (!open) {
        setResult(null);
        resetSession();
        setStatusText('Hadapkan wajah lurus ke kamera');
      }
    },
    [resetSession],
  );

  const finishLiveness = useCallback(async () => {
    if (processingRef.current || disabled) {
      return;
    }
    processingRef.current = true;
    setProcessing(true);
    overlayToneRef.current = 'verifying';
    setStatusText(mode === 'enroll' ? 'Menyimpan wajah...' : 'Memverifikasi identitas...');

    try {
      const video = webcamRef.current?.video;
      if (!video) {
        throw new Error('Kamera tidak tersedia');
      }
      const blob = await videoFrameToJpeg(video);
      const outcome = await onComplete(blob);
      setResult(outcome);

      if (mode === 'verify') {
        overlayToneRef.current = outcome.matched ? 'matched' : 'rejected';
        setStatusText(outcome.matched ? 'Identitas cocok' : 'Identitas tidak dikenali');
      } else {
        overlayToneRef.current = outcome.success ? 'matched' : 'rejected';
        setStatusText(outcome.success ? 'Pendaftaran berhasil' : 'Pendaftaran gagal');
      }
      setModalOpen(true);
    } catch (err) {
      const failure =
        mode === 'verify'
          ? {
              matched: false,
              confidence_score: 0,
              processing_time_ms: 0,
              face_detected: false,
              error: err.message,
            }
          : { success: false, error: err.message };
      setResult(failure);
      overlayToneRef.current = 'rejected';
      setModalOpen(true);
      setStatusText(mode === 'enroll' ? 'Pendaftaran gagal' : 'Verifikasi gagal');
    }
  }, [disabled, mode, onComplete]);

  useEffect(() => {
    resetSession();
  }, [challengeList, resetSession]);

  useEffect(() => {
    if (landmarker && !modelError && !disabled) {
      setActive(true);
      setStatusText('Hadapkan wajah lurus ke kamera');
    }
  }, [landmarker, modelError, disabled]);

  useEffect(() => {
    if (!active || !landmarker || modalOpen) {
      return undefined;
    }

    let frameId;
    let captureTimer;
    const tick = () => {
      const video = webcamRef.current?.video;
      const canvas = canvasRef.current;
      if (!video || video.readyState < 2) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      if (!syncOverlayCanvas(canvas, video)) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      const detection = landmarker.detectForVideo(video, performance.now());

      if (detection.faceLandmarks?.length) {
        drawFaceOverlay(canvas, detection.faceLandmarks, overlayToneRef.current);
        setFaceDetected(true);

        if (!processingRef.current) {
          const outcome = processLivenessFrame(sessionRef.current, detection);
          sessionRef.current = outcome.session;
          setChallengeIndex(outcome.session.challengeIndex);

          const activeChallengeId =
            challengeList[outcome.session.challengeIndex]?.id ??
            challengeList[challengeList.length - 1]?.id;
          if (activeChallengeId === 'centerFace') {
            const progress = getCenterFaceProgress(outcome.session.centerFace);
            setCenterProgress(progress);
            if (progress.progress > 0) {
              setStatusText(`Tahan lurus… ${progress.progress}/${progress.required}`);
            }
          } else {
            setCenterProgress(null);
          }

          if (outcome.allDone && !pendingCaptureRef.current) {
            pendingCaptureRef.current = true;
            setStatusText('Tahan posisi wajah lurus...');
            captureTimer = window.setTimeout(() => {
              finishLiveness();
            }, CAPTURE_DELAY_MS);
            return;
          }
        }
      } else {
        clearFaceOverlay(canvas);
        setFaceDetected(false);
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameId);
      if (captureTimer) {
        window.clearTimeout(captureTimer);
      }
    };
  }, [active, landmarker, modalOpen, finishLiveness, challengeList]);

  const currentChallenge = challengeList[challengeIndex];
  const title = panelTitle ?? (mode === 'enroll' ? 'Pendaftaran wajah hidup' : 'Verifikasi wajah hidup');

  return (
    <div className={cn('space-y-4', className)}>
      <div className="relative overflow-hidden rounded-lg border border-border bg-black">
        <Webcam
          ref={webcamRef}
          audio={false}
          videoConstraints={VIDEO_CONSTRAINTS}
          className="w-full"
        />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
        <HeadTurnGuide
          challengeId={currentChallenge?.id}
          visible={faceDetected && !processing && !modalOpen}
          centerProgress={centerProgress}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent p-3">
          <p className="text-sm font-medium text-white">{statusText}</p>
          {modelLoading && (
            <p className="flex items-center gap-2 text-xs text-white/80">
              <Loader2 className="h-3 w-3 animate-spin" />
              Memuat model...
            </p>
          )}
        </div>
        {!faceDetected && active && !modelLoading && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3">
            <p className="text-xs text-amber-300">Posisikan wajah di depan kamera</p>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">{title}</p>
          <Badge variant={faceDetected ? 'success' : 'secondary'}>
            {faceDetected ? 'Wajah terdeteksi' : 'Menunggu wajah'}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          {mode === 'enroll'
            ? 'Seperti Face ID: ikuti gerakan wajah sambil garis deteksi mengikuti wajah Anda'
            : 'Garis wajah muncul otomatis — ikuti instruksi putar kepala seperti Face ID'}
        </p>
        <ol className="space-y-2">
          {challengeList.map((challenge, index) => {
            const completed = index < challengeIndex;
            const current = index === challengeIndex && !modalOpen && !processing;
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
        {currentChallenge && faceDetected && !modalOpen && (
          <p className="text-sm text-primary">Sekarang: {currentChallenge.instruction}</p>
        )}
        {currentChallenge?.id === 'centerFace' && faceDetected && !modalOpen && (
          <p className="text-xs text-muted-foreground">
            Putar wajah kembali ke tengah — tahan lurus sebentar
          </p>
        )}
      </div>

      {modelError && <p className="text-sm text-destructive">{modelError}</p>}

      {mode === 'verify' ? (
        <VerifyResultModal
          open={modalOpen}
          result={result}
          onOpenChange={handleModalChange}
          matchThreshold={matchThreshold}
        />
      ) : (
        <EnrollResultModal open={modalOpen} result={result} onOpenChange={handleModalChange} />
      )}
    </div>
  );
}
