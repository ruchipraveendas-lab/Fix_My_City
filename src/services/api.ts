import type {
  AdminAnalytics,
  Complaint,
  ComplaintHistoryItem,
  ComplaintPriority,
  ComplaintStatus,
  Department,
  PublicMetrics,
  UserProfile,
} from '../types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }
  return data as T;
}

// --- Auth ---

export function getSetupStatus() {
  return request<{ envConfigured: boolean; adminClaimed: boolean }>('/api/auth/setup-status');
}

export function bootstrapAdmin(input: { name: string; email: string; password: string }) {
  return request<{ token: string; user: UserProfile }>('/api/auth/bootstrap-admin', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function registerCitizen(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}) {
  return request<{ token: string; user: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function loginUser(input: { email: string; password: string }) {
  return request<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// --- Public Metrics & Ledger ---

export function fetchPublicMetrics() {
  return request<PublicMetrics>('/api/analytics/public');
}

export function fetchPublicComplaints(params?: {
  category?: string;
  status?: string;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.category && params.category !== 'All') query.set('category', params.category);
  if (params?.status && params.status !== 'All') query.set('status', params.status);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return request<{ complaints: Complaint[] }>(`/api/complaints/public${suffix}`);
}

export function fetchComplaintByCode(identifier: string, token?: string | null) {
  return request<{
    complaint: Complaint;
    history: ComplaintHistoryItem[];
    canManage: boolean;
    isOwner: boolean;
  }>(`/api/complaints/${encodeURIComponent(identifier.trim())}`, {}, token);
}

// --- Citizen Endpoints ---

export function fetchMyComplaints(
  token: string,
  params?: { status?: string; search?: string }
) {
  const query = new URLSearchParams();
  if (params?.status && params.status !== 'All') query.set('status', params.status);
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return request<{ complaints: Complaint[] }>(`/api/complaints/mine${suffix}`, {}, token);
}

export function createComplaint(token: string, formData: FormData) {
  return request<{ complaint: Complaint; history: ComplaintHistoryItem[] }>(
    '/api/complaints',
    { method: 'POST', body: formData },
    token
  );
}

export function deleteComplaint(token: string, id: string) {
  return request<{ deleted: boolean; id: string }>(
    `/api/complaints/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token
  );
}

// --- Departments ---

export function fetchDepartments() {
  return request<{ departments: Department[] }>('/api/departments');
}

export function createDepartment(
  token: string,
  input: { name: string; description: string; contactEmail: string; slaHours: number }
) {
  return request<{ department: Department }>(
    '/api/departments',
    { method: 'POST', body: JSON.stringify(input) },
    token
  );
}

export function updateDepartment(
  token: string,
  id: string,
  input: Partial<{ name: string; description: string; contactEmail: string; slaHours: number }>
) {
  return request<{ department: Department }>(
    `/api/departments/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    token
  );
}

// --- Admin Endpoints ---

export function fetchAdminAnalytics(token: string) {
  return request<AdminAnalytics>('/api/analytics/admin', {}, token);
}

export function fetchAllComplaints(
  token: string,
  params?: {
    category?: string;
    priority?: string;
    status?: string;
    departmentId?: string;
    search?: string;
  }
) {
  const query = new URLSearchParams();
  if (params?.category && params.category !== 'All') query.set('category', params.category);
  if (params?.priority && params.priority !== 'All') query.set('priority', params.priority);
  if (params?.status && params.status !== 'All') query.set('status', params.status);
  if (params?.departmentId && params.departmentId !== 'All') {
    query.set('departmentId', params.departmentId);
  }
  if (params?.search?.trim()) query.set('search', params.search.trim());
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return request<{ complaints: Complaint[] }>(`/api/complaints${suffix}`, {}, token);
}

export function manageComplaint(
  token: string,
  id: string,
  input: {
    status: ComplaintStatus;
    priority: ComplaintPriority;
    departmentId: string | null;
    remarks: string;
    rejectionReason?: string;
  }
) {
  return request<{ complaint: Complaint; history: ComplaintHistoryItem[] }>(
    `/api/complaints/${encodeURIComponent(id)}/manage`,
    { method: 'PATCH', body: JSON.stringify(input) },
    token
  );
}
