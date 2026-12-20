import { Router, type Request, type Response } from 'express';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
} from '../types.ts';
import { getStorageEngine, listComplaints, listDepartments } from '../store/repository.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';

const router = Router();

// Public aggregate metrics for the civic landing overview
router.get('/public', async (_req: Request, res: Response) => {
  try {
    const [complaints, departments] = await Promise.all([listComplaints(), listDepartments()]);
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const inProgress = complaints.filter((c) =>
      ['Under Review', 'Assigned', 'In Progress'].includes(c.status)
    ).length;
    const submitted = complaints.filter((c) => c.status === 'Submitted').length;
    const validDenominator = complaints.filter((c) => c.status !== 'Rejected').length;
    const resolutionRate = validDenominator > 0 ? Math.round((resolved / validDenominator) * 100) : 0;

    res.json({
      total,
      resolved,
      inProgress,
      submitted,
      resolutionRate,
      departmentCount: departments.length,
    });
  } catch {
    res.status(500).json({ error: 'Unable to compute public analytics.' });
  }
});

// Admin analytical breakdown for Recharts dashboards
router.get('/admin', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const [complaints, departments] = await Promise.all([listComplaints(), listDepartments()]);

    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const active = complaints.filter((c) =>
      ['Submitted', 'Under Review', 'Assigned', 'In Progress'].includes(c.status)
    ).length;
    const rejected = complaints.filter((c) => c.status === 'Rejected').length;
    const criticalOpen = complaints.filter(
      (c) =>
        (c.priority === 'Critical' || c.priority === 'High') &&
        !['Resolved', 'Rejected'].includes(c.status)
    ).length;
    const validDenominator = total - rejected;
    const resolutionRate = validDenominator > 0 ? Math.round((resolved / validDenominator) * 100) : 0;

    const byCategory = COMPLAINT_CATEGORIES.map((category) => {
      const items = complaints.filter((c) => c.category === category);
      return {
        category,
        total: items.length,
        resolved: items.filter((c) => c.status === 'Resolved').length,
        open: items.filter((c) => !['Resolved', 'Rejected'].includes(c.status)).length,
      };
    });

    const byStatus = COMPLAINT_STATUSES.map((status) => ({
      status,
      count: complaints.filter((c) => c.status === status).length,
    }));

    const byPriority = COMPLAINT_PRIORITIES.map((priority) => ({
      priority,
      count: complaints.filter((c) => c.priority === priority).length,
    }));

    const byDepartment = departments.map((dept) => {
      const items = complaints.filter((c) => c.assignedDepartment === dept.id);
      const deptResolved = items.filter((c) => c.status === 'Resolved').length;
      const denom = items.filter((c) => c.status !== 'Rejected').length;
      return {
        id: dept.id,
        name: dept.name,
        slaHours: dept.slaHours,
        assigned: items.length,
        resolved: deptResolved,
        active: items.filter((c) => !['Resolved', 'Rejected'].includes(c.status)).length,
        rate: denom > 0 ? Math.round((deptResolved / denom) * 100) : 0,
      };
    });

    // Build chronological trend by month-day bucket using real timestamps
    const trendMap = new Map<string, { label: string; reported: number; resolved: number }>();
    const sorted = [...complaints].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    for (const c of sorted) {
      const d = new Date(c.createdAt);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
      const bucket = trendMap.get(key) ?? { label, reported: 0, resolved: 0 };
      bucket.reported += 1;
      if (c.status === 'Resolved') bucket.resolved += 1;
      trendMap.set(key, bucket);
    }

    res.json({
      storageEngine: getStorageEngine(),
      summary: {
        total,
        resolved,
        active,
        rejected,
        criticalOpen,
        resolutionRate,
      },
      byCategory,
      byStatus,
      byPriority,
      byDepartment,
      trend: Array.from(trendMap.values()),
    });
  } catch {
    res.status(500).json({ error: 'Unable to compute admin analytics.' });
  }
});

export default router;
