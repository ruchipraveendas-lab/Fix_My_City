import fs from 'fs';
import { Router, type Request, type Response } from 'express';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintStatus,
} from '../types.ts';
import {
  createComplaintWithHistory,
  deleteComplaintById,
  findComplaintByIdOrCode,
  findDepartmentById,
  getComplaintHistory,
  listComplaints,
  updateComplaintByAdmin,
} from '../store/repository.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { complaintPhotoUpload, resolveSafeUploadPath } from '../middleware/upload.ts';

const router = Router();

function isCategory(value: unknown): value is ComplaintCategory {
  return typeof value === 'string' && COMPLAINT_CATEGORIES.includes(value as ComplaintCategory);
}

function isPriority(value: unknown): value is ComplaintPriority {
  return typeof value === 'string' && COMPLAINT_PRIORITIES.includes(value as ComplaintPriority);
}

function isStatus(value: unknown): value is ComplaintStatus {
  return typeof value === 'string' && COMPLAINT_STATUSES.includes(value as ComplaintStatus);
}

function parseCoordinate(raw: unknown, min: number, max: number): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Number(num.toFixed(6));
}

function redactForPublic<T extends { reportedBy: string }>(complaint: T) {
  const { reportedBy: _hidden, ...safe } = complaint;
  return safe;
}

// Public recent civic ledger (no reporter PII or account IDs)
router.get('/public', async (req: Request, res: Response) => {
  try {
    const category = isCategory(req.query.category) ? req.query.category : undefined;
    const status = isStatus(req.query.status) ? req.query.status : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : undefined;

    const complaints = await listComplaints({ category, status, search });
    res.json({
      complaints: complaints.slice(0, 24).map(redactForPublic),
    });
  } catch {
    res.status(500).json({ error: 'Unable to load public civic reports.' });
  }
});

// Citizen's own complaints — ownership enforced on the server
router.get('/mine', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const status = isStatus(req.query.status) ? req.query.status : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : undefined;
    const complaints = await listComplaints({
      reportedBy: req.user!.id,
      status,
      search,
    });
    res.json({ complaints });
  } catch {
    res.status(500).json({ error: 'Unable to load your complaints.' });
  }
});

// Admin list of all complaints with multi-dimensional filtering
router.get('/', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const category = isCategory(req.query.category) ? req.query.category : undefined;
    const priority = isPriority(req.query.priority) ? req.query.priority : undefined;
    const status = isStatus(req.query.status) ? req.query.status : undefined;
    const departmentId =
      typeof req.query.departmentId === 'string' && req.query.departmentId.trim()
        ? req.query.departmentId.trim()
        : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : undefined;

    const complaints = await listComplaints({
      category,
      priority,
      status,
      departmentId,
      search,
    });
    res.json({ complaints });
  } catch {
    res.status(500).json({ error: 'Unable to load complaints.' });
  }
});

// Create a new citizen complaint (with optional uploaded photograph)
router.post(
  '/',
  requireAuth,
  (req: AuthenticatedRequest, res: Response, next) => {
    complaintPhotoUpload.single('photo')(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to upload photograph. Max 5 MB JPG/PNG/WebP.';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res: Response) => {
    const cleanupUploadedFile = () => {
      if (req.file?.filename) {
        const safePath = resolveSafeUploadPath(req.file.filename);
        if (safePath && fs.existsSync(safePath)) {
          fs.unlinkSync(safePath);
        }
      }
    };

    try {
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      const description =
        typeof req.body.description === 'string' ? req.body.description.trim() : '';
      const location = typeof req.body.location === 'string' ? req.body.location.trim() : '';
      const category = req.body.category;
      const priority = isPriority(req.body.priority) ? req.body.priority : 'Medium';

      if (title.length < 5 || title.length > 140) {
        cleanupUploadedFile();
        res.status(400).json({ error: 'Issue title must be between 5 and 140 characters.' });
        return;
      }
      if (description.length < 15 || description.length > 2000) {
        cleanupUploadedFile();
        res
          .status(400)
          .json({ error: 'Please provide a clear description (15–2000 characters).' });
        return;
      }
      if (location.length < 4 || location.length > 240) {
        cleanupUploadedFile();
        res.status(400).json({ error: 'Please enter a valid street address or landmark.' });
        return;
      }
      if (!isCategory(category)) {
        cleanupUploadedFile();
        res.status(400).json({ error: 'Please choose a valid issue category.' });
        return;
      }

      const latitude = parseCoordinate(req.body.latitude, -90, 90);
      const longitude = parseCoordinate(req.body.longitude, -180, 180);
      const imageUrl = req.file ? `/api/uploads/${req.file.filename}` : null;

      const { complaint, history } = await createComplaintWithHistory({
        title,
        description,
        category,
        image: imageUrl,
        location,
        latitude,
        longitude,
        priority,
        reportedBy: req.user!.id,
        reporterName: req.user!.name,
      });

      res.status(201).json({ complaint, history });
    } catch {
      cleanupUploadedFile();
      res.status(500).json({ error: 'Unable to submit complaint right now.' });
    }
  }
);

// Track a specific complaint by public ID (e.g. FMC-2026-0001) or internal ID
router.get('/:identifier', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const identifier = String(req.params.identifier || '').trim();
    const complaint = await findComplaintByIdOrCode(identifier);
    if (!complaint) {
      res.status(404).json({ error: 'No complaint found with that tracking ID.' });
      return;
    }

    const history = await getComplaintHistory(complaint.id);
    const isOwnerOrAdmin =
      req.user && (req.user.role === 'admin' || req.user.id === complaint.reportedBy);

    res.json({
      complaint: isOwnerOrAdmin ? complaint : redactForPublic(complaint),
      history: history.map((h) => ({
        ...h,
        updatedBy: isOwnerOrAdmin ? h.updatedBy : h.updatedByRole,
      })),
      canManage: Boolean(req.user && req.user.role === 'admin'),
      isOwner: Boolean(req.user && req.user.id === complaint.reportedBy),
    });
  } catch {
    res.status(500).json({ error: 'Unable to load complaint details.' });
  }
});

// Admin workflow update: status transition, department assignment, priority, and timeline remarks
router.patch(
  '/:id/manage',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const complaintId = String(req.params.id || '').trim();
      const existing = await findComplaintByIdOrCode(complaintId);
      if (!existing) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }

      const newStatus = isStatus(req.body.status) ? req.body.status : existing.status;
      const priority = isPriority(req.body.priority) ? req.body.priority : existing.priority;
      const remarksInput = typeof req.body.remarks === 'string' ? req.body.remarks.trim() : '';
      const rawDepartmentId =
        req.body.departmentId === null || req.body.departmentId === ''
          ? null
          : typeof req.body.departmentId === 'string'
            ? req.body.departmentId.trim()
            : existing.assignedDepartment;

      let departmentName: string | null = null;
      let assignedDepartment: string | null = null;

      if (rawDepartmentId) {
        const dept = await findDepartmentById(rawDepartmentId);
        if (!dept) {
          res.status(400).json({ error: 'Selected department does not exist.' });
          return;
        }
        assignedDepartment = dept.id;
        departmentName = dept.name;
      }

      let rejectionReason: string | null = null;
      if (newStatus === 'Rejected') {
        const reason =
          typeof req.body.rejectionReason === 'string' && req.body.rejectionReason.trim()
            ? req.body.rejectionReason.trim()
            : remarksInput;
        if (reason.length < 8) {
          res
            .status(400)
            .json({ error: 'Please provide a clear rejection reason (at least 8 characters).' });
          return;
        }
        rejectionReason = reason.slice(0, 400);
      }

      const finalRemarks =
        remarksInput ||
        (newStatus === 'Rejected' && rejectionReason
          ? rejectionReason
          : departmentName && departmentName !== existing.departmentName
            ? `Assigned to ${departmentName}. Status set to ${newStatus}.`
            : `Complaint status updated from ${existing.status} to ${newStatus}.`);

      const updated = await updateComplaintByAdmin({
        complaintId: existing.id,
        newStatus,
        assignedDepartment,
        departmentName,
        priority,
        rejectionReason,
        remarks: finalRemarks.slice(0, 600),
        adminId: req.user!.id,
        adminName: req.user!.name,
      });

      if (!updated) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Unable to update complaint workflow.' });
    }
  }
);

// Citizen may delete their own Submitted complaint; Admin may delete any complaint
router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const complaintId = String(req.params.id || '').trim();
    const existing = await findComplaintByIdOrCode(complaintId);
    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const isAdmin = req.user!.role === 'admin';
    const isOwner = req.user!.id === existing.reportedBy;

    if (!isAdmin && !isOwner) {
      res.status(403).json({ error: 'You can only withdraw your own complaints.' });
      return;
    }
    if (!isAdmin && existing.status !== 'Submitted') {
      res.status(400).json({
        error: 'Complaints already under municipal review cannot be deleted.',
      });
      return;
    }

    const deleted = await deleteComplaintById(existing.id);
    if (!deleted) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    // Clean up local uploaded photograph if owned by upload storage
    if (existing.image && existing.image.startsWith('/api/uploads/')) {
      const filename = existing.image.replace('/api/uploads/', '');
      const safePath = resolveSafeUploadPath(filename);
      if (safePath && fs.existsSync(safePath)) {
        fs.unlinkSync(safePath);
      }
    }

    res.json({ deleted: true, id: existing.id });
  } catch {
    res.status(500).json({ error: 'Unable to delete complaint.' });
  }
});

export default router;
