import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  UserModel,
  DepartmentModel,
  ComplaintModel,
  ComplaintHistoryModel,
} from '../models/index.ts';
import {
  SEED_COMPLAINTS,
  SEED_DEPARTMENTS,
  SEED_HISTORY,
} from './seedData.ts';
import type {
  ComplaintCategory,
  ComplaintHistoryRecord,
  ComplaintPriority,
  ComplaintRecord,
  ComplaintStatus,
  DepartmentRecord,
  SafeUser,
  UserRecord,
  UserRole,
} from '../types.ts';

interface LocalDbSchema {
  users: UserRecord[];
  departments: DepartmentRecord[];
  complaints: ComplaintRecord[];
  history: ComplaintHistoryRecord[];
  sequence: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'fixmycity-db.json');

let mode: 'mongodb' | 'local-file' = 'local-file';
let localState: LocalDbSchema | null = null;
let initPromise: Promise<void> | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadLocalDb(): LocalDbSchema {
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as LocalDbSchema;
      if (
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.departments) &&
        Array.isArray(parsed.complaints) &&
        Array.isArray(parsed.history)
      ) {
        return parsed;
      }
    } catch {
      // Fall through to re-seed cleanly if file is unreadable
    }
  }
  const fresh: LocalDbSchema = {
    users: [],
    departments: [...SEED_DEPARTMENTS],
    complaints: [...SEED_COMPLAINTS],
    history: [...SEED_HISTORY],
    sequence: 8,
  };
  saveLocalDb(fresh);
  return fresh;
}

function saveLocalDb(db: LocalDbSchema): void {
  ensureDataDir();
  const tempPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_FILE);
}

function getLocalDb(): LocalDbSchema {
  if (!localState) {
    localState = loadLocalDb();
  }
  return localState;
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    createdAt: user.createdAt,
  };
}

export function getStorageEngine(): 'mongodb' | 'local-file' {
  return mode;
}

export async function initializeDatabase(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const mongoUri = process.env.MONGODB_URI?.trim();
    if (mongoUri) {
      try {
        await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
        mode = 'mongodb';
        const deptCount = await DepartmentModel.countDocuments();
        if (deptCount === 0) {
          await seedMongoDatabase();
        }
        return;
      } catch (err) {
        console.warn(
          '[FixMyCity] Could not reach MongoDB; falling back to local persistent JSON store.',
          err instanceof Error ? err.message : ''
        );
      }
    }
    mode = 'local-file';
    localState = loadLocalDb();
  })();

  return initPromise;
}

async function seedMongoDatabase(): Promise<void> {
  const deptIdMap = new Map<string, string>();
  for (const dept of SEED_DEPARTMENTS) {
    const created = await DepartmentModel.create({
      name: dept.name,
      description: dept.description,
      contactEmail: dept.contactEmail,
      slaHours: dept.slaHours,
    });
    deptIdMap.set(dept.id, String(created._id));
  }

  const archiveOwnerId = new mongoose.Types.ObjectId();
  const complaintIdMap = new Map<string, string>();
  for (const cmp of SEED_COMPLAINTS) {
    const created = await ComplaintModel.create({
      complaintCode: cmp.complaintCode,
      title: cmp.title,
      description: cmp.description,
      category: cmp.category,
      image: cmp.image,
      location: cmp.location,
      latitude: cmp.latitude,
      longitude: cmp.longitude,
      priority: cmp.priority,
      status: cmp.status,
      reportedBy: archiveOwnerId,
      reporterName: cmp.reporterName,
      assignedDepartment: cmp.assignedDepartment ? deptIdMap.get(cmp.assignedDepartment) ?? null : null,
      departmentName: cmp.departmentName,
      rejectionReason: cmp.rejectionReason,
      createdAt: new Date(cmp.createdAt),
      updatedAt: new Date(cmp.updatedAt),
    });
    complaintIdMap.set(cmp.id, String(created._id));
  }

  for (const entry of SEED_HISTORY) {
    const mappedId = complaintIdMap.get(entry.complaintId);
    if (!mappedId) continue;
    await ComplaintHistoryModel.create({
      complaintId: mappedId,
      previousStatus: entry.previousStatus,
      newStatus: entry.newStatus,
      updatedBy: entry.updatedBy,
      updatedByName: entry.updatedByName,
      updatedByRole: entry.updatedByRole,
      remarks: entry.remarks,
      timestamp: new Date(entry.timestamp),
    });
  }
}

function mapMongoUser(doc: any): UserRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    role: doc.role as UserRole,
    phone: doc.phone || '',
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapMongoDepartment(doc: any): DepartmentRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    description: doc.description,
    contactEmail: doc.contactEmail,
    slaHours: Number(doc.slaHours),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapMongoComplaint(doc: any): ComplaintRecord {
  return {
    id: String(doc._id),
    complaintCode: doc.complaintCode,
    title: doc.title,
    description: doc.description,
    category: doc.category as ComplaintCategory,
    image: doc.image ?? null,
    location: doc.location,
    latitude: typeof doc.latitude === 'number' ? doc.latitude : null,
    longitude: typeof doc.longitude === 'number' ? doc.longitude : null,
    priority: doc.priority as ComplaintPriority,
    status: doc.status as ComplaintStatus,
    reportedBy: String(doc.reportedBy),
    reporterName: doc.reporterName,
    assignedDepartment: doc.assignedDepartment ? String(doc.assignedDepartment) : null,
    departmentName: doc.departmentName ?? null,
    rejectionReason: doc.rejectionReason ?? null,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt),
  };
}

function mapMongoHistory(doc: any): ComplaintHistoryRecord {
  return {
    id: String(doc._id),
    complaintId: String(doc.complaintId),
    previousStatus: (doc.previousStatus ?? null) as ComplaintStatus | null,
    newStatus: doc.newStatus as ComplaintStatus,
    updatedBy: doc.updatedBy,
    updatedByName: doc.updatedByName,
    updatedByRole: doc.updatedByRole as UserRole,
    remarks: doc.remarks,
    timestamp: doc.timestamp instanceof Date ? doc.timestamp.toISOString() : String(doc.timestamp),
  };
}

// --- Users ---

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const normalized = email.trim().toLowerCase();
  if (mode === 'mongodb') {
    const doc = await UserModel.findOne({ email: normalized }).lean();
    return doc ? mapMongoUser(doc) : null;
  }
  const db = getLocalDb();
  return db.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await UserModel.findById(id).lean();
    return doc ? mapMongoUser(doc) : null;
  }
  const db = getLocalDb();
  return db.users.find((u) => u.id === id) ?? null;
}

export async function hasAnyAdminUser(): Promise<boolean> {
  if (mode === 'mongodb') {
    const count = await UserModel.countDocuments({ role: 'admin' });
    return count > 0;
  }
  const db = getLocalDb();
  return db.users.some((u) => u.role === 'admin');
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
}): Promise<UserRecord> {
  const normalizedEmail = input.email.trim().toLowerCase();
  if (mode === 'mongodb') {
    const doc = await UserModel.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      role: input.role,
      phone: input.phone?.trim() || '',
    });
    return mapMongoUser(doc.toObject());
  }
  const db = getLocalDb();
  const user: UserRecord = {
    id: `usr-${crypto.randomUUID()}`,
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash: input.passwordHash,
    role: input.role,
    phone: input.phone?.trim() || '',
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  saveLocalDb(db);
  return user;
}

// --- Departments ---

export async function listDepartments(): Promise<DepartmentRecord[]> {
  if (mode === 'mongodb') {
    const docs = await DepartmentModel.find().sort({ name: 1 }).lean();
    return docs.map(mapMongoDepartment);
  }
  return [...getLocalDb().departments].sort((a, b) => a.name.localeCompare(b.name));
}

export async function findDepartmentById(id: string): Promise<DepartmentRecord | null> {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await DepartmentModel.findById(id).lean();
    return doc ? mapMongoDepartment(doc) : null;
  }
  return getLocalDb().departments.find((d) => d.id === id) ?? null;
}

export async function createDepartment(input: {
  name: string;
  description: string;
  contactEmail: string;
  slaHours: number;
}): Promise<DepartmentRecord> {
  if (mode === 'mongodb') {
    const doc = await DepartmentModel.create({
      name: input.name.trim(),
      description: input.description.trim(),
      contactEmail: input.contactEmail.trim().toLowerCase(),
      slaHours: input.slaHours,
    });
    return mapMongoDepartment(doc.toObject());
  }
  const db = getLocalDb();
  const dept: DepartmentRecord = {
    id: `dept-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    description: input.description.trim(),
    contactEmail: input.contactEmail.trim().toLowerCase(),
    slaHours: input.slaHours,
    createdAt: new Date().toISOString(),
  };
  db.departments.push(dept);
  saveLocalDb(db);
  return dept;
}

export async function updateDepartment(
  id: string,
  updates: Partial<Pick<DepartmentRecord, 'name' | 'description' | 'contactEmail' | 'slaHours'>>
): Promise<DepartmentRecord | null> {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await DepartmentModel.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    return doc ? mapMongoDepartment(doc) : null;
  }
  const db = getLocalDb();
  const idx = db.departments.findIndex((d) => d.id === id);
  if (idx === -1) return null;
  db.departments[idx] = { ...db.departments[idx], ...updates };
  // Keep denormalized departmentName synced on complaints
  if (updates.name) {
    for (const c of db.complaints) {
      if (c.assignedDepartment === id) {
        c.departmentName = updates.name;
      }
    }
  }
  saveLocalDb(db);
  return db.departments[idx];
}

// --- Complaints ---

export interface ComplaintFilterOptions {
  category?: ComplaintCategory;
  priority?: ComplaintPriority;
  status?: ComplaintStatus;
  departmentId?: string;
  reportedBy?: string;
  search?: string;
}

export async function listComplaints(
  filters: ComplaintFilterOptions = {}
): Promise<ComplaintRecord[]> {
  if (mode === 'mongodb') {
    const query: Record<string, unknown> = {};
    if (filters.category) query.category = filters.category;
    if (filters.priority) query.priority = filters.priority;
    if (filters.status) query.status = filters.status;
    if (filters.departmentId && mongoose.isValidObjectId(filters.departmentId)) {
      query.assignedDepartment = filters.departmentId;
    }
    if (filters.reportedBy && mongoose.isValidObjectId(filters.reportedBy)) {
      query.reportedBy = filters.reportedBy;
    }
    const docs = await ComplaintModel.find(query).sort({ createdAt: -1 }).lean();
    let results = docs.map(mapMongoComplaint);
    if (filters.search) {
      const q = filters.search.trim().toLowerCase();
      results = results.filter(
        (c) =>
          c.complaintCode.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      );
    }
    return results;
  }

  let results = [...getLocalDb().complaints];
  if (filters.category) results = results.filter((c) => c.category === filters.category);
  if (filters.priority) results = results.filter((c) => c.priority === filters.priority);
  if (filters.status) results = results.filter((c) => c.status === filters.status);
  if (filters.departmentId) {
    results = results.filter((c) => c.assignedDepartment === filters.departmentId);
  }
  if (filters.reportedBy) {
    results = results.filter((c) => c.reportedBy === filters.reportedBy);
  }
  if (filters.search) {
    const q = filters.search.trim().toLowerCase();
    results = results.filter(
      (c) =>
        c.complaintCode.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }
  return results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function findComplaintByIdOrCode(
  identifier: string
): Promise<ComplaintRecord | null> {
  const clean = identifier.trim();
  if (!clean) return null;
  if (mode === 'mongodb') {
    const byCode = await ComplaintModel.findOne({
      complaintCode: clean.toUpperCase(),
    }).lean();
    if (byCode) return mapMongoComplaint(byCode);
    if (mongoose.isValidObjectId(clean)) {
      const byId = await ComplaintModel.findById(clean).lean();
      if (byId) return mapMongoComplaint(byId);
    }
    return null;
  }
  const db = getLocalDb();
  return (
    db.complaints.find(
      (c) => c.id === clean || c.complaintCode.toUpperCase() === clean.toUpperCase()
    ) ?? null
  );
}

async function nextComplaintCode(): Promise<string> {
  const year = new Date().getFullYear();
  if (mode === 'mongodb') {
    const count = await ComplaintModel.countDocuments();
    let seq = count + 1;
    let code = `FMC-${year}-${String(seq).padStart(4, '0')}`;
    while (await ComplaintModel.exists({ complaintCode: code })) {
      seq += 1;
      code = `FMC-${year}-${String(seq).padStart(4, '0')}`;
    }
    return code;
  }
  const db = getLocalDb();
  db.sequence += 1;
  return `FMC-${year}-${String(db.sequence).padStart(4, '0')}`;
}

export async function createComplaintWithHistory(input: {
  title: string;
  description: string;
  category: ComplaintCategory;
  image: string | null;
  location: string;
  latitude: number | null;
  longitude: number | null;
  priority: ComplaintPriority;
  reportedBy: string;
  reporterName: string;
}): Promise<{ complaint: ComplaintRecord; history: ComplaintHistoryRecord[] }> {
  const code = await nextComplaintCode();
  const nowIso = new Date().toISOString();

  if (mode === 'mongodb') {
    const doc = await ComplaintModel.create({
      complaintCode: code,
      title: input.title,
      description: input.description,
      category: input.category,
      image: input.image,
      location: input.location,
      latitude: input.latitude,
      longitude: input.longitude,
      priority: input.priority,
      status: 'Submitted',
      reportedBy: input.reportedBy,
      reporterName: input.reporterName,
      assignedDepartment: null,
      departmentName: null,
      rejectionReason: null,
    });
    const histDoc = await ComplaintHistoryModel.create({
      complaintId: doc._id,
      previousStatus: null,
      newStatus: 'Submitted',
      updatedBy: input.reportedBy,
      updatedByName: input.reporterName,
      updatedByRole: 'citizen',
      remarks: 'Complaint submitted with issue details and location.',
      timestamp: new Date(nowIso),
    });
    return {
      complaint: mapMongoComplaint(doc.toObject()),
      history: [mapMongoHistory(histDoc.toObject())],
    };
  }

  const db = getLocalDb();
  const complaint: ComplaintRecord = {
    id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
    complaintCode: code,
    title: input.title,
    description: input.description,
    category: input.category,
    image: input.image,
    location: input.location,
    latitude: input.latitude,
    longitude: input.longitude,
    priority: input.priority,
    status: 'Submitted',
    reportedBy: input.reportedBy,
    reporterName: input.reporterName,
    assignedDepartment: null,
    departmentName: null,
    rejectionReason: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const historyEntry: ComplaintHistoryRecord = {
    id: `hist-${crypto.randomUUID().slice(0, 8)}`,
    complaintId: complaint.id,
    previousStatus: null,
    newStatus: 'Submitted',
    updatedBy: input.reportedBy,
    updatedByName: input.reporterName,
    updatedByRole: 'citizen',
    remarks: 'Complaint submitted with issue details and location.',
    timestamp: nowIso,
  };
  db.complaints.push(complaint);
  db.history.push(historyEntry);
  saveLocalDb(db);
  return { complaint, history: [historyEntry] };
}

export async function getComplaintHistory(
  complaintId: string
): Promise<ComplaintHistoryRecord[]> {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(complaintId)) return [];
    const docs = await ComplaintHistoryModel.find({ complaintId })
      .sort({ timestamp: 1 })
      .lean();
    return docs.map(mapMongoHistory);
  }
  return getLocalDb()
    .history.filter((h) => h.complaintId === complaintId)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

export async function updateComplaintByAdmin(input: {
  complaintId: string;
  newStatus: ComplaintStatus;
  assignedDepartment: string | null;
  departmentName: string | null;
  priority: ComplaintPriority;
  rejectionReason: string | null;
  remarks: string;
  adminId: string;
  adminName: string;
}): Promise<{ complaint: ComplaintRecord; history: ComplaintHistoryRecord[] } | null> {
  const existing = await findComplaintByIdOrCode(input.complaintId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();

  if (mode === 'mongodb') {
    const updated = await ComplaintModel.findByIdAndUpdate(
      existing.id,
      {
        $set: {
          status: input.newStatus,
          assignedDepartment: input.assignedDepartment,
          departmentName: input.departmentName,
          priority: input.priority,
          rejectionReason: input.rejectionReason,
        },
      },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) return null;

    await ComplaintHistoryModel.create({
      complaintId: existing.id,
      previousStatus: existing.status,
      newStatus: input.newStatus,
      updatedBy: input.adminId,
      updatedByName: input.adminName,
      updatedByRole: 'admin',
      remarks: input.remarks,
      timestamp: new Date(nowIso),
    });

    const history = await getComplaintHistory(existing.id);
    return { complaint: mapMongoComplaint(updated), history };
  }

  const db = getLocalDb();
  const idx = db.complaints.findIndex((c) => c.id === existing.id);
  if (idx === -1) return null;
  const previousStatus = db.complaints[idx].status;
  db.complaints[idx] = {
    ...db.complaints[idx],
    status: input.newStatus,
    assignedDepartment: input.assignedDepartment,
    departmentName: input.departmentName,
    priority: input.priority,
    rejectionReason: input.rejectionReason,
    updatedAt: nowIso,
  };
  db.history.push({
    id: `hist-${crypto.randomUUID().slice(0, 8)}`,
    complaintId: existing.id,
    previousStatus,
    newStatus: input.newStatus,
    updatedBy: input.adminId,
    updatedByName: input.adminName,
    updatedByRole: 'admin',
    remarks: input.remarks,
    timestamp: nowIso,
  });
  saveLocalDb(db);
  const history = await getComplaintHistory(existing.id);
  return { complaint: db.complaints[idx], history };
}

export async function deleteComplaintById(complaintId: string): Promise<boolean> {
  if (mode === 'mongodb') {
    if (!mongoose.isValidObjectId(complaintId)) return false;
    const deleted = await ComplaintModel.findByIdAndDelete(complaintId);
    if (!deleted) return false;
    await ComplaintHistoryModel.deleteMany({ complaintId });
    return true;
  }
  const db = getLocalDb();
  const idx = db.complaints.findIndex((c) => c.id === complaintId);
  if (idx === -1) return false;
  db.complaints.splice(idx, 1);
  db.history = db.history.filter((h) => h.complaintId !== complaintId);
  saveLocalDb(db);
  return true;
}
