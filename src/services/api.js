const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `API request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  getBootstrap: () => request('/bootstrap'),
  addNode: (node) => request('/nodes', { method: 'POST', body: JSON.stringify(node) }),
  addEdge: (edge) => request('/edges', { method: 'POST', body: JSON.stringify(edge) }),
  updateFacultyStatus: (id, status) =>
    request(`/faculty/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  createAppointment: (appointment) =>
    request('/appointments', { method: 'POST', body: JSON.stringify(appointment) }),
  updateAppointmentStatus: (id, status) =>
    request(`/appointments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  uploadCleaning: (report) =>
    request('/cleaning', { method: 'POST', body: JSON.stringify(report) }),
  completeCleaning: (id) =>
    request(`/cleaning/${encodeURIComponent(id)}/complete`, { method: 'PATCH' }),
  toggleHazard: (edgeId, isBlocked, type) =>
    request(`/hazards/${encodeURIComponent(edgeId)}`, {
      method: 'PUT',
      body: JSON.stringify({ isBlocked, type })
    }),
  clearAllHazards: () => request('/hazards', { method: 'DELETE' }),
  createGrievance: (grievance) =>
    request('/grievances', { method: 'POST', body: JSON.stringify(grievance) }),
  updateStudentMobility: (usn, conditionType, notes = '') =>
    request(`/students/${encodeURIComponent(usn)}/mobility`, {
      method: 'PATCH',
      body: JSON.stringify({ conditionType, notes })
    }),
  updateStudentAcademic: (usn, payload) =>
    request(`/students/${encodeURIComponent(usn)}/academic`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    })
};
