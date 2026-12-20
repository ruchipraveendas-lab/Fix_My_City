import { Router, type Request, type Response } from 'express';
import { body, validationResult } from 'express-validator';
import {
  createDepartment,
  findDepartmentById,
  listComplaints,
  listDepartments,
  updateDepartment,
} from '../store/repository.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';

const router = Router();

// Public list of municipal departments with live active/resolved counts
router.get('/', async (_req: Request, res: Response) => {
  try {
    const [departments, complaints] = await Promise.all([listDepartments(), listComplaints()]);
    const enriched = departments.map((dept) => {
      const assigned = complaints.filter((c) => c.assignedDepartment === dept.id);
      const resolved = assigned.filter((c) => c.status === 'Resolved').length;
      const active = assigned.filter((c) =>
        ['Assigned', 'In Progress', 'Under Review'].includes(c.status)
      ).length;
      return {
        ...dept,
        assignedCount: assigned.length,
        resolvedCount: resolved,
        activeCount: active,
      };
    });
    res.json({ departments: enriched });
  } catch {
    res.status(500).json({ error: 'Unable to load departments.' });
  }
});

router.post(
  '/',
  requireAuth,
  requireAdmin,
  [
    body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Department name is required.'),
    body('description')
      .isString()
      .trim()
      .isLength({ min: 8, max: 400 })
      .withMessage('Provide a short department description.'),
    body('contactEmail').isEmail().normalizeEmail().withMessage('Enter a valid contact email.'),
    body('slaHours').isInt({ min: 1, max: 720 }).withMessage('SLA target must be between 1 and 720 hours.'),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ error: errors.array()[0].msg });
      return;
    }
    try {
      const { name, description, contactEmail, slaHours } = req.body as {
        name: string;
        description: string;
        contactEmail: string;
        slaHours: number;
      };
      const existing = (await listDepartments()).find(
        (d) => d.name.toLowerCase() === name.trim().toLowerCase()
      );
      if (existing) {
        res.status(409).json({ error: 'A department with that name already exists.' });
        return;
      }
      const department = await createDepartment({
        name,
        description,
        contactEmail,
        slaHours: Number(slaHours),
      });
      res.status(201).json({ department });
    } catch {
      res.status(500).json({ error: 'Unable to create department.' });
    }
  }
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const deptId = String(req.params.id || '').trim();
      const existing = await findDepartmentById(deptId);
      if (!existing) {
        res.status(404).json({ error: 'Department not found.' });
        return;
      }
      const updates: {
        name?: string;
        description?: string;
        contactEmail?: string;
        slaHours?: number;
      } = {};
      if (typeof req.body.name === 'string' && req.body.name.trim().length >= 2) {
        updates.name = req.body.name.trim().slice(0, 100);
      }
      if (typeof req.body.description === 'string' && req.body.description.trim().length >= 8) {
        updates.description = req.body.description.trim().slice(0, 400);
      }
      if (typeof req.body.contactEmail === 'string' && req.body.contactEmail.includes('@')) {
        updates.contactEmail = req.body.contactEmail.trim().toLowerCase();
      }
      if (req.body.slaHours !== undefined) {
        const num = Number(req.body.slaHours);
        if (Number.isInteger(num) && num >= 1 && num <= 720) {
          updates.slaHours = num;
        }
      }
      const updated = await updateDepartment(deptId, updates);
      res.json({ department: updated });
    } catch {
      res.status(500).json({ error: 'Unable to update department.' });
    }
  }
);

export default router;
