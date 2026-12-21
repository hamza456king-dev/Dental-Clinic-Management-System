import { Router } from 'express';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.ts';
import {
  getArchiveCasesTable,
  getArchiveSummary,
  getCaseTrends,
  getTopTreatmentsTable,
  getTreatmentFrequency,
  resolveServerClinicTimezone,
  type ArchiveFilters,
} from '../services/archiveAnalytics.ts';

export const archiveRouter = Router();
archiveRouter.use(requireAuth);

function parseFilters(req: AuthRequest): ArchiveFilters {
  const q = req.query as Record<string, string | undefined>;
  const statusRaw = q.status;
  const status: ArchiveFilters['status'] =
    statusRaw === 'approved' || statusRaw === 'invoiced' ? statusRaw : 'all_approved';

  return {
    clinicId: req.clinicId!,
    dateFrom: q.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(q.dateFrom) ? q.dateFrom : undefined,
    dateTo: q.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(q.dateTo) ? q.dateTo : undefined,
    category: q.category || undefined,
    dentistId: q.dentistId || undefined,
    branchId: q.branchId || undefined,
    status,
    search: q.search || undefined,
    // Security & reporting accuracy: official report timezone is ALWAYS server-authoritative.
    timezone: resolveServerClinicTimezone(),
    months: q.months ? Number(q.months) : 12,
  };
}

archiveRouter.get('/archive/summary', requirePermission('reports:view'), async (req: AuthRequest, res) => {
  try {
    const data = await getArchiveSummary(parseFilters(req));
    res.json(data);
  } catch (error) {
    console.error('Archive summary failed:', error);
    res.status(500).json({ error: 'Failed to load archive analytics summary.' });
  }
});

archiveRouter.get('/archive/treatment-frequency', requirePermission('reports:view'), async (req: AuthRequest, res) => {
  try {
    const data = await getTreatmentFrequency(parseFilters(req));
    res.json(data);
  } catch (error) {
    console.error('Treatment frequency failed:', error);
    res.status(500).json({ error: 'Failed to load monthly treatment frequency.' });
  }
});

archiveRouter.get('/archive/case-trends', requirePermission('reports:view'), async (req: AuthRequest, res) => {
  try {
    const data = await getCaseTrends(parseFilters(req));
    res.json(data);
  } catch (error) {
    console.error('Case trends failed:', error);
    res.status(500).json({ error: 'Failed to load case growth trends.' });
  }
});

archiveRouter.get('/archive/treatments', requirePermission('reports:view'), async (req: AuthRequest, res) => {
  try {
    const rows = await getTopTreatmentsTable(parseFilters(req));
    res.json({ treatments: rows });
  } catch (error) {
    console.error('Archive treatments table failed:', error);
    res.status(500).json({ error: 'Failed to load treatment analytics table.' });
  }
});

archiveRouter.get('/archive/cases', requirePermission('reports:view'), async (req: AuthRequest, res) => {
  try {
    const q = req.query as Record<string, string | undefined>;
    const canReadPatients = (req.permissions ?? []).includes('patients:read');
    const data = await getArchiveCasesTable(parseFilters(req), {
      page: Number(q.page) || 1,
      pageSize: Number(q.pageSize) || 20,
      sortBy: q.sortBy,
      sortDir: q.sortDir === 'asc' ? 'asc' : 'desc',
      canReadPatients,
    });
    res.json(data);
  } catch (error) {
    console.error('Archive cases table failed:', error);
    res.status(500).json({ error: 'Failed to load archive case detail table.' });
  }
});
