import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AttendanceResult from '../components/AttendanceResult';

describe('AttendanceResult', () => {
  it('shows ready state when no result', () => {
    render(<AttendanceResult />);
    expect(screen.getByText('Ready')).toBeInTheDocument();
  });

  it('shows match details', () => {
    render(
      <AttendanceResult
        result={{
          matched: true,
          employee_name: 'Jane Doe',
          employee_code: 'EMP001',
          confidence_score: 0.8123,
          processing_time_ms: 120.5,
          face_detected: true,
        }}
      />,
    );
    expect(screen.getByText('Match Found')).toBeInTheDocument();
    expect(screen.getByText(/Jane Doe/)).toBeInTheDocument();
    expect(screen.getByText(/0.8123/)).toBeInTheDocument();
  });

  it('shows loading state', () => {
    render(<AttendanceResult loading />);
    expect(screen.getByText('Verifying face...')).toBeInTheDocument();
  });
});
