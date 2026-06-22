import { DrawingUtils, FaceLandmarker } from '@mediapipe/tasks-vision';

export function syncOverlayCanvas(canvas, video) {
  if (!canvas || !video) {
    return false;
  }
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    return false;
  }
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return true;
}

export function drawFaceOverlay(canvas, landmarks, tone = 'active') {
  if (!canvas || !landmarks?.length) {
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const colors = {
    active: '#22d3ee',
    verifying: '#facc15',
    matched: '#4ade80',
    rejected: '#f87171',
  };
  const color = colors[tone] ?? colors.active;
  const drawingUtils = new DrawingUtils(ctx);

  for (const face of landmarks) {
    drawingUtils.drawConnectors(face, FaceLandmarker.FACE_LANDMARKS_TESSELATION, {
      color: `${color}55`,
      lineWidth: 1,
    });
    drawingUtils.drawConnectors(face, FaceLandmarker.FACE_LANDMARKS_CONTOURS, {
      color,
      lineWidth: 2,
    });
    drawingUtils.drawConnectors(face, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, {
      color,
      lineWidth: 2,
    });
  }
}

export function clearFaceOverlay(canvas) {
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}
