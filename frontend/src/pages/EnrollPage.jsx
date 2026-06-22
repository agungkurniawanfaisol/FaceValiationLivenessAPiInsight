import { useCallback, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import LiveFaceScanner from '../components/LiveFaceScanner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { createEmployee, enrollEmployeeFace } from '../services/api';

function StatusAlert({ type, message }) {
  if (!message) return null;
  const isSuccess = type === 'success';
  return (
    <div
      className={
        isSuccess
          ? 'flex gap-3 rounded-lg border border-success/30 bg-success/10 p-4 text-sm'
          : 'flex gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm'
      }
    >
      {isSuccess ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
      ) : (
        <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
      )}
      <p>{message}</p>
    </div>
  );
}

export default function EnrollPage() {
  const [form, setForm] = useState({ employeeCode: '', name: '', department: '' });
  const [existingId, setExistingId] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [loading, setLoading] = useState(false);

  const handleNewEnroll = useCallback(
    async (imageBlob) => {
      setLoading(true);
      setMessage('');
      try {
        const response = await createEmployee({
          employeeCode: form.employeeCode.trim(),
          name: form.name.trim(),
          department: form.department.trim() || undefined,
          imageBlob,
        });
        setMessageType('success');
        setMessage(`${response.message} — ${response.employee.name} (${response.employee.employee_code})`);
        if (response.enrolled) {
          setForm({ employeeCode: '', name: '', department: '' });
        }
        return {
          success: true,
          message: response.message,
          name: response.employee.name,
          code: response.employee.employee_code,
        };
      } catch (err) {
        setMessageType('error');
        setMessage(err.message);
        return { success: false, error: err.message };
      } finally {
        setLoading(false);
      }
    },
    [form],
  );

  const handleReEnroll = useCallback(
    async (imageBlob) => {
      setLoading(true);
      setMessage('');
      try {
        const id = parseInt(existingId, 10);
        if (Number.isNaN(id)) {
          throw new Error('Enter a valid employee ID');
        }
        const response = await enrollEmployeeFace(id, imageBlob);
        setMessageType('success');
        setMessage(response.message);
        return {
          success: true,
          message: response.message,
          name: `Employee ID ${id}`,
        };
      } catch (err) {
        setMessageType('error');
        setMessage(err.message);
        return { success: false, error: err.message };
      } finally {
        setLoading(false);
      }
    },
    [existingId],
  );

  const canNewEnroll = form.employeeCode.trim() && form.name.trim();
  const canReEnroll = existingId.trim() !== '' && !Number.isNaN(parseInt(existingId, 10));

  return (
    <div className="space-y-8">
      <p className="text-muted-foreground">
        Daftarkan wajah dengan deteksi langsung — kedip, buka mulut, putar kepala seperti Face ID
      </p>

      <StatusAlert type={messageType} message={message} />

      <Tabs defaultValue="new">
        <TabsList>
          <TabsTrigger value="new">New employee</TabsTrigger>
          <TabsTrigger value="existing">Re-enroll existing</TabsTrigger>
        </TabsList>

        <TabsContent value="new">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Employee details</CardTitle>
                <CardDescription>Isi data karyawan terlebih dahulu</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="employeeCode">Employee code *</Label>
                    <Input
                      id="employeeCode"
                      value={form.employeeCode}
                      onChange={(e) => setForm((p) => ({ ...p, employeeCode: e.target.value }))}
                      placeholder="EMP001"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name">Full name *</Label>
                    <Input
                      id="name"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Jane Doe"
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-2 lg:col-span-1">
                    <Label htmlFor="department">Department</Label>
                    <Input
                      id="department"
                      value={form.department}
                      onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                      placeholder="Radiology"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {canNewEnroll ? (
              <Card>
                <CardHeader>
                  <CardTitle>Verifikasi wajah</CardTitle>
                  <CardDescription>
                    Garis wajah muncul otomatis — ikuti gerakan seperti setup Face ID iPhone
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <LiveFaceScanner mode="enroll" onComplete={handleNewEnroll} disabled={loading} />
                </CardContent>
              </Card>
            ) : (
              <p className="text-sm text-muted-foreground">
                Lengkapi kode karyawan dan nama lengkap untuk melanjutkan ke verifikasi wajah.
              </p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="existing">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Update face embedding</CardTitle>
                <CardDescription>Masukkan ID karyawan yang sudah terdaftar</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="existingId">Employee ID</Label>
                  <Input
                    id="existingId"
                    type="number"
                    value={existingId}
                    onChange={(e) => setExistingId(e.target.value)}
                    placeholder="1"
                  />
                </div>
              </CardContent>
            </Card>

            {canReEnroll ? (
              <Card>
                <CardHeader>
                  <CardTitle>Verifikasi wajah</CardTitle>
                  <CardDescription>Putar kepala dan ikuti instruksi liveness</CardDescription>
                </CardHeader>
                <CardContent>
                  <LiveFaceScanner mode="enroll" onComplete={handleReEnroll} disabled={loading} />
                </CardContent>
              </Card>
            ) : (
              <p className="text-sm text-muted-foreground">
                Masukkan ID karyawan yang valid untuk melanjutkan ke verifikasi wajah.
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
