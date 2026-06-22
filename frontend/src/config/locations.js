/**
 * Attendance points for this deployment.
 * Add entries when new buildings/floors are onboarded.
 */
export const ATTENDANCE_LOCATIONS = [
  {
    id: 'building-a-floor-1',
    label: 'Building A - Floor 1',
  },
];

export function getDefaultLocationId() {
  return ATTENDANCE_LOCATIONS[0]?.id ?? '';
}

export function getLocationLabel(locationId) {
  return ATTENDANCE_LOCATIONS.find((loc) => loc.id === locationId)?.label ?? locationId;
}
