import { useCallback, useState } from 'react';
import LiveVerifyScanner from '../components/LiveVerifyScanner';
import LocationPicker, { resolveLocationForApi } from '../components/LocationPicker';
import { getDefaultLocationId } from '../config/locations';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { verifyAttendance } from '../services/api';

export default function VerifyPage() {
  const [locationId, setLocationId] = useState(getDefaultLocationId);
  const [verifyLoading, setVerifyLoading] = useState(false);

  const handleVerify = useCallback(
    async (imageBlob) => {
      setVerifyLoading(true);
      try {
        return await verifyAttendance(imageBlob, resolveLocationForApi(locationId));
      } catch (err) {
        return {
          matched: false,
          confidence_score: 0,
          processing_time_ms: 0,
          face_detected: false,
          error: err.message,
        };
      } finally {
        setVerifyLoading(false);
      }
    },
    [locationId],
  );

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Hadapkan wajah ke kamera — garis deteksi muncul otomatis, identitas ditampilkan di modal
      </p>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Verifikasi kehadiran</CardTitle>
          <CardDescription>
            Kedip, buka mulut, putar kepala. Hasil langsung muncul di modal setelah wajah cocok.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <LocationPicker value={locationId} onChange={setLocationId} />
          <LiveVerifyScanner onVerify={handleVerify} disabled={verifyLoading} />
        </CardContent>
      </Card>
    </div>
  );
}
