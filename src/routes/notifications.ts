import { Router } from 'express';
import crypto from 'crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db, withTx } from '../db/index.ts';
import {
  appointments,
  notificationDeliveryLogs,
  notificationJobs,
  notificationTemplates,
  patientNotificationPreferences,
  patients,
} from '../db/schema.ts';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.ts';
import { recordAuditLog } from '../services/costing.ts';
import { getOptionalEnv } from '../lib/env.ts';

type DbExecutor = typeof db;

const SENSITIVE_MEDICAL_KEYWORDS = ['diagnosis', 'diagnoses', 'medication', 'prescription', 'allerg', 'caries', 'تشخيص', 'دواء', 'حساسية'];

export async function ensureDefaultReminderTemplate(tx: DbExecutor, clinicId: string) {
  const existing = await tx
    .select()
    .from(notificationTemplates)
    .where(and(eq(notificationTemplates.clinicId, clinicId), eq(notificationTemplates.code, 'APPT_REMINDER_V1')))
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  }

  const [created] = await tx
    .insert(notificationTemplates)
    .values({
      clinicId,
      channel: 'whatsapp',
      code: 'APPT_REMINDER_V1',
      bodyAr: 'تذكير من {{clinic_name}}: لديكم موعد يوم {{date}} الساعة {{time}}. للتأكيد أو الإلغاء استخدم الرمز {{confirm_code}}.',
      bodyEn: 'Reminder from {{clinic_name}}: Your appointment is on {{date}} at {{time}}. Confirm/cancel code: {{confirm_code}}.',
      variablesSchema: ['clinic_name', 'date', 'time', 'confirm_code'],
      isActive: true,
    })
    .returning();

  return created;
}

export async function scheduleAppointmentReminders(
  tx: DbExecutor,
  params: {
    clinicId: string;
    appointmentId: string;
    patientId: string;
    startTime: Date | string;
  },
) {
  const template = await ensureDefaultReminderTemplate(tx, params.clinicId);
  const [pref] = await tx
    .select()
    .from(patientNotificationPreferences)
    .where(
      and(
        eq(patientNotificationPreferences.clinicId, params.clinicId),
        eq(patientNotificationPreferences.patientId, params.patientId),
        eq(patientNotificationPreferences.channel, 'whatsapp'),
      ),
    )
    .limit(1);

  const optedIn = Boolean(pref?.optInStatus);
  const windows: Array<{ label: '24h' | '3h'; offsetMs: number }> = [
    { label: '24h', offsetMs: 24 * 3600 * 1000 },
    { label: '3h', offsetMs: 3 * 3600 * 1000 },
  ];

  for (const w of windows) {
    const startMs = typeof params.startTime === 'string' ? new Date(params.startTime).getTime() : params.startTime.getTime();
    const scheduledFor = new Date(startMs - w.offsetMs).toISOString();
    const idempotencyKey = `appt-${params.appointmentId}-${w.label}`;
    await tx
      .insert(notificationJobs)
      .values({
        clinicId: params.clinicId,
        appointmentId: params.appointmentId,
        patientId: params.patientId,
        channel: 'whatsapp',
        templateId: template.id,
        windowLabel: w.label,
        scheduledFor,
        idempotencyKey,
        status: optedIn ? 'QUEUED' : 'SKIPPED',
        skipOrCancelReason: optedIn ? null : 'Opt-in disabled by default (patient consent required)',
      })
      .onConflictDoNothing();
  }
}

export async function cancelPendingAppointmentReminders(
  tx: DbExecutor,
  params: {
    clinicId: string;
    appointmentId: string;
    reason: string;
  },
) {
  await tx
    .update(notificationJobs)
    .set({
      status: 'CANCELLED',
      skipOrCancelReason: params.reason,
    })
    .where(
      and(
        eq(notificationJobs.clinicId, params.clinicId),
        eq(notificationJobs.appointmentId, params.appointmentId),
        eq(notificationJobs.status, 'QUEUED'),
      ),
    );
}

export const notificationsRouter = Router();

// Webhook endpoint (external provider callback — verified by signature, no user bearer auth)
notificationsRouter.post('/webhooks/notifications/:provider', async (req, res) => {
  try {
    const secret = getOptionalEnv('NOTIFICATION_WEBHOOK_SECRET');
    if (!secret) {
      res.status(503).json({ error: 'Notification webhook secret is not configured' });
      return;
    }
    const provided = String(req.header('x-webhook-signature') || '');
    const rawBody = (req as { rawBody?: Buffer }).rawBody;
    const hmacPayload = rawBody && rawBody.length > 0 ? rawBody : JSON.stringify(req.body);
    const expected = crypto.createHmac('sha256', secret).update(hmacPayload).digest('hex');
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid webhook signature' });
      return;
    }

    const { jobId, status, providerMessageId, responseCode, errorSummary } = req.body as {
      jobId: string;
      status: 'SENT' | 'FAILED';
      providerMessageId?: string;
      responseCode?: string;
      errorSummary?: string;
    };

    if (!jobId || (status !== 'SENT' && status !== 'FAILED')) {
      res.status(400).json({ error: 'Valid jobId and status (SENT|FAILED) are required' });
      return;
    }

    const updatedJob = await withTx(async (tx) => {
      const [job] = await tx.select().from(notificationJobs).where(eq(notificationJobs.id, jobId)).limit(1);
      if (!job) return null;

      const nextAttempt = job.attemptCount + 1;
      await tx
        .update(notificationJobs)
        .set({
          status,
          attemptCount: nextAttempt,
          skipOrCancelReason: errorSummary || null,
        })
        .where(eq(notificationJobs.id, job.id));

      await tx.insert(notificationDeliveryLogs).values({
        clinicId: job.clinicId,
        jobId: job.id,
        providerMessageId: providerMessageId || null,
        attemptNo: nextAttempt,
        responseCode: responseCode || (status === 'SENT' ? '200' : '502'),
        errorSummary: errorSummary || null,
      });

      await recordAuditLog(tx, {
        clinicId: job.clinicId,
        actorEmail: `webhook:${String(req.params.provider).slice(0, 64)}`,
        action: `NOTIFICATION_${status}`,
        entityType: 'notification_job',
        entityId: job.id,
        afterState: { status, responseCode, errorSummary },
      });

      return job;
    });

    if (!updatedJob) {
      res.status(404).json({ error: 'Notification job not found' });
      return;
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('Notification webhook failed:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

notificationsRouter.use(requireAuth);

notificationsRouter.get(
  '/patients/:id/notification-preferences',
  requirePermission('patients:read'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const prefs = await db
        .select()
        .from(patientNotificationPreferences)
        .where(
          and(
            eq(patientNotificationPreferences.clinicId, clinicId),
            eq(patientNotificationPreferences.patientId, patientId),
          ),
        );
      res.json({ preferences: prefs });
    } catch (error) {
      console.error('Load notification preferences failed:', error);
      res.status(500).json({ error: 'Failed to load preferences' });
    }
  },
);

notificationsRouter.patch(
  '/patients/:id/notification-preferences',
  requirePermission('patients:write'),
  async (req: AuthRequest, res) => {
    try {
      const clinicId = req.clinicId!;
      const patientId = String(req.params.id);
      const { channel = 'whatsapp', optInStatus } = req.body as { channel?: string; optInStatus: boolean };

      const [patient] = await db
        .select({ id: patients.id })
        .from(patients)
        .where(and(eq(patients.id, patientId), eq(patients.clinicId, clinicId)))
        .limit(1);
      if (!patient) {
        res.status(404).json({ error: 'Patient not found' });
        return;
      }

      const [saved] = await db
        .insert(patientNotificationPreferences)
        .values({
          clinicId,
          patientId,
          channel,
          optInStatus: Boolean(optInStatus),
          consentRecordedAt: optInStatus ? new Date().toISOString() : null,
          updatedBy: req.clinicUser!.id,
          updatedAt: new Date().toISOString(),
        })
        .onConflictDoUpdate({
          target: [
            patientNotificationPreferences.clinicId,
            patientNotificationPreferences.patientId,
            patientNotificationPreferences.channel,
          ],
          set: {
            optInStatus: Boolean(optInStatus),
            consentRecordedAt: optInStatus ? new Date().toISOString() : null,
            updatedBy: req.clinicUser!.id,
            updatedAt: new Date().toISOString(),
          },
        })
        .returning();

      // If patient opts in, upgrade any future SKIPPED jobs for upcoming scheduled appointments to QUEUED
      if (optInStatus) {
        const upcoming = await db
          .select()
          .from(appointments)
          .where(and(eq(appointments.clinicId, clinicId), eq(appointments.patientId, patientId)));
        const activeIds = new Set(
          upcoming
            .filter((a) => ['scheduled', 'confirmed'].includes(a.status) && new Date(a.startTime) > new Date())
            .map((a) => a.id),
        );
        const jobs = await db
          .select()
          .from(notificationJobs)
          .where(
            and(
              eq(notificationJobs.clinicId, clinicId),
              eq(notificationJobs.patientId, patientId),
              eq(notificationJobs.status, 'SKIPPED'),
            ),
          );
        for (const j of jobs) {
          if (activeIds.has(j.appointmentId)) {
            await db
              .update(notificationJobs)
              .set({ status: 'QUEUED', skipOrCancelReason: null })
              .where(eq(notificationJobs.id, j.id));
          }
        }
      }

      await recordAuditLog(db, {
        clinicId,
        actorUserId: req.clinicUser!.id,
        actorEmail: req.clinicUser!.email,
        action: 'NOTIFICATION_PREFERENCE_UPDATED',
        entityType: 'patient_notification_preference',
        entityId: saved.id,
        afterState: saved,
      });

      res.json({ preference: saved });
    } catch (error) {
      console.error('Update notification preferences failed:', error);
      res.status(500).json({ error: 'Failed to update notification preferences' });
    }
  },
);

notificationsRouter.get('/notification-templates', requirePermission('appointments:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    await ensureDefaultReminderTemplate(db, clinicId);
    const list = await db.select().from(notificationTemplates).where(eq(notificationTemplates.clinicId, clinicId));
    res.json({ templates: list });
  } catch (error) {
    console.error('Load templates failed:', error);
    res.status(500).json({ error: 'Failed to load templates' });
  }
});

notificationsRouter.post('/notification-templates', requirePermission('clinic:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const { code, channel = 'whatsapp', bodyAr, bodyEn, variablesSchema } = req.body as {
      code: string;
      channel?: string;
      bodyAr: string;
      bodyEn: string;
      variablesSchema?: string[];
    };

    if (!code || !bodyAr || !bodyEn) {
      res.status(400).json({ error: 'code, bodyAr, and bodyEn are required' });
      return;
    }

    const combined = `${bodyAr} ${bodyEn}`.toLowerCase();
    if (SENSITIVE_MEDICAL_KEYWORDS.some((kw) => combined.includes(kw))) {
      res.status(400).json({
        error: 'يُمنع تضمين أي بيانات طبية أو تشخيصات أو أدوية داخل قوالب التذكير حمايةً لخصوصية المريض.',
      });
      return;
    }

    const [created] = await db
      .insert(notificationTemplates)
      .values({
        clinicId,
        channel,
        code,
        bodyAr,
        bodyEn,
        variablesSchema: variablesSchema ?? ['clinic_name', 'date', 'time', 'confirm_code'],
      })
      .returning();

    res.status(201).json({ template: created });
  } catch (error) {
    console.error('Create template failed:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

notificationsRouter.get('/notifications/jobs', requirePermission('appointments:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const jobs = await db
      .select()
      .from(notificationJobs)
      .where(eq(notificationJobs.clinicId, clinicId))
      .orderBy(desc(notificationJobs.createdAt));

    const logs = await db
      .select()
      .from(notificationDeliveryLogs)
      .where(eq(notificationDeliveryLogs.clinicId, clinicId))
      .orderBy(desc(notificationDeliveryLogs.occurredAt));

    const prefs = await db
      .select()
      .from(patientNotificationPreferences)
      .where(eq(patientNotificationPreferences.clinicId, clinicId));

    res.json({
      jobs: jobs.map((j) => ({
        ...j,
        logs: logs.filter((l) => l.jobId === j.id),
      })),
      preferences: prefs,
    });
  } catch (error) {
    console.error('Load notification jobs failed:', error);
    res.status(500).json({ error: 'Failed to load notification jobs' });
  }
});

notificationsRouter.post('/notifications/jobs/:id/retry', requirePermission('appointments:manage'), async (req: AuthRequest, res) => {
  try {
    const clinicId = req.clinicId!;
    const jobId = String(req.params.id);

    const [job] = await db
      .select()
      .from(notificationJobs)
      .where(and(eq(notificationJobs.id, jobId), eq(notificationJobs.clinicId, clinicId)))
      .limit(1);

    if (!job) {
      res.status(404).json({ error: 'Notification job not found' });
      return;
    }
    if (job.status === 'CANCELLED' || job.status === 'SKIPPED') {
      res.status(400).json({ error: 'Cannot retry cancelled or skipped reminder job' });
      return;
    }
    if (job.attemptCount >= job.maxAttempts) {
      res.status(400).json({ error: 'Maximum retry attempts reached' });
      return;
    }

    const nextAttempt = job.attemptCount + 1;
    // Note: No external WhatsApp provider configured in P2 staging — mark QUEUED for provider dispatch & record retry attempt
    const hasProvider = Boolean(getOptionalEnv('WHATSAPP_PROVIDER_URL'));
    const newStatus = hasProvider ? 'SENT' : 'QUEUED';
    const [updated] = await db
      .update(notificationJobs)
      .set({
        attemptCount: nextAttempt,
        status: newStatus,
        skipOrCancelReason: hasProvider ? null : 'Queued for WhatsApp provider gateway dispatch',
      })
      .where(eq(notificationJobs.id, job.id))
      .returning();

    await db.insert(notificationDeliveryLogs).values({
      clinicId,
      jobId: job.id,
      attemptNo: nextAttempt,
      responseCode: hasProvider ? '200' : '202_QUEUED',
      errorSummary: hasProvider ? null : 'Awaiting WhatsApp provider configuration',
    });

    await recordAuditLog(db, {
      clinicId,
      actorUserId: req.clinicUser!.id,
      actorEmail: req.clinicUser!.email,
      action: 'NOTIFICATION_JOB_RETRIED',
      entityType: 'notification_job',
      entityId: job.id,
      afterState: { attemptNo: nextAttempt, status: newStatus },
    });

    res.json({ job: updated });
  } catch (error) {
    console.error('Retry notification job failed:', error);
    res.status(500).json({ error: 'Failed to retry notification job' });
  }
});
