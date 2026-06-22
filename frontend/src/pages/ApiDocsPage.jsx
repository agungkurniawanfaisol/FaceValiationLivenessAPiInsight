import { useState } from 'react';
import { AlertTriangle, BookOpen, Check, Copy, ExternalLink } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { copyToClipboard, getApiPublicBaseUrl, getSwaggerUrl } from '../lib/apiDocs';

function CodeBlock({ code, language = 'bash' }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await copyToClipboard(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative rounded-md border border-border bg-muted/40">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
        <span className="text-xs font-medium uppercase text-muted-foreground">{language}</span>
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2" onClick={handleCopy}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function EndpointHeader({ method, path, description }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{method}</Badge>
        <code className="text-sm font-mono">{path}</code>
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

export default function ApiDocsPage() {
  const baseUrl = getApiPublicBaseUrl();
  const swaggerUrl = getSwaggerUrl();

  const listCurl = `curl -s "${baseUrl}/api/employees"`;
  const enrollCurl = `curl -X POST "${baseUrl}/api/employees" \\
  -F "employee_code=EMP001" \\
  -F "name=Jane Doe" \\
  -F "department=Radiology" \\
  -F "image=@/path/to/face.jpg"`;
  const reEnrollCurl = `curl -X POST "${baseUrl}/api/employees/1/enroll" \\
  -F "image=@/path/to/face.jpg"`;
  const verifyCurl = `curl -X POST "${baseUrl}/api/attendance/verify" \\
  -F "image=@/path/to/capture.jpg" \\
  -F "location=Lobby"`;
  const deleteCurl = `curl -X DELETE "${baseUrl}/api/employees/1"`;
  const healthCurl = `curl -s "${baseUrl}/health"`;

  const verifyFetch = `const API_BASE = '${baseUrl}';

const form = new FormData();
form.append('image', imageBlob, 'capture.jpg');
form.append('location', 'Lobby');

const response = await fetch(\`\${API_BASE}/api/attendance/verify\`, {
  method: 'POST',
  body: form,
});
const result = await response.json();
// result.matched, result.employee_name, result.confidence_score`;

  const enrollFetch = `const API_BASE = '${baseUrl}';

const form = new FormData();
form.append('employee_code', 'EMP001');
form.append('name', 'Jane Doe');
form.append('department', 'Radiology');
form.append('image', imageBlob, 'enroll.jpg');

const response = await fetch(\`\${API_BASE}/api/employees\`, {
  method: 'POST',
  body: form,
});
const result = await response.json();
// result.employee.id, result.enrolled`;

  const listFetch = `const API_BASE = '${baseUrl}';

const response = await fetch(\`\${API_BASE}/api/employees\`);
const employees = await response.json();`;

  const verifyPhp = `use Illuminate\\Support\\Facades\\Http;

$baseUrl = '${baseUrl}';

$response = Http::attach(
    'image',
    file_get_contents('/path/to/capture.jpg'),
    'capture.jpg'
)->post("{$baseUrl}/api/attendance/verify", [
    'location' => 'Lobby',
]);

$data = $response->json();
// $data['matched'], $data['employee_name'], $data['confidence_score']`;

  const enrollPhp = `use Illuminate\\Support\\Facades\\Http;

$baseUrl = '${baseUrl}';

$response = Http::attach(
    'image',
    file_get_contents('/path/to/face.jpg'),
    'face.jpg'
)->post("{$baseUrl}/api/employees", [
    'employee_code' => 'EMP001',
    'name' => 'Jane Doe',
    'department' => 'Radiology',
]);

$data = $response->json();
// $data['employee']['id'], $data['enrolled']`;

  const listPhp = `use Illuminate\\Support\\Facades\\Http;

$baseUrl = '${baseUrl}';
$employees = Http::get("{$baseUrl}/api/employees")->json();`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-muted-foreground">
            Panduan integrasi Face Attendance API untuk aplikasi di server lain
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href={swaggerUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
            Buka Swagger
          </a>
        </Button>
      </div>

      <Card className="border-amber-500/40 bg-amber-500/5">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
            Keamanan
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            API belum memakai API key atau autentikasi. Siapa pun yang bisa mengakses port face-engine
            dapat memanggil endpoint ini.
          </p>
          <p>
            Di production, batasi akses dengan firewall, VPN, atau reverse proxy — liveness hanya ada
            di UI kiosk admin, bukan di API mentah.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Base URL
          </CardTitle>
          <CardDescription>
            Gunakan URL ini di aplikasi eksternal (Laravel, Node, mobile web) — langsung ke face-engine
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <CodeBlock code={baseUrl} language="BASE_URL" />
          <p className="text-xs text-muted-foreground">
            Atur via <code className="font-mono">VITE_API_PUBLIC_URL</code> saat build frontend. Swagger
            admin tersedia di <a className="text-primary underline" href={swaggerUrl}>{swaggerUrl}</a>.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alur integrasi</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3 text-sm">
          <div className="rounded-lg border border-border p-4 space-y-2">
            <p className="font-medium">1. Enroll</p>
            <p className="text-muted-foreground">
              Kirim JPEG wajah frontal ke <code className="font-mono">POST /api/employees</code> atau
              re-enroll ke <code className="font-mono">/api/employees/&#123;id&#125;/enroll</code>.
            </p>
          </div>
          <div className="rounded-lg border border-border p-4 space-y-2">
            <p className="font-medium">2. Verify</p>
            <p className="text-muted-foreground">
              Saat absen, kirim JPEG ke <code className="font-mono">POST /api/attendance/verify</code>.
              Cek <code className="font-mono">matched</code> dan <code className="font-mono">confidence_score</code>.
            </p>
          </div>
          <div className="rounded-lg border border-border p-4 space-y-2">
            <p className="font-medium">3. List</p>
            <p className="text-muted-foreground">
              <code className="font-mono">GET /api/employees</code> mengembalikan karyawan aktif dan status
              enrollment wajah.
            </p>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="list">
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="list">List</TabsTrigger>
          <TabsTrigger value="enroll">Enroll</TabsTrigger>
          <TabsTrigger value="verify">Verify</TabsTrigger>
          <TabsTrigger value="delete">Hapus</TabsTrigger>
          <TabsTrigger value="deploy">Deploy</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <EndpointHeader
                method="GET"
                path="/api/employees"
                description="Daftar karyawan aktif dengan status face embedding."
              />
              <CodeBlock
                language="response"
                code={`[
  {
    "id": 1,
    "employee_code": "EMP001",
    "name": "Jane Doe",
    "department": "Radiology",
    "is_active": true,
    "has_face_embedding": true
  }
]`}
              />
              <CodeBlock code={listCurl} />
              <CodeBlock code={listFetch} language="javascript" />
              <CodeBlock code={listPhp} language="php" />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enroll" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <EndpointHeader
                method="POST"
                path="/api/employees"
                description="Buat karyawan baru. Field image opsional — jika dikirim, wajah langsung di-enroll."
              />
              <p className="text-xs text-muted-foreground">
                multipart: employee_code, name, department (opsional), image (opsional, JPEG)
              </p>
              <CodeBlock code={enrollCurl} />
              <CodeBlock code={enrollFetch} language="javascript" />
              <CodeBlock code={enrollPhp} language="php" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 space-y-4">
              <EndpointHeader
                method="POST"
                path="/api/employees/{id}/enroll"
                description="Ganti embedding wajah karyawan yang sudah ada."
              />
              <p className="text-xs text-muted-foreground">multipart: image (wajib, JPEG)</p>
              <CodeBlock code={reEnrollCurl} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="verify" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <EndpointHeader
                method="POST"
                path="/api/attendance/verify"
                description="Verifikasi wajah untuk absensi. Mencatat log ke database."
              />
              <p className="text-xs text-muted-foreground">
                multipart: image (wajib, JPEG), location (opsional)
              </p>
              <CodeBlock
                language="response"
                code={`{
  "matched": true,
  "employee_id": 1,
  "employee_name": "Jane Doe",
  "employee_code": "EMP001",
  "confidence_score": 0.72,
  "processing_time_ms": 145.23,
  "face_detected": true,
  "error": null
}`}
              />
              <CodeBlock code={verifyCurl} />
              <CodeBlock code={verifyFetch} language="javascript" />
              <CodeBlock code={verifyPhp} language="php" />
              <p className="text-xs text-muted-foreground">
                Ambang kemiripan: lihat <code className="font-mono">match_threshold</code> dari{' '}
                <code className="font-mono">GET /health</code>.
              </p>
              <CodeBlock code={healthCurl} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="delete" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <EndpointHeader
                method="DELETE"
                path="/api/employees/{id}"
                description="Soft delete — set is_active=false. Karyawan hilang dari list dan verifikasi."
              />
              <CodeBlock
                language="response"
                code={`{
  "id": 1,
  "message": "Employee deactivated"
}`}
              />
              <CodeBlock code={deleteCurl} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="deploy" className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4 text-sm">
              <div className="space-y-2">
                <p className="font-medium">Server ke server (disarankan)</p>
                <p className="text-muted-foreground">
                  Aplikasi Laravel/Node di server lain memanggil face-engine langsung via HTTP. Tidak
                  perlu CORS.
                </p>
                <CodeBlock
                  language="env"
                  code={`# .env aplikasi Anda
FACE_API_URL=${baseUrl}`}
                />
              </div>
              <div className="space-y-2">
                <p className="font-medium">Browser / SPA di domain lain</p>
                <p className="text-muted-foreground">
                  CORS sudah diizinkan (<code className="font-mono">*</code>). Panggil{' '}
                  <code className="font-mono">{baseUrl}</code> dari JavaScript fetch dengan FormData.
                </p>
              </div>
              <div className="space-y-2">
                <p className="font-medium">Production</p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>Expose port 8000 atau pasang reverse proxy nginx + HTTPS</li>
                  <li>Contoh: <code className="font-mono">https://face-api.perusahaan.com</code></li>
                  <li>Batasi akses network — API belum punya autentikasi</li>
                  <li>Gambar: JPEG, wajah frontal, pencahayaan baik, field name <code className="font-mono">image</code></li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
