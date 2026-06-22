import { useEffect, useState } from 'react';
import { Activity, Database, Gauge, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { fetchHealth, listEmployees } from '../services/api';

function StatCard({ title, value, description, icon: Icon }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [health, setHealth] = useState(null);
  const [employeeCount, setEmployeeCount] = useState('—');
  const [enrolledCount, setEnrolledCount] = useState('—');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchHealth(), listEmployees()])
      .then(([healthData, employees]) => {
        setHealth(healthData);
        setEmployeeCount(employees.length);
        setEnrolledCount(employees.filter((e) => e.has_face_embedding).length);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="space-y-8">
      <p className="text-muted-foreground">System status and quick actions</p>

      {error && (
        <Card className="border-destructive/50">
          <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Engine Status"
          value={health?.status ?? '—'}
          description={health?.model_loaded ? 'Model loaded' : 'Model not ready'}
          icon={Activity}
        />
        <StatCard
          title="Embedding Cache"
          value={health?.embedding_cache_count ?? '—'}
          description="Faces in memory"
          icon={Database}
        />
        <StatCard
          title="Employees"
          value={employeeCount}
          description={`${enrolledCount} with face enrolled`}
          icon={Users}
        />
        <StatCard
          title="Match Threshold"
          value={health?.match_threshold?.toFixed(2) ?? '—'}
          description={`Model: ${health?.model_name ?? '—'}`}
          icon={Gauge}
        />
      </div>

      {Number(enrolledCount) > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="text-base">Re-enroll wajah disarankan</CardTitle>
            <CardDescription>
              Setelah pembaruan alignment Face Mesh, semua karyawan perlu mendaftar ulang wajah
              di halaman Enroll agar verify cocok dengan skor confidence yang stabil.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link to="/enroll">Buka halaman Enroll</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Quick actions</CardTitle>
          <CardDescription>Common admin workflows</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/enroll">Enroll new employee</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/verify">Open verify kiosk</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/backtest">Run threshold backtest</Link>
          </Button>
        </CardContent>
      </Card>

      {health && (
        <div className="flex flex-wrap gap-2">
          <Badge variant={health.model_loaded ? 'success' : 'destructive'}>
            model_loaded: {String(health.model_loaded)}
          </Badge>
          <Badge variant="outline">max_workers: {health.max_workers}</Badge>
        </div>
      )}
    </div>
  );
}
