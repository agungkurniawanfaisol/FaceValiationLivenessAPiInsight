import { MapPin } from 'lucide-react';
import { ATTENDANCE_LOCATIONS } from '../config/locations';
import { Label } from './ui/label';
import { cn } from '../lib/utils';

export default function LocationPicker({ value, onChange, className }) {
  if (ATTENDANCE_LOCATIONS.length === 1) {
    const only = ATTENDANCE_LOCATIONS[0];
    return (
      <div className={cn('space-y-2', className)}>
        <Label>Location</Label>
        <div className="inline-flex max-w-fit items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm">
          <MapPin className="h-4 w-4 shrink-0 text-primary" />
          <span className="font-medium">{only.label}</span>
        </div>
        <p className="text-xs text-muted-foreground">Single attendance point for this kiosk</p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor="location">Location</Label>
      <select
        id="location"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 max-w-xs rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {ATTENDANCE_LOCATIONS.map((loc) => (
          <option key={loc.id} value={loc.id}>
            {loc.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function resolveLocationForApi(locationId) {
  const loc = ATTENDANCE_LOCATIONS.find((item) => item.id === locationId);
  return loc?.label ?? locationId;
}
