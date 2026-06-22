import { describe, expect, it } from 'vitest';
import { clearFaceOverlay, drawFaceOverlay, syncOverlayCanvas } from './faceOverlay';

describe('faceOverlay', () => {
  it('syncs canvas to video dimensions', () => {
    const canvas = document.createElement('canvas');
    const video = document.createElement('video');
    Object.defineProperty(video, 'videoWidth', { value: 640 });
    Object.defineProperty(video, 'videoHeight', { value: 480 });

    expect(syncOverlayCanvas(canvas, video)).toBe(true);
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(480);
  });

  it('draws and clears without throwing', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const landmarks = [[{ x: 0.5, y: 0.5, z: 0 }]];

    expect(() => drawFaceOverlay(canvas, landmarks, 'active')).not.toThrow();
    expect(() => clearFaceOverlay(canvas)).not.toThrow();
  });
});
