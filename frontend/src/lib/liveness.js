export const VERIFY_LIVENESS_CHALLENGES = [
  { id: 'blink', instruction: 'Kedipkan mata Anda' },
  { id: 'mouth', instruction: 'Buka mulut Anda' },
  { id: 'turnLeft', instruction: 'Putar kepala perlahan ke kiri' },
  { id: 'turnRight', instruction: 'Putar kepala perlahan ke kanan' },
  { id: 'centerFace', instruction: 'Hadapkan wajah lurus ke kamera' },
];

export const ENROLL_LIVENESS_CHALLENGES = [
  { id: 'blink', instruction: 'Kedipkan mata Anda' },
  { id: 'mouth', instruction: 'Buka mulut Anda' },
  { id: 'turnLeft', instruction: 'Putar kepala perlahan ke kiri' },
  { id: 'turnRight', instruction: 'Putar kepala perlahan ke kanan' },
  { id: 'nod', instruction: 'Anggukkan kepala pelan ke bawah, lalu angkat lagi' },
  { id: 'centerFace', instruction: 'Hadapkan wajah lurus ke kamera' },
];

/** @deprecated use VERIFY_LIVENESS_CHALLENGES */
export const LIVENESS_CHALLENGES = VERIFY_LIVENESS_CHALLENGES;

const BLINK_CLOSE_THRESHOLD = 0.5;
const BLINK_OPEN_THRESHOLD = 0.35;
const MOUTH_OPEN_THRESHOLD = 0.35;
const MOUTH_OPEN_FRAMES = 4;
const BASELINE_FRAMES = 5;
const NOD_MOVE_DELTA = 0.008;
const NOD_RETURN_DELTA = 0.006;
const NOD_MATRIX_DELTA_DEG = 5;
const NOD_MATRIX_RETURN_DEG = 8;
const TURN_LANDMARK_DELTA = 0.16;
const TURN_MATRIX_DELTA_DEG = 8;
const CENTER_YAW_LANDMARK_ABS = 0.30;
const CENTER_YAW_MATRIX_DEG = 18;
const CENTER_YAW_NEUTRAL_DELTA = 0.18;
const CENTER_YAW_NEUTRAL_MATRIX_DEG = 12;
const CENTER_WINDOW_SIZE = 8;
const CENTER_WINDOW_REQUIRED = 5;
const NEUTRAL_YAW_SAMPLES = 10;

export function getBlendshapeScore(blendshapes, name) {
  const categories = blendshapes?.[0]?.categories;
  if (!categories) {
    return 0;
  }
  const match = categories.find((c) => c.categoryName === name);
  return match?.score ?? 0;
}

export function extractPitchFromMatrix(matrixData) {
  if (!matrixData || matrixData.length < 16) {
    return null;
  }
  const m = matrixData;
  const sy = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
  if (sy < 1e-6) {
    return null;
  }
  const pitch = Math.atan2(-m[8], m[10]);
  return pitch * (180 / Math.PI);
}

export function extractYawFromMatrix(matrixData) {
  if (!matrixData || matrixData.length < 16) {
    return null;
  }
  const m = matrixData;
  const yaw = Math.atan2(m[1], m[0]);
  return yaw * (180 / Math.PI);
}

export function pitchFromLandmarks(landmarks) {
  if (!landmarks?.[0] || landmarks[0].length < 153) {
    return 0;
  }
  const lm = landmarks[0];
  const chin = lm[152];
  const forehead = lm[10];
  if (!chin || !forehead) {
    return 0;
  }
  const dy = chin.y - forehead.y;
  const dx = chin.x - forehead.x;
  return Math.atan2(dy, Math.abs(dx) + 0.001) * (180 / Math.PI);
}

export function yawSignalFromLandmarks(landmarks) {
  if (!landmarks?.[0] || landmarks[0].length < 455) {
    return null;
  }
  const lm = landmarks[0];
  const nose = lm[1];
  const left = lm[234];
  const right = lm[454];
  if (!nose || !left || !right) {
    return null;
  }
  const center = (left.x + right.x) / 2;
  const halfWidth = Math.abs(right.x - left.x) / 2;
  if (halfWidth < 0.001) {
    return 0;
  }
  return (nose.x - center) / halfWidth;
}

export function nodSignalFromLandmarks(landmarks) {
  if (!landmarks?.[0] || landmarks[0].length < 153) {
    return null;
  }
  const lm = landmarks[0];
  const nose = lm[1];
  const chin = lm[152];
  if (!nose || !chin) {
    return null;
  }
  return chin.y - nose.y;
}

export function getNodSignal(landmarks, matrixData) {
  const landmarkSignal = nodSignalFromLandmarks(landmarks);
  if (landmarkSignal !== null) {
    return { value: landmarkSignal, mode: 'landmark' };
  }
  const pitch = extractPitchFromMatrix(matrixData);
  if (pitch !== null) {
    return { value: pitch, mode: 'matrix' };
  }
  return { value: pitchFromLandmarks(landmarks), mode: 'landmark' };
}

export function getYawSignal(landmarks, matrixData) {
  const landmarkSignal = yawSignalFromLandmarks(landmarks);
  if (landmarkSignal !== null) {
    return { value: landmarkSignal, mode: 'landmark' };
  }
  const yaw = extractYawFromMatrix(matrixData);
  if (yaw !== null) {
    return { value: yaw, mode: 'matrix' };
  }
  return { value: 0, mode: 'landmark' };
}

function nodMoveThreshold(mode) {
  return mode === 'matrix' ? NOD_MATRIX_DELTA_DEG : NOD_MOVE_DELTA;
}

function nodReturnThreshold(mode) {
  return mode === 'matrix' ? NOD_MATRIX_RETURN_DEG : NOD_RETURN_DELTA;
}

function turnThreshold(mode) {
  return mode === 'matrix' ? TURN_MATRIX_DELTA_DEG : TURN_LANDMARK_DELTA;
}

function createTurnState(direction) {
  return {
    phase: 'baseline',
    baseline: 0,
    samples: 0,
    sum: 0,
    sawDown: false,
    mode: 'landmark',
    direction,
  };
}

function createNodState() {
  return {
    phase: 'baseline',
    baseline: 0,
    samples: 0,
    sum: 0,
    sawDown: false,
    mode: 'landmark',
  };
}

function createCenterFaceState() {
  return { recentFrames: [] };
}

export function createLivenessSession(challenges = VERIFY_LIVENESS_CHALLENGES) {
  return {
    challengeIndex: 0,
    challenges,
    blink: { phase: 'open', sawBlink: false },
    mouth: { consecutiveOpen: 0 },
    nod: createNodState(),
    turnLeft: createTurnState('left'),
    turnRight: createTurnState('right'),
    centerFace: createCenterFaceState(),
    neutralYaw: null,
    neutralYawSamples: 0,
    neutralYawSum: 0,
  };
}

export function accumulateNeutralYaw(session, matrixData, landmarks) {
  if (session.neutralYaw !== null || session.neutralYawSamples >= NEUTRAL_YAW_SAMPLES) {
    return session;
  }

  const { value: yaw } = getYawSignal(landmarks, matrixData);
  const neutralYawSamples = session.neutralYawSamples + 1;
  const neutralYawSum = session.neutralYawSum + yaw;

  if (neutralYawSamples >= NEUTRAL_YAW_SAMPLES) {
    return {
      ...session,
      neutralYaw: neutralYawSum / neutralYawSamples,
      neutralYawSamples,
      neutralYawSum,
    };
  }

  return { ...session, neutralYawSamples, neutralYawSum };
}

export function updateBlink(state, blendshapes) {
  const score = Math.max(
    getBlendshapeScore(blendshapes, 'eyeBlinkLeft'),
    getBlendshapeScore(blendshapes, 'eyeBlinkRight'),
  );

  if (state.phase === 'open') {
    if (score > BLINK_CLOSE_THRESHOLD) {
      return {
        state: { phase: 'closed', sawBlink: true },
        completed: false,
      };
    }
    return { state, completed: false };
  }

  if (score < BLINK_OPEN_THRESHOLD && state.sawBlink) {
    return {
      state: { phase: 'open', sawBlink: true },
      completed: true,
    };
  }

  return { state, completed: false };
}

export function updateMouth(state, blendshapes) {
  const jawOpen = getBlendshapeScore(blendshapes, 'jawOpen');
  const mouthOpen = getBlendshapeScore(blendshapes, 'mouthOpen');
  const score = Math.max(jawOpen, mouthOpen);
  const consecutiveOpen = score > MOUTH_OPEN_THRESHOLD ? state.consecutiveOpen + 1 : 0;

  return {
    state: { consecutiveOpen },
    completed: consecutiveOpen >= MOUTH_OPEN_FRAMES,
  };
}

export function updateNod(state, matrixData, landmarks) {
  const { value: signal, mode } = getNodSignal(landmarks, matrixData);
  const moveThreshold = nodMoveThreshold(mode);
  const returnThreshold = nodReturnThreshold(mode);

  if (state.phase === 'baseline') {
    const samples = state.samples + 1;
    const sum = state.sum + signal;
    if (samples < BASELINE_FRAMES) {
      return {
        state: { ...state, samples, sum, mode },
        completed: false,
      };
    }
    return {
      state: {
        phase: 'move',
        baseline: sum / samples,
        samples,
        sum,
        sawDown: false,
        mode,
      },
      completed: false,
    };
  }

  const delta = signal - state.baseline;
  if (!state.sawDown && Math.abs(delta) > moveThreshold) {
    return {
      state: { ...state, sawDown: true },
      completed: false,
    };
  }

  if (state.sawDown && Math.abs(signal - state.baseline) < returnThreshold) {
    return { state, completed: true };
  }

  return { state, completed: false };
}

export function updateTurn(state, matrixData, landmarks, direction) {
  const { value: signal, mode } = getYawSignal(landmarks, matrixData);
  const threshold = turnThreshold(mode);

  if (state.phase === 'baseline') {
    const samples = state.samples + 1;
    const sum = state.sum + signal;
    if (samples < BASELINE_FRAMES) {
      return {
        state: { ...state, samples, sum, mode, direction },
        completed: false,
      };
    }
    return {
      state: {
        phase: 'turn',
        baseline: sum / samples,
        samples,
        sum,
        sawDown: false,
        mode,
        direction,
      },
      completed: false,
    };
  }

  const delta = signal - state.baseline;
  const turned = direction === 'left' ? delta > threshold : delta < -threshold;
  if (turned) {
    return { state, completed: true };
  }

  return { state, completed: false };
}

function centerYawLimit(mode, neutralYaw) {
  if (neutralYaw !== null) {
    return mode === 'matrix' ? CENTER_YAW_NEUTRAL_MATRIX_DEG : CENTER_YAW_NEUTRAL_DELTA;
  }
  return mode === 'matrix' ? CENTER_YAW_MATRIX_DEG : CENTER_YAW_LANDMARK_ABS;
}

export function isYawCentered(yaw, yawMode, neutralYaw) {
  const limit = centerYawLimit(yawMode, neutralYaw);
  const reference = neutralYaw ?? 0;
  return Math.abs(yaw - reference) <= limit;
}

export function getCenterFaceProgress(
  state,
  required = CENTER_WINDOW_REQUIRED,
  total = CENTER_WINDOW_SIZE,
) {
  const progress = state.recentFrames.filter(Boolean).length;
  const centeredNow = state.recentFrames[state.recentFrames.length - 1] === true;
  return { centeredNow, progress, required, total };
}

export function updateCenterFace(state, matrixData, landmarks, neutralYaw = null) {
  const { value: yaw, mode: yawMode } = getYawSignal(landmarks, matrixData);
  const centered = isYawCentered(yaw, yawMode, neutralYaw);
  const recentFrames = [...state.recentFrames, centered].slice(-CENTER_WINDOW_SIZE);
  const centeredCount = recentFrames.filter(Boolean).length;

  return {
    state: { recentFrames },
    completed: centeredCount >= CENTER_WINDOW_REQUIRED,
  };
}

export function processLivenessFrame(session, results) {
  const blendshapes = results.faceBlendshapes;
  const landmarks = results.faceLandmarks;
  const matrix = results.facialTransformationMatrixes?.[0]?.data;
  const challenges = session.challenges ?? VERIFY_LIVENESS_CHALLENGES;

  if (!blendshapes?.length || !landmarks?.length) {
    return { session, challengeCompleted: false, allDone: false, faceDetected: false };
  }

  const challengeId = challenges[session.challengeIndex]?.id;
  if (!challengeId) {
    return { session, challengeCompleted: false, allDone: true, faceDetected: true };
  }

  if (challengeId === 'blink' || challengeId === 'mouth') {
    session = accumulateNeutralYaw(session, matrix, landmarks);
  }

  let outcome;
  if (challengeId === 'blink') {
    outcome = updateBlink(session.blink, blendshapes);
    session = { ...session, blink: outcome.state };
  } else if (challengeId === 'mouth') {
    outcome = updateMouth(session.mouth, blendshapes);
    session = { ...session, mouth: outcome.state };
  } else if (challengeId === 'turnLeft') {
    outcome = updateTurn(session.turnLeft, matrix, landmarks, 'left');
    session = { ...session, turnLeft: outcome.state };
  } else if (challengeId === 'turnRight') {
    outcome = updateTurn(session.turnRight, matrix, landmarks, 'right');
    session = { ...session, turnRight: outcome.state };
  } else if (challengeId === 'centerFace') {
    outcome = updateCenterFace(session.centerFace, matrix, landmarks, session.neutralYaw);
    session = { ...session, centerFace: outcome.state };
  } else if (challengeId === 'nod') {
    outcome = updateNod(session.nod, matrix, landmarks);
    session = { ...session, nod: outcome.state };
  } else {
    outcome = { state: session, completed: false };
  }

  if (outcome.completed) {
    session = {
      ...session,
      challengeIndex: session.challengeIndex + 1,
    };
  }

  const allDone = session.challengeIndex >= challenges.length;
  return {
    session,
    challengeCompleted: outcome.completed,
    allDone,
    faceDetected: true,
  };
}

export function mockBlendshapes(scores) {
  return [
    {
      categories: Object.entries(scores).map(([categoryName, score]) => ({
        categoryName,
        score,
      })),
    },
  ];
}
