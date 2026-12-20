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

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  createdAt: string;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  description: string;
  contactEmail: string;
  slaHours: number;
  createdAt: string;
}

export interface ComplaintRecord {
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
  reportedBy: string;
  reporterName: string;
  assignedDepartment: string | null;
  departmentName: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintHistoryRecord {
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

export interface ComplaintWithHistory extends ComplaintRecord {
  history: ComplaintHistoryRecord[];
}
