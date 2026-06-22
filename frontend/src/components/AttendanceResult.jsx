import { Badge } from './ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { cn } from '../lib/utils';

export default function AttendanceResult({ result, loading = false }) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Verifying face...</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Please wait.</p>
        </CardContent>
      </Card>
    );
  }

  if (!result) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ready</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Mulai verifikasi liveness untuk mencocokkan wajah.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(result.matched ? 'border-success/50' : 'border-destructive/50')}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base">{result.matched ? 'Match Found' : 'No Match'}</CardTitle>
        <Badge variant={result.matched ? 'success' : 'destructive'}>
          {result.matched ? 'Matched' : 'Rejected'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {result.matched && (
          <p>
            <span className="font-medium">{result.employee_name}</span>
            {result.employee_code && (
              <span className="text-muted-foreground"> ({result.employee_code})</span>
            )}
          </p>
        )}
        <p className="text-muted-foreground">
          Confidence: <span className="font-mono text-foreground">{result.confidence_score?.toFixed(4)}</span>
        </p>
        <p className="text-muted-foreground">
          Latency: <span className="font-mono text-foreground">{result.processing_time_ms} ms</span>
        </p>
        <div className="flex items-center gap-2 text-muted-foreground">
          <span>Face detected:</span>
          <Badge variant="outline">{result.face_detected ? 'yes' : 'no'}</Badge>
        </div>
        {result.error && <p className="text-destructive">{result.error}</p>}
      </CardContent>
    </Card>
  );
}
