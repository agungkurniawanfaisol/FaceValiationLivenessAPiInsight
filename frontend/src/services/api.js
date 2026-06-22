const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail || response.statusText;
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return data;
}

export async function verifyAttendance(imageBlob, location = '') {
  const formData = new FormData();
  formData.append('image', imageBlob, 'capture.jpg');
  if (location) {
    formData.append('location', location);
  }

  const response = await fetch(`${API_BASE}/api/attendance/verify`, {
    method: 'POST',
    body: formData,
  });

  return handleResponse(response);
}

export async function createEmployee({ employeeCode, name, department, imageBlob }) {
  const formData = new FormData();
  formData.append('employee_code', employeeCode);
  formData.append('name', name);
  if (department) {
    formData.append('department', department);
  }
  if (imageBlob) {
    formData.append('image', imageBlob, 'enroll.jpg');
  }

  const response = await fetch(`${API_BASE}/api/employees`, {
    method: 'POST',
    body: formData,
  });

  return handleResponse(response);
}

export async function enrollEmployeeFace(employeeId, imageBlob) {
  const formData = new FormData();
  formData.append('image', imageBlob, 'enroll.jpg');

  const response = await fetch(`${API_BASE}/api/employees/${employeeId}/enroll`, {
    method: 'POST',
    body: formData,
  });

  return handleResponse(response);
}

export async function listEmployees() {
  const response = await fetch(`${API_BASE}/api/employees`);
  return handleResponse(response);
}

export async function deleteEmployee(employeeId) {
  const response = await fetch(`${API_BASE}/api/employees/${employeeId}`, {
    method: 'DELETE',
  });
  return handleResponse(response);
}

export async function fetchHealth() {
  const response = await fetch(`${API_BASE}/health`);
  return handleResponse(response);
}
