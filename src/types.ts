export type UserRole = 'citizen' | 'admin';

export type ComplaintCategory =
  | 'Road Damage'
  | 'Streetlights'
  | 'Water & Drainage'
  | 'Sanitation'
  | 'Public Safety'
  | 'Parks & Trees';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export const COMPLAINT_CATEGORIES: readonly ComplaintCategory[] = [
  'Road Damage',
  'Streetlights',
  'Water & Drainage',
  'Sanitation',
  'Public Safety',
  'Parks & Trees',
];

export const COMPLAINT_PRIORITIES: readonly ComplaintPriority[] = [
  'Low',
  'Medium',
  'High',
  'Critical',
];

export const COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  createdAt: string;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  contactEmail: string;
  slaHours: number;
  createdAt: string;
  assignedCount?: number;
  resolvedCount?: number;
  activeCount?: number;
}

export interface Complaint {
  id: string;
  complaintCode: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  image: string | null;
  location: string;
  latitude: number | null;
  longitude: number | null;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  reportedBy?: string;
  reporterName: string;
  assignedDepartment: string | null;
  departmentName: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintHistoryItem {
  id: string;
  complaintId: string;
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  updatedBy: string;
  updatedByName: string;
  updatedByRole: UserRole;
  remarks: string;
  timestamp: string;
}

export interface PublicMetrics {
  total: number;
  resolved: number;
  inProgress: number;
  submitted: number;
  resolutionRate: number;
  departmentCount: number;
}

export interface AdminAnalytics {
  storageEngine: 'mongodb' | 'local-file';
  summary: {
    total: number;
    resolved: number;
    active: number;
    rejected: number;
    criticalOpen: number;
    resolutionRate: number;
  };
  byCategory: Array<{ category: string; total: number; resolved: number; open: number }>;
  byStatus: Array<{ status: string; count: number }>;
  byPriority: Array<{ priority: string; count: number }>;
  byDepartment: Array<{
    id: string;
    name: string;
    slaHours: number;
    assigned: number;
    resolved: number;
    active: number;
    rate: number;
  }>;
  trend: Array<{ label: string; reported: number; resolved: number }>;
}

export type AppRoute = 'home' | 'track' | 'report' | 'mine' | 'admin' | 'auth';
