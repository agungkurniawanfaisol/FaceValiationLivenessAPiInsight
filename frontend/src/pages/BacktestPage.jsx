import { useCallback, useState } from 'react';
import { Play, Upload } from 'lucide-react';
import { evaluateCase, summarizeBacktest, suggestThreshold } from '../lib/backtest';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { verifyAttendance } from '../services/api';

function formatPct(value) {
  return `${(value * 100).toFixed(1)}%`;
}

export default function BacktestPage() {
  const [cases, setCases] = useState([]);
  const [results, setResults] = useState([]);
  const [threshold, setThreshold] = useState('0.5');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = (event) => {
    const files = Array.from(event.target.files || []);
    const newCases = files.map((file, index) => ({
      id: `${Date.now()}-${index}`,
      fileName: file.name,
      file,
      label: 'genuine',
      expectedEmployeeCode: '',
    }));
    setCases((prev) => [...prev, ...newCases]);
    event.target.value = '';
  };

  const updateCase = (id, field, value) => {
    setCases((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
  };

  const removeCase = (id) => {
    setCases((prev) => prev.filter((c) => c.id !== id));
    setResults((prev) => prev.filter((r) => r.id !== id));
  };

  const runBacktest = useCallback(async () => {
    if (!cases.length) {
      setError('Add at least one test image');
      return;
    }

    const t = parseFloat(threshold);
    if (Number.isNaN(t) || t < 0 || t > 1) {
      setError('Threshold must be between 0 and 1');
      return;
    }

    setRunning(true);
    setError('');
    setResults([]);

    const collected = [];

    try {
      for (const testCase of cases) {
        const verifyResult = await verifyAttendance(testCase.file, 'backtest');
        const evaluated = evaluateCase(
          {
            id: testCase.id,
            fileName: testCase.fileName,
            label: testCase.label,
            expectedEmployeeCode: testCase.expectedEmployeeCode || undefined,
          },
          verifyResult,
          t,
        );
        collected.push(evaluated);
      }
      setResults(collected);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }, [cases, threshold]);

  const summary = results.length ? summarizeBacktest(results, parseFloat(threshold)) : null;
  const suggestion = results.length ? suggestThreshold(results) : null;

  return (
    <div className="space-y-8">
      <p className="text-muted-foreground">
        Upload labeled test photos to evaluate MATCH_THRESHOLD before production
      </p>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Configuration</CardTitle>
            <CardDescription>Genuine = should match. Impostor = should reject.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="threshold">Threshold</Label>
              <Input
                id="threshold"
                type="number"
                min="0"
                max="1"
                step="0.01"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="files" className="mb-2 block">
                Test images
              </Label>
              <Button variant="outline" asChild className="w-full">
                <label htmlFor="files" className="cursor-pointer">
                  <Upload className="h-4 w-4" />
                  Upload images
                  <input
                    id="files"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                    onChange={handleFiles}
                  />
                </label>
              </Button>
            </div>
            <Button className="w-full" onClick={runBacktest} disabled={running || !cases.length}>
              <Play className="h-4 w-4" />
              {running ? 'Running...' : 'Run backtest'}
            </Button>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </CardContent>
        </Card>

        {summary && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Summary @ {summary.threshold}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Accuracy</p>
                  <p className="text-2xl font-bold">{formatPct(summary.accuracy)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">True positive rate</p>
                  <p className="text-2xl font-bold">{formatPct(summary.truePositiveRate)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">True negative rate</p>
                  <p className="text-2xl font-bold">{formatPct(summary.trueNegativeRate)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Score range</p>
                  <p className="text-lg font-mono">
                    {summary.minScore.toFixed(3)} – {summary.maxScore.toFixed(3)}
                  </p>
                </div>
              </div>
              {suggestion && (
                <div className="mt-4 rounded-md border border-border bg-muted/50 p-4 text-sm">
                  <p>
                    Suggested threshold:{' '}
                    <span className="font-mono font-semibold">{suggestion.suggested.toFixed(4)}</span>
                  </p>
                  <p className="mt-1 text-muted-foreground">{suggestion.note}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {cases.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Test cases ({cases.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {cases.map((c) => {
              const result = results.find((r) => r.id === c.id);
              return (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3"
                >
                  <span className="min-w-[120px] truncate text-sm font-medium">{c.fileName}</span>
                  <select
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    value={c.label}
                    onChange={(e) => updateCase(c.id, 'label', e.target.value)}
                  >
                    <option value="genuine">Genuine</option>
                    <option value="impostor">Impostor</option>
                  </select>
                  {c.label === 'genuine' && (
                    <Input
                      className="max-w-[140px]"
                      placeholder="Expected code"
                      value={c.expectedEmployeeCode}
                      onChange={(e) => updateCase(c.id, 'expectedEmployeeCode', e.target.value)}
                    />
                  )}
                  {result && (
                    <Badge variant={result.passed ? 'success' : 'destructive'}>
                      {result.passed ? 'PASS' : 'FAIL'}
                    </Badge>
                  )}
                  {result && (
                    <span className="font-mono text-xs text-muted-foreground">
                      score {result.score?.toFixed(4)}
                    </span>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => removeCase(c.id)}>
                    Remove
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Detailed results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="pb-2 pr-4">File</th>
                    <th className="pb-2 pr-4">Label</th>
                    <th className="pb-2 pr-4">Score</th>
                    <th className="pb-2 pr-4">Pass</th>
                    <th className="pb-2">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id} className="border-b border-border/50">
                      <td className="py-2 pr-4">{r.fileName}</td>
                      <td className="py-2 pr-4">{r.label}</td>
                      <td className="py-2 pr-4 font-mono">{r.score?.toFixed(4)}</td>
                      <td className="py-2 pr-4">
                        <Badge variant={r.passed ? 'success' : 'destructive'}>
                          {r.passed ? 'yes' : 'no'}
                        </Badge>
                      </td>
                      <td className="py-2 text-muted-foreground">{r.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
