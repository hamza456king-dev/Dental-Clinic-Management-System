import crypto from 'crypto';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { auditLogs } from '../db/schema.ts';

const GENESIS_HASH = '0'.repeat(64);

function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(',')}}`;
}

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export interface AuditEntryInput {
  clinicId: string;
  actorUserId?: string | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeState?: unknown;
  afterState?: unknown;
  reason?: string | null;
}

function computeEntryHash(prevHash: string, seq: number, payloadHash: string, createdAt: string): string {
  return sha256(`${prevHash}|${seq}|${payloadHash}|${createdAt}`);
}

export async function appendAuditLog(
  tx: typeof db,
  input: AuditEntryInput,
): Promise<typeof auditLogs.$inferSelect> {
  const [prev] = await tx
    .select({
      chainSeq: auditLogs.chainSeq,
      entryHash: auditLogs.entryHash,
    })
    .from(auditLogs)
    .where(eq(auditLogs.clinicId, input.clinicId))
    .orderBy(desc(auditLogs.chainSeq), desc(auditLogs.createdAt))
    .limit(1);

  const chainSeq = (prev?.chainSeq ?? 0) + 1;
  const prevHash = prev?.entryHash || GENESIS_HASH;
  const createdAt = new Date().toISOString();

  const payloadHash = sha256(
    canonicalize({
      clinicId: input.clinicId,
      actorUserId: input.actorUserId ?? null,
      actorEmail: input.actorEmail,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeState: input.beforeState ?? null,
      afterState: input.afterState ?? null,
      reason: input.reason ?? null,
    }),
  );
  const entryHash = computeEntryHash(prevHash, chainSeq, payloadHash, createdAt);

  const [inserted] = await tx
    .insert(auditLogs)
    .values({
      clinicId: input.clinicId,
      actorUserId: input.actorUserId ?? null,
      actorEmail: input.actorEmail,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeState: input.beforeState ?? null,
      afterState: input.afterState ?? null,
      reason: input.reason ?? null,
      chainSeq,
      payloadHash,
      prevHash,
      entryHash,
      createdAt,
    })
    .returning();

  return inserted;
}

export interface AuditVerificationResult {
  valid: boolean;
  totalChecked: number;
  brokenAtSeq: number | null;
  brokenId: string | null;
  reason: string | null;
  verifiedAt: string;
}

export async function verifyAuditChain(clinicId: string): Promise<AuditVerificationResult> {
  const rows = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.clinicId, clinicId))
    .orderBy(asc(auditLogs.chainSeq), asc(auditLogs.createdAt));

  let expectedPrevHash = GENESIS_HASH;
  let expectedSeq = 1;
  let checked = 0;

  for (const row of rows) {
    // Rows without hash chain (legacy migrated rows if any) are skipped safely
    if (row.chainSeq === null || row.chainSeq === undefined || !row.entryHash || !row.payloadHash) {
      continue;
    }
    checked += 1;

    if (row.chainSeq !== expectedSeq) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: `Sequence gap detected: expected ${expectedSeq}, found ${row.chainSeq}`,
        verifiedAt: new Date().toISOString(),
      };
    }

    if (row.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: 'Previous hash mismatch — chain link broken',
        verifiedAt: new Date().toISOString(),
      };
    }

    const recomputedPayload = sha256(
      canonicalize({
        clinicId: row.clinicId,
        actorUserId: row.actorUserId ?? null,
        actorEmail: row.actorEmail,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        beforeState: row.beforeState ?? null,
        afterState: row.afterState ?? null,
        reason: row.reason ?? null,
      }),
    );

    if (recomputedPayload !== row.payloadHash) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: 'Payload hash mismatch — record content was modified',
        verifiedAt: new Date().toISOString(),
      };
    }

    const recomputedEntry = computeEntryHash(row.prevHash, row.chainSeq, row.payloadHash, row.createdAt);
    if (recomputedEntry !== row.entryHash) {
      return {
        valid: false,
        totalChecked: checked,
        brokenAtSeq: row.chainSeq,
        brokenId: row.id,
        reason: 'Entry hash mismatch — hash signature invalid',
        verifiedAt: new Date().toISOString(),
      };
    }

    expectedPrevHash = row.entryHash;
    expectedSeq += 1;
  }

  return {
    valid: true,
    totalChecked: checked,
    brokenAtSeq: null,
    brokenId: null,
    reason: null,
    verifiedAt: new Date().toISOString(),
  };
}
