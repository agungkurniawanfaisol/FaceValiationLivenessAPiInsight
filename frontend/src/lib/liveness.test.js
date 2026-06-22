import { describe, expect, it } from 'vitest';
import {
  accumulateNeutralYaw,
  createLivenessSession,
  getBlendshapeScore,
  getCenterFaceProgress,
  mockBlendshapes,
  processLivenessFrame,
  updateBlink,
  updateMouth,
  updateNod,
  updateTurn,
  updateCenterFace,
} from './liveness';

describe('getBlendshapeScore', () => {
  it('returns score for named blendshape', () => {
    const shapes = mockBlendshapes({ eyeBlinkLeft: 0.8 });
    expect(getBlendshapeScore(shapes, 'eyeBlinkLeft')).toBe(0.8);
  });

  it('returns 0 when missing', () => {
    expect(getBlendshapeScore(null, 'eyeBlinkLeft')).toBe(0);
  });
});

describe('updateBlink', () => {
  it('completes after close then open', () => {
    let state = { phase: 'open', sawBlink: false };
    const closed = updateBlink(state, mockBlendshapes({ eyeBlinkLeft: 0.7 }));
    expect(closed.completed).toBe(false);
    expect(closed.state.phase).toBe('closed');

    const opened = updateBlink(closed.state, mockBlendshapes({ eyeBlinkLeft: 0.1 }));
    expect(opened.completed).toBe(true);
  });
});

describe('updateMouth', () => {
  it('completes after sustained open mouth', () => {
    let state = { consecutiveOpen: 0 };
    for (let i = 0; i < 3; i += 1) {
      const step = updateMouth(state, mockBlendshapes({ jawOpen: 0.6 }));
      state = step.state;
      expect(step.completed).toBe(false);
    }
    const done = updateMouth(state, mockBlendshapes({ jawOpen: 0.6 }));
    expect(done.completed).toBe(true);
  });
});

function matrixForPitch(deg) {
  const rad = (deg * Math.PI) / 180;
  const m = new Array(16).fill(0);
  m[0] = 1;
  m[5] = 1;
  m[10] = Math.cos(rad);
  m[8] = -Math.sin(rad);
  return m;
}

function mockLandmarksForNod(chinYOffset) {
  const landmarks = Array.from({ length: 153 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  landmarks[1] = { x: 0.5, y: 0.45, z: 0 };
  landmarks[152] = { x: 0.5, y: 0.45 + chinYOffset, z: 0 };
  return [landmarks];
}

describe('updateNod', () => {
  it('completes after baseline, deviation, and return using landmarks', () => {
    let state = { phase: 'baseline', baseline: 0, samples: 0, sum: 0, sawDown: false, mode: 'landmark' };
    const rest = mockLandmarksForNod(0.1);
    while (state.phase === 'baseline') {
      const step = updateNod(state, null, rest);
      state = step.state;
    }
    expect(state.phase).toBe('move');

    const down = updateNod(state, null, mockLandmarksForNod(0.12));
    expect(down.state.sawDown).toBe(true);

    const back = updateNod(down.state, null, mockLandmarksForNod(0.1));
    expect(back.completed).toBe(true);
  });

  it('completes with matrix pitch fallback', () => {
    let state = { phase: 'baseline', baseline: 0, samples: 0, sum: 0, sawDown: false, mode: 'matrix' };
    while (state.phase === 'baseline') {
      const step = updateNod(state, matrixForPitch(0), null);
      state = step.state;
    }

    const down = updateNod(state, matrixForPitch(8), null);
    expect(down.state.sawDown).toBe(true);

    const back = updateNod(down.state, matrixForPitch(1), null);
    expect(back.completed).toBe(true);
  });
});

function mockLandmarksForYaw(noseX) {
  const landmarks = Array.from({ length: 456 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  landmarks[1] = { x: noseX, y: 0.5, z: 0 };
  landmarks[234] = { x: 0.35, y: 0.5, z: 0 };
  landmarks[454] = { x: 0.65, y: 0.5, z: 0 };
  return [landmarks];
}

describe('updateTurn', () => {
  it('completes left turn when nose shifts right in frame', () => {
    let state = {
      phase: 'baseline',
      baseline: 0,
      samples: 0,
      sum: 0,
      sawDown: false,
      mode: 'landmark',
      direction: 'left',
    };
    const center = mockLandmarksForYaw(0.5);
    while (state.phase === 'baseline') {
      const step = updateTurn(state, null, center, 'left');
      state = step.state;
    }

    const turned = updateTurn(state, null, mockLandmarksForYaw(0.58), 'left');
    expect(turned.completed).toBe(true);
  });

  it('completes right turn when nose shifts left in frame', () => {
    let state = {
      phase: 'baseline',
      baseline: 0,
      samples: 0,
      sum: 0,
      sawDown: false,
      mode: 'landmark',
      direction: 'right',
    };
    const center = mockLandmarksForYaw(0.5);
    while (state.phase === 'baseline') {
      const step = updateTurn(state, null, center, 'right');
      state = step.state;
    }

    const turned = updateTurn(state, null, mockLandmarksForYaw(0.42), 'right');
    expect(turned.completed).toBe(true);
  });
});

describe('updateCenterFace', () => {
  it('completes when yaw is near neutral for enough frames in rolling window', () => {
    const centered = mockLandmarksForYaw(0.5);
    let state = { recentFrames: [] };
    let completed = false;

    for (let i = 0; i < 8; i += 1) {
      const step = updateCenterFace(state, null, centered);
      state = step.state;
      completed = step.completed;
    }

    expect(completed).toBe(true);
    expect(getCenterFaceProgress(state).progress).toBeGreaterThanOrEqual(5);
  });

  it('does not complete while head remains turned', () => {
    const turned = mockLandmarksForYaw(0.62);
    let state = { recentFrames: [] };

    for (let i = 0; i < 8; i += 1) {
      const step = updateCenterFace(state, null, turned);
      state = step.state;
      expect(step.completed).toBe(false);
    }
  });

  it('completes post-turn recovery when face returns to center', () => {
    const turnedRight = mockLandmarksForYaw(0.42);
    const recovering = mockLandmarksForYaw(0.48);
    const centered = mockLandmarksForYaw(0.5);
    let state = { recentFrames: [] };

    for (let i = 0; i < 3; i += 1) {
      state = updateCenterFace(state, null, turnedRight).state;
    }
    for (let i = 0; i < 2; i += 1) {
      state = updateCenterFace(state, null, recovering).state;
    }

    let completed = false;
    for (let i = 0; i < 8; i += 1) {
      const step = updateCenterFace(state, null, centered);
      state = step.state;
      completed = step.completed;
    }

    expect(completed).toBe(true);
  });

  it('completes with high matrix pitch when yaw is neutral', () => {
    const centered = mockLandmarksForYaw(0.5);
    const steepPitch = matrixForPitch(20);
    let state = { recentFrames: [] };
    let completed = false;

    for (let i = 0; i < 8; i += 1) {
      const step = updateCenterFace(state, steepPitch, centered);
      state = step.state;
      completed = step.completed;
    }

    expect(completed).toBe(true);
  });

  it('completes with rolling window despite one jitter frame', () => {
    const centered = mockLandmarksForYaw(0.5);
    const jitter = mockLandmarksForYaw(0.62);
    const pattern = [centered, centered, centered, jitter, centered, centered, centered, centered];
    let state = { recentFrames: [] };
    let completed = false;

    for (const landmarks of pattern) {
      const step = updateCenterFace(state, null, landmarks);
      state = step.state;
      completed = step.completed;
    }

    expect(completed).toBe(true);
  });

  it('uses session neutral yaw when provided', () => {
    const userNeutral = mockLandmarksForYaw(0.512);
    let state = { recentFrames: [] };
    let completed = false;

    for (let i = 0; i < 8; i += 1) {
      const step = updateCenterFace(state, null, userNeutral, 0.08);
      state = step.state;
      completed = step.completed;
    }

    expect(completed).toBe(true);
  });
});

describe('accumulateNeutralYaw', () => {
  it('stores average yaw from early frontal frames', () => {
    let session = createLivenessSession();
    const landmarks = mockLandmarksForYaw(0.512);

    for (let i = 0; i < 10; i += 1) {
      session = accumulateNeutralYaw(session, null, landmarks);
    }

    expect(session.neutralYaw).toBeCloseTo(0.08, 2);
  });
});

describe('processLivenessFrame', () => {
  it('advances through challenges in order', () => {
    let session = createLivenessSession();
    const landmarks = [[{ x: 0.5, y: 0.5, z: 0 }, { x: 0.5, y: 0.3, z: 0 }, { x: 0.5, y: 0.7, z: 0 }]];

    const blinkClose = processLivenessFrame(session, {
      faceBlendshapes: mockBlendshapes({ eyeBlinkLeft: 0.8 }),
      faceLandmarks: landmarks,
    });
    session = blinkClose.session;
    const blinkOpen = processLivenessFrame(session, {
      faceBlendshapes: mockBlendshapes({ eyeBlinkLeft: 0.1 }),
      faceLandmarks: landmarks,
    });
    expect(blinkOpen.challengeCompleted).toBe(true);
    expect(blinkOpen.session.challengeIndex).toBe(1);
  });
});
