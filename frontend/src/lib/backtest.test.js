import { describe, expect, it } from 'vitest';
import {
  evaluateCase,
  isMatchAtThreshold,
  suggestThreshold,
  summarizeBacktest,
} from './backtest';

describe('isMatchAtThreshold', () => {
  it('returns true when score meets threshold', () => {
    expect(isMatchAtThreshold(0.6, 0.5)).toBe(true);
    expect(isMatchAtThreshold(0.5, 0.5)).toBe(true);
  });

  it('returns false when score below threshold', () => {
    expect(isMatchAtThreshold(0.49, 0.5)).toBe(false);
  });
});

describe('evaluateCase', () => {
  const baseVerify = {
    matched: true,
    employee_id: 1,
    employee_code: 'EMP001',
    employee_name: 'Jane',
    confidence_score: 0.72,
    face_detected: true,
  };

  it('passes genuine case with matching code', () => {
    const result = evaluateCase(
      { id: '1', label: 'genuine', expectedEmployeeCode: 'EMP001' },
      baseVerify,
      0.5,
    );
    expect(result.passed).toBe(true);
  });

  it('fails impostor when score above threshold', () => {
    const result = evaluateCase({ id: '2', label: 'impostor' }, baseVerify, 0.5);
    expect(result.passed).toBe(false);
  });

  it('passes impostor when score below threshold', () => {
    const result = evaluateCase(
      { id: '3', label: 'impostor' },
      { ...baseVerify, confidence_score: 0.3, matched: false, employee_id: null },
      0.5,
    );
    expect(result.passed).toBe(true);
  });

  it('fails when no face detected', () => {
    const result = evaluateCase(
      { id: '4', label: 'genuine' },
      { confidence_score: 0, face_detected: false, error: 'No face' },
      0.5,
    );
    expect(result.passed).toBe(false);
    expect(result.reason).toContain('No face');
  });
});

describe('summarizeBacktest', () => {
  it('computes accuracy and rates', () => {
    const results = [
      { label: 'genuine', passed: true, score: 0.8 },
      { label: 'genuine', passed: false, score: 0.4 },
      { label: 'impostor', passed: true, score: 0.2 },
      { label: 'impostor', passed: false, score: 0.9 },
    ];
    const summary = summarizeBacktest(results, 0.5);
    expect(summary.total).toBe(4);
    expect(summary.truePositiveRate).toBe(0.5);
    expect(summary.trueNegativeRate).toBe(0.5);
    expect(summary.accuracy).toBe(0.5);
  });
});

describe('suggestThreshold', () => {
  it('suggests midpoint when scores separable', () => {
    const results = [
      { label: 'genuine', score: 0.7 },
      { label: 'impostor', score: 0.3 },
    ];
    const s = suggestThreshold(results);
    expect(s.suggested).toBeCloseTo(0.5);
  });

  it('returns null without both labels', () => {
    expect(suggestThreshold([{ label: 'genuine', score: 0.8 }])).toBeNull();
  });
});
