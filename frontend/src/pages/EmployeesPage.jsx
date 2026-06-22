import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Trash2, UserCheck } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import LiveFaceScanner from '../components/LiveFaceScanner';
import { deleteEmployee, enrollEmployeeFace, listEmployees } from '../services/api';

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [enrollTarget, setEnrollTarget] = useState(null);
  const [enrollMsg, setEnrollMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    listEmployees()
      .then(setEmployees)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleReEnroll = async (imageBlob) => {
    if (!enrollTarget) {
      return { success: false, error: 'No employee selected' };
    }
    setEnrollMsg('');
    try {
      await enrollEmployeeFace(enrollTarget.id, imageBlob);
      const msg = `Face updated for ${enrollTarget.name}`;
      setEnrollMsg(msg);
      load();
      return { success: true, message: msg, name: enrollTarget.name, code: enrollTarget.employee_code };
    } catch (err) {
      setEnrollMsg(err.message);
      return { success: false, error: err.message };
    }
  };

  const handleDeleteOpen = (emp) => {
    setDeleteTarget(emp);
    setDeleteError('');
  };

  const handleDeleteClose = () => {
    if (deleting) {
      return;
    }
    setDeleteTarget(null);
    setDeleteError('');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteEmployee(deleteTarget.id);
      setDeleteTarget(null);
      load();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted-foreground">Registered staff and enrollment status</p>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <Card className="border-destructive/50">
          <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Employee list</CardTitle>
          <CardDescription>{employees.length} total</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : employees.length === 0 ? (
            <p className="text-sm text-muted-foreground">No employees yet. Use Enroll Face to add one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="pb-3 pr-4 font-medium">ID</th>
                    <th className="pb-3 pr-4 font-medium">Code</th>
                    <th className="pb-3 pr-4 font-medium">Name</th>
                    <th className="pb-3 pr-4 font-medium">Department</th>
                    <th className="pb-3 pr-4 font-medium">Face</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr key={emp.id} className="border-b border-border/50">
                      <td className="py-3 pr-4">{emp.id}</td>
                      <td className="py-3 pr-4 font-mono">{emp.employee_code}</td>
                      <td className="py-3 pr-4">{emp.name}</td>
                      <td className="py-3 pr-4 text-muted-foreground">{emp.department || '—'}</td>
                      <td className="py-3 pr-4">
                        <Badge variant={emp.has_face_embedding ? 'success' : 'secondary'}>
                          {emp.has_face_embedding ? 'Enrolled' : 'Missing'}
                        </Badge>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEnrollTarget(emp);
                                  setEnrollMsg('');
                                }}
                              >
                                <UserCheck className="h-4 w-4" />
                                Re-enroll
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle>Re-enroll {emp.name}</DialogTitle>
                                <DialogDescription>
                                  Putar kepala dan ikuti instruksi liveness ID {emp.id}
                                </DialogDescription>
                              </DialogHeader>
                              <LiveFaceScanner mode="enroll" onComplete={handleReEnroll} />
                              {enrollMsg && (
                                <p className="text-sm text-muted-foreground">{enrollMsg}</p>
                              )}
                            </DialogContent>
                          </Dialog>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteOpen(emp)}
                          >
                            <Trash2 className="h-4 w-4" />
                            Hapus
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && handleDeleteClose()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus {deleteTarget?.name}?</DialogTitle>
            <DialogDescription>
              Karyawan akan dinonaktifkan dan tidak bisa diverifikasi lagi. Riwayat absensi tetap
              tersimpan di sistem.
            </DialogDescription>
          </DialogHeader>
          {deleteError && <p className="text-sm text-destructive">{deleteError}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={handleDeleteClose} disabled={deleting}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm} disabled={deleting}>
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menghapus...
                </>
              ) : (
                'Hapus'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
