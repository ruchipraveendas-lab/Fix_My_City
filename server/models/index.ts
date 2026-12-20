import mongoose, { Schema, type Model, type Document } from 'mongoose';
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  UserRole,
} from '../types.ts';

export interface IUserDoc extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
  createdAt: Date;
}

export interface IDepartmentDoc extends Document {
  name: string;
  description: string;
  contactEmail: string;
  slaHours: number;
  createdAt: Date;
}

export interface IComplaintDoc extends Document {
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
  reportedBy: mongoose.Types.ObjectId | string;
  reporterName: string;
  assignedDepartment: mongoose.Types.ObjectId | string | null;
  departmentName: string | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IComplaintHistoryDoc extends Document {
  complaintId: mongoose.Types.ObjectId | string;
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  updatedBy: string;
  updatedByName: string;
  updatedByRole: UserRole;
  remarks: string;
  timestamp: Date;
}

const UserSchema = new Schema<IUserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['citizen', 'admin'], default: 'citizen', index: true },
    phone: { type: String, trim: true, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const DepartmentSchema = new Schema<IDepartmentDoc>(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    contactEmail: { type: String, required: true, trim: true, lowercase: true },
    slaHours: { type: Number, required: true, min: 1, max: 720, default: 72 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const ComplaintSchema = new Schema<IComplaintDoc>(
  {
    complaintCode: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: {
      type: String,
      enum: [
        'Road Damage',
        'Streetlights',
        'Water & Drainage',
        'Sanitation',
        'Public Safety',
        'Parks & Trees',
      ],
      required: true,
      index: true,
    },
    image: { type: String, default: null },
    location: { type: String, required: true, trim: true, maxlength: 240 },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected'],
      default: 'Submitted',
      index: true,
    },
    reportedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reporterName: { type: String, required: true, trim: true },
    assignedDepartment: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    departmentName: { type: String, default: null },
    rejectionReason: { type: String, default: null },
  },
  { timestamps: true }
);

const ComplaintHistorySchema = new Schema<IComplaintHistoryDoc>({
  complaintId: { type: Schema.Types.ObjectId, ref: 'Complaint', required: true, index: true },
  previousStatus: {
    type: String,
    enum: ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected', null],
    default: null,
  },
  newStatus: {
    type: String,
    enum: ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected'],
    required: true,
  },
  updatedBy: { type: String, required: true },
  updatedByName: { type: String, required: true },
  updatedByRole: { type: String, enum: ['citizen', 'admin'], required: true },
  remarks: { type: String, required: true, maxlength: 600 },
  timestamp: { type: Date, default: Date.now, index: true },
});

export const UserModel: Model<IUserDoc> =
  mongoose.models.User || mongoose.model<IUserDoc>('User', UserSchema);

export const DepartmentModel: Model<IDepartmentDoc> =
  mongoose.models.Department || mongoose.model<IDepartmentDoc>('Department', DepartmentSchema);

export const ComplaintModel: Model<IComplaintDoc> =
  mongoose.models.Complaint || mongoose.model<IComplaintDoc>('Complaint', ComplaintSchema);

export const ComplaintHistoryModel: Model<IComplaintHistoryDoc> =
  mongoose.models.ComplaintHistory ||
  mongoose.model<IComplaintHistoryDoc>('ComplaintHistory', ComplaintHistorySchema);
