/**
 * Backtest utilities for MATCH_THRESHOLD tuning.
 * Labels: genuine (should match expected employee) | impostor (should not match).
 */

export function isMatchAtThreshold(confidenceScore, threshold) {
  return confidenceScore >= threshold;
}

export function evaluateCase(testCase, verifyResult, threshold) {
  const score = verifyResult.confidence_score ?? 0;
  const matchedAtThreshold = isMatchAtThreshold(score, threshold);
  const faceOk = verifyResult.face_detected !== false;

  if (!faceOk) {
    return {
      ...testCase,
      score,
      passed: false,
      reason: verifyResult.error || 'No face detected',
      matchedAtThreshold,
      actualEmployeeId: verifyResult.employee_id ?? null,
    };
  }

  if (testCase.label === 'genuine') {
    const idMatch =
      testCase.expectedEmployeeId != null
        ? verifyResult.employee_id === testCase.expectedEmployeeId
        : testCase.expectedEmployeeCode
          ? verifyResult.employee_code === testCase.expectedEmployeeCode
          : verifyResult.matched;
    const passed = matchedAtThreshold && idMatch;
    return {
      ...testCase,
      score,
      passed,
      reason: passed
        ? 'Correct match'
        : matchedAtThreshold
          ? `Wrong identity (got ${verifyResult.employee_code || verifyResult.employee_id})`
          : 'Below threshold (false reject)',
      matchedAtThreshold,
      actualEmployeeId: verifyResult.employee_id ?? null,
    };
  }

  // impostor
  const passed = !matchedAtThreshold;
  return {
    ...testCase,
    score,
    passed,
    reason: passed
      ? 'Correctly rejected'
      : `False accept (${verifyResult.employee_name || verifyResult.employee_id}, score ${score.toFixed(4)})`,
    matchedAtThreshold,
    actualEmployeeId: verifyResult.employee_id ?? null,
  };
}

export function summarizeBacktest(results, threshold) {
  const genuine = results.filter((r) => r.label === 'genuine');
  const impostor = results.filter((r) => r.label === 'impostor');

  const genuinePass = genuine.filter((r) => r.passed).length;
  const impostorPass = impostor.filter((r) => r.passed).length;

  const tpr = genuine.length ? genuinePass / genuine.length : 0;
  const tnr = impostor.length ? impostorPass / impostor.length : 0;
  const accuracy = results.length
    ? results.filter((r) => r.passed).length / results.length
    : 0;

  const scores = results.map((r) => r.score).filter((s) => typeof s === 'number');
  const minScore = scores.length ? Math.min(...scores) : 0;
  const maxScore = scores.length ? Math.max(...scores) : 0;
  const avgScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  return {
    threshold,
    total: results.length,
    genuineTotal: genuine.length,
    impostorTotal: impostor.length,
    truePositiveRate: tpr,
    trueNegativeRate: tnr,
    accuracy,
    minScore,
    maxScore,
    avgScore,
  };
}

export function suggestThreshold(results) {
  const genuineScores = results.filter((r) => r.label === 'genuine').map((r) => r.score);
  const impostorScores = results.filter((r) => r.label === 'impostor').map((r) => r.score);

  if (!genuineScores.length || !impostorScores.length) {
    return null;
  }

  const minGenuine = Math.min(...genuineScores);
  const maxImpostor = Math.max(...impostorScores);

  if (minGenuine <= maxImpostor) {
    return {
      suggested: (minGenuine + maxImpostor) / 2,
      note: 'Score overlap between genuine and impostor — consider better enrollment photos.',
    };
  }

  return {
    suggested: (minGenuine + maxImpostor) / 2,
    note: 'Midpoint between worst genuine and best impostor scores.',
  };
}
