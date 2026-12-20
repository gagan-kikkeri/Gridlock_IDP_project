const API_BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`;
const TOKEN_STORAGE_KEY = 'gridlock_auth_token';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `API request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  // Authentication
  login: (identifier, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }),
  getMe: () => request('/auth/me'),

  // Admin Student Account Provisioning (Single & Bulk Excel)
  getAdminStudents: () => request('/admin/students'),
  createStudentAccount: (payload) =>
    request('/admin/students', { method: 'POST', body: JSON.stringify(payload) }),
  bulkCreateStudentAccounts: (payload) =>
    request('/admin/students/bulk', { method: 'POST', body: JSON.stringify(payload) }),
  resetStudentPassword: (usn, password) =>
    request(`/admin/students/${encodeURIComponent(usn)}/reset-password`, {
      method: 'PATCH',
      body: JSON.stringify({ password })
    }),
  deleteStudentAccount: (usn) =>
    request(`/admin/students/${encodeURIComponent(usn)}`, { method: 'DELETE' }),

  // Gemini AI Copilot
  askGeminiCopilot: (query, userRole, context) =>
    request('/ai/copilot', {
      method: 'POST',
      body: JSON.stringify({ query, userRole, context })
    }),

  // Spatial & ERP Bootstrap & Mutations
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
  updateGrievanceStatus: (id, status) =>
    request(`/grievances/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateStudentMobility: (usn, conditionType, notes = '') =>
    request(`/students/${encodeURIComponent(usn)}/mobility`, {
      method: 'PATCH',
      body: JSON.stringify({ conditionType, notes })
    }),
  updateStudentAcademic: (usn, payload) =>
    request(`/students/${encodeURIComponent(usn)}/academic`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  // Hostel Gate Pass & Library Catalog
  getGatePasses: () => request('/gatepass'),
  createGatePass: (payload) =>
    request('/gatepass', { method: 'POST', body: JSON.stringify(payload) }),
  updateGatePassStatus: (id, status, reviewedBy) =>
    request(`/gatepass/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reviewedBy })
    }),
  getLibraryBooks: () => request('/library'),
  toggleBorrowBook: (id, usn) =>
    request(`/library/${encodeURIComponent(id)}/borrow`, {
      method: 'PATCH',
      body: JSON.stringify({ usn })
    })
};
