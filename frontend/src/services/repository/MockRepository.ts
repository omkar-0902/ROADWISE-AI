import { hasPermission, isManagementRole } from '../../auth/rbac';
import { computePriorityScore } from '../../domain/priority';
import { isRecurrenceMatch } from '../../domain/recurrence';
import { isInspectionOverdue, validateTransition } from '../../domain/stateMachine';
import type {
  ActivityEvent,
  AnalyticsSummary,
  AuthSession,
  Crew,
  Detection,
  DetectionRun,
  Inspection,
  InspectionAssignment,
  InspectionMapMarker,
  Invitation,
  NormalizedBbox,
  Notification,
  Organisation,
  PaginatedResult,
  RecurrenceFlag,
  RepairTask,
  Road,
  Role,
  SensitivePlaceType,
  Severity,
  User,
  VerificationOutcome,
} from '../../types/domain';
import {
  RepositoryError,
  type CreateInspectionInput,
  type DataRepository,
  type InspectionEnriched,
  type InspectionListFilters,
  type RequestContext,
  type UploadedImageResult,
} from './DataRepository';
import { buildSeedDatabase, type SeedDatabase } from './seedData';

const STORAGE_KEY = 'roadwise_ai_demo_db_v1';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export class MockRepository implements DataRepository {
  private db: SeedDatabase;

  constructor(persist = true) {
    this.db = this.load(persist);
  }

  private load(persist: boolean): SeedDatabase {
    if (persist && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          return JSON.parse(raw) as SeedDatabase;
        }
      } catch {
        // Fallback to fresh seed
      }
    }
    const seeded = buildSeedDatabase();
    this.save(seeded, persist);
    return seeded;
  }

  private save(db: SeedDatabase = this.db, persist = true): void {
    if (persist && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      } catch {
        // Ignore storage quota errors in demo
      }
    }
  }

  resetDemoData(): void {
    this.db = buildSeedDatabase();
    this.save();
  }

  private requirePermission(ctx: RequestContext, perm: Parameters<typeof hasPermission>[1]): void {
    if (!hasPermission(ctx.role, perm)) {
      throw new RepositoryError('FORBIDDEN', 403, 'You do not have permission to perform this action.');
    }
  }

  private getActor(ctx: RequestContext): User {
    const user = this.db.users.find(
      (u) => u.id === ctx.userId && u.organisationId === ctx.organisationId
    );
    if (!user) {
      throw new RepositoryError('FORBIDDEN', 403, 'Authenticated user not found in organisation.');
    }
    return user;
  }

  private logActivity(
    ctx: RequestContext,
    entry: Omit<ActivityEvent, 'id' | 'organisationId' | 'actorId' | 'actorName' | 'actorRole' | 'createdAt' | 'isSample'>
  ): void {
    const actor = this.getActor(ctx);
    this.db.activityEvents.unshift({
      id: uid('act'),
      organisationId: ctx.organisationId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: ctx.role,
      createdAt: new Date().toISOString(),
      isSample: false,
      ...entry,
    });
  }

  private enrichInspection(inspection: Inspection): InspectionEnriched {
    const road = this.db.roads.find((r) => r.id === inspection.roadId)!;
    const submitter =
      this.db.users.find((u) => u.id === inspection.submittedBy) ??
      this.db.users.find((u) => u.organisationId === inspection.organisationId)!;
    const priority =
      this.db.prioritySnapshots.find((p) => p.inspectionId === inspection.id) ?? null;
    const detections = this.db.detections.filter((d) => d.inspectionId === inspection.id);
    const runs = this.db.detectionRuns
      .filter((r) => r.inspectionId === inspection.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const repairTask =
      this.db.repairTasks.find((t) => t.inspectionId === inspection.id) ?? null;
    const crew = repairTask
      ? this.db.crews.find((c) => c.id === repairTask.crewId) ?? null
      : null;
    const evidence = repairTask
      ? this.db.repairEvidences.find((e) => e.repairTaskId === repairTask.id) ?? null
      : null;
    const verificationDecisions = this.db.verificationDecisions
      .filter((v) => v.inspectionId === inspection.id)
      .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));
    const recurrenceFlags = this.db.recurrenceFlags.filter(
      (f) => f.newInspectionId === inspection.id || f.priorInspectionId === inspection.id
    );
    const isOverdue = isInspectionOverdue(inspection.status, repairTask?.dueDate);

    return {
      inspection,
      road,
      submitter,
      priority,
      detections,
      latestRun: runs[0] ?? null,
      repairTask,
      crew,
      evidence,
      verificationDecisions,
      recurrenceFlags,
      isOverdue,
    };
  }

  private recomputePriority(inspectionId: string): void {
    const ins = this.db.inspections.find((i) => i.id === inspectionId);
    if (!ins) return;
    const road = this.db.roads.find((r) => r.id === ins.roadId);
    if (!road) return;
    const hasConfirmedRecurrence = this.db.recurrenceFlags.some(
      (f) => f.newInspectionId === ins.id && f.status === 'confirmed'
    );
    const result = computePriorityScore({
      severity: ins.severity,
      roadImportance: road.roadImportance,
      sensitivePlaces: ins.sensitivePlaces,
      hasConfirmedRecurrence,
      submittedAt: ins.submittedAt,
    });
    const existing = this.db.prioritySnapshots.find((p) => p.inspectionId === ins.id);
    if (existing) {
      existing.score = result.score;
      existing.band = result.band;
      existing.factors = result.factors;
      existing.computedAt = new Date().toISOString();
    } else {
      this.db.prioritySnapshots.push({
        id: uid('prio'),
        organisationId: ins.organisationId,
        inspectionId: ins.id,
        score: result.score,
        band: result.band,
        factors: result.factors,
        computedAt: new Date().toISOString(),
        isSample: ins.isSample,
      });
    }
  }

  private checkRecurrenceForInspection(ins: Inspection): void {
    const qualifyingPriors = this.db.inspections.filter(
      (other) =>
        other.organisationId === ins.organisationId &&
        other.id !== ins.id &&
        other.roadId === ins.roadId &&
        (other.status === 'Awaiting Verification' || other.status === 'Verified')
    );

    for (const prior of qualifyingPriors) {
      const task = this.db.repairTasks.find((t) => t.inspectionId === prior.id);
      if (!task) continue;

      const alreadyExists = this.db.recurrenceFlags.some(
        (f) =>
          (f.newInspectionId === ins.id && f.priorInspectionId === prior.id) ||
          (f.newInspectionId === prior.id && f.priorInspectionId === ins.id)
      );
      if (alreadyExists) continue;

      const match = isRecurrenceMatch(
        { roadId: ins.roadId, latitude: ins.latitude, longitude: ins.longitude },
        { roadId: prior.roadId, latitude: prior.latitude, longitude: prior.longitude }
      );
      if (match.matched) {
        this.db.recurrenceFlags.unshift({
          id: uid('rec'),
          organisationId: ins.organisationId,
          newInspectionId: ins.id,
          priorInspectionId: prior.id,
          priorRepairTaskId: task.id,
          roadId: ins.roadId,
          distanceMeters: match.distanceMeters,
          status: 'pending',
          createdAt: new Date().toISOString(),
          isSample: false,
        });
      }
    }
  }

  async login(email: string, _password: string): Promise<AuthSession> {
    const clean = email.trim().toLowerCase();
    const user = this.db.users.find((u) => u.email.toLowerCase() === clean && u.status === 'active');
    if (!user) {
      throw new RepositoryError('UNAUTHORIZED', 401, 'Invalid email or password.');
    }
    const org = this.db.organisations.find((o) => o.id === user.organisationId);
    if (!org) {
      throw new RepositoryError('NOT_FOUND', 404, 'Organisation not found.');
    }
    return {
      user: { ...user },
      organisation: { ...org },
      accessToken: `mock-token-${user.id}`,
      isDemoMode: true,
    };
  }

  async registerWorkspace(input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
    password: string;
  }): Promise<AuthSession> {
    const { organisation, user } = await this.createWorkspace(input);
    return {
      user,
      organisation,
      accessToken: `mock-token-${user.id}`,
      isDemoMode: true,
    };
  }

  async acceptInvite(input: {
    token: string;
    name: string;
    password: string;
  }): Promise<AuthSession> {
    const inv = this.db.invitations.find((i) => i.token === input.token && !i.acceptedAt);
    if (!inv) {
      throw new RepositoryError('NOT_FOUND', 404, 'Invitation token not found.');
    }
    const org = this.db.organisations.find((o) => o.id === inv.organisationId)!;
    const initials = input.name
      .trim()
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2);
    const user: User = {
      id: uid('usr'),
      organisationId: org.id,
      name: input.name.trim(),
      email: inv.email.toLowerCase(),
      role: inv.role,
      status: 'active',
      lastActiveAt: new Date().toISOString(),
      avatarInitials: initials || 'U',
      isSample: false,
    };
    inv.acceptedAt = new Date().toISOString();
    this.db.users.push(user);
    this.save();
    return { user, organisation: org, accessToken: `mock-token-${user.id}`, isDemoMode: true };
  }

  async restoreSession(token: string): Promise<AuthSession> {
    const userId = token.replace(/^mock-token-/, '');
    const user = this.db.users.find((u) => u.id === userId && u.status === 'active');
    if (!user) throw new RepositoryError('UNAUTHORIZED', 401, 'Session expired.');
    const org = this.db.organisations.find((o) => o.id === user.organisationId);
    if (!org) throw new RepositoryError('NOT_FOUND', 404, 'Organisation not found.');
    return { user: { ...user }, organisation: { ...org }, accessToken: token, isDemoMode: true };
  }

  async listDemoOrganisations(): Promise<Organisation[]> {
    return [...this.db.organisations];
  }

  async listDemoUsers(organisationId: string): Promise<User[]> {
    return this.db.users.filter(
      (u) => u.organisationId === organisationId && u.status === 'active'
    );
  }

  async getOrganisation(ctx: RequestContext): Promise<Organisation> {
    const org = this.db.organisations.find((o) => o.id === ctx.organisationId);
    if (!org) throw new RepositoryError('NOT_FOUND', 404, 'Organisation not found.');
    return { ...org };
  }

  async updateOrganisation(
    ctx: RequestContext,
    patch: Partial<Pick<Organisation, 'name' | 'region'>>
  ): Promise<Organisation> {
    this.requirePermission(ctx, 'org.edit_profile');
    const org = this.db.organisations.find((o) => o.id === ctx.organisationId);
    if (!org) throw new RepositoryError('NOT_FOUND', 404, 'Organisation not found.');
    if (patch.name !== undefined) org.name = patch.name.trim();
    if (patch.region !== undefined) org.region = patch.region.trim();
    this.save();
    return { ...org };
  }

  async createWorkspace(input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
  }): Promise<{ organisation: Organisation; user: User }> {
    const org: Organisation = {
      id: uid('org'),
      name: input.organisationName.trim(),
      region: input.region.trim(),
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    const initials = input.adminName
      .trim()
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2);
    const user: User = {
      id: uid('usr'),
      organisationId: org.id,
      name: input.adminName.trim(),
      email: input.adminEmail.trim(),
      role: 'owner',
      status: 'active',
      lastActiveAt: new Date().toISOString(),
      avatarInitials: initials || 'OW',
      isSample: false,
    };
    this.db.organisations.push(org);
    this.db.users.push(user);
    this.save();
    return { organisation: org, user };
  }

  async listInspections(
    ctx: RequestContext,
    filters: InspectionListFilters = {}
  ): Promise<PaginatedResult<InspectionEnriched>> {
    const orgItems = this.db.inspections.filter(
      (i) => i.organisationId === ctx.organisationId
    );

    const userCrews = this.db.crews
      .filter((c) => c.organisationId === ctx.organisationId && c.memberIds.includes(ctx.userId))
      .map((c) => c.id);

    const scoped = isManagementRole(ctx.role)
      ? orgItems
      : orgItems.filter((i) => {
          if (i.submittedBy === ctx.userId) return true;
          if (ctx.role === 'verification_officer' && ['Awaiting Verification', 'Verified', 'Needs Rework'].includes(i.status)) {
            return true;
          }
          const task = this.db.repairTasks.find((t) => t.inspectionId === i.id);
          return Boolean(task && userCrews.includes(task.crewId));
        });

    let enriched = scoped.map((i) => this.enrichInspection(i));

    if (filters.search) {
      const q = filters.search.toLowerCase();
      enriched = enriched.filter(
        (e) =>
          e.inspection.code.toLowerCase().includes(q) ||
          e.road.name.toLowerCase().includes(q) ||
          e.road.code.toLowerCase().includes(q) ||
          e.inspection.notes.toLowerCase().includes(q)
      );
    }
    if (filters.status && filters.status !== 'ALL') {
      enriched = enriched.filter((e) => e.inspection.status === filters.status);
    }
    if (filters.priorityBand && filters.priorityBand !== 'ALL') {
      enriched = enriched.filter((e) => e.priority?.band === filters.priorityBand);
    }
    if (filters.severity && filters.severity !== 'ALL') {
      enriched = enriched.filter(
        (e) => (e.inspection.severity ?? e.inspection.aiSuggestedSeverity) === filters.severity
      );
    }
    if (filters.roadId && filters.roadId !== 'ALL') {
      enriched = enriched.filter((e) => e.inspection.roadId === filters.roadId);
    }
    if (filters.responsibility && filters.responsibility !== 'ALL') {
      enriched = enriched.filter(
        (e) => e.road.responsibilityType === filters.responsibility
      );
    }
    if (filters.overdueOnly) {
      enriched = enriched.filter((e) => e.isOverdue);
    }
    if (filters.submittedBy && filters.submittedBy !== 'ALL') {
      enriched = enriched.filter((e) => e.inspection.submittedBy === filters.submittedBy);
    }

    const sortBy = filters.sortBy ?? 'submittedAt';
    const dir = filters.sortDir === 'asc' ? 1 : -1;
    const sevRank: Record<string, number> = { Low: 1, Moderate: 2, High: 3 };
    enriched.sort((a, b) => {
      if (sortBy === 'priorityScore') {
        return ((a.priority?.score ?? 0) - (b.priority?.score ?? 0)) * dir;
      }
      if (sortBy === 'code') {
        return a.inspection.code.localeCompare(b.inspection.code) * dir;
      }
      if (sortBy === 'status') {
        return a.inspection.status.localeCompare(b.inspection.status) * dir;
      }
      if (sortBy === 'inspectionDate') {
        return a.inspection.inspectionDate.localeCompare(b.inspection.inspectionDate) * dir;
      }
      if (sortBy === 'severity') {
        const ra = sevRank[a.inspection.severity ?? ''] ?? 0;
        const rb = sevRank[b.inspection.severity ?? ''] ?? 0;
        return (ra - rb) * dir;
      }
      return a.inspection.submittedAt.localeCompare(b.inspection.submittedAt) * dir;
    });

    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 25;
    const start = (page - 1) * pageSize;
    return {
      items: enriched.slice(start, start + pageSize),
      total: enriched.length,
      page,
      pageSize,
    };
  }

  async uploadImage(_ctx: RequestContext, file: File): Promise<UploadedImageResult> {
    const url = URL.createObjectURL(file);
    return {
      imageUrl: url,
      filename: file.name,
      contentType: file.type || 'image/jpeg',
      sizeBytes: file.size,
      imageWidth: 1280,
      imageHeight: 720,
    };
  }

  async listMapMarkers(
    ctx: RequestContext,
    filters: Omit<InspectionListFilters, 'page' | 'pageSize' | 'sortBy' | 'sortDir'> = {}
  ): Promise<InspectionMapMarker[]> {
    const res = await this.listInspections(ctx, { ...filters, page: 1, pageSize: 500 });
    return res.items.map((d) => ({
      id: d.inspection.id,
      code: d.inspection.code,
      latitude: d.inspection.latitude,
      longitude: d.inspection.longitude,
      priorityScore: d.priority?.score ?? 0,
      priorityBand: d.priority?.band ?? 'Low',
      status: d.inspection.status,
      severity: d.inspection.severity,
      aiSuggestedSeverity: d.inspection.aiSuggestedSeverity,
      roadId: d.road.id,
      roadCode: d.road.code,
      roadName: d.road.name,
      responsibilityType: d.road.responsibilityType,
      isRepairEligible: d.road.responsibilityType !== 'external',
      isOverdue: d.isOverdue,
    }));
  }

  async getInspection(ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched> {
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) {
      throw new RepositoryError('NOT_FOUND', 404, 'Inspection record not found.');
    }
    return this.enrichInspection(ins);
  }

  async createInspection(
    ctx: RequestContext,
    input: CreateInspectionInput
  ): Promise<InspectionEnriched> {
    this.requirePermission(ctx, 'inspection.create');
    const road = this.db.roads.find(
      (r) => r.id === input.roadId && r.organisationId === ctx.organisationId
    );
    if (!road) {
      throw new RepositoryError('NOT_FOUND', 404, 'Selected road was not found.');
    }

    const nextNum = 425 + this.db.inspections.filter((i) => !i.isSample).length;
    const ins: Inspection = {
      id: uid('ins'),
      organisationId: ctx.organisationId,
      code: `INS-${String(nextNum).padStart(4, '0')}`,
      imageUrl: input.imageUrl,
      imageWidth: input.imageWidth,
      imageHeight: input.imageHeight,
      latitude: input.latitude,
      longitude: input.longitude,
      locationSource: input.locationSource,
      roadId: input.roadId,
      chainage: input.chainage,
      inspectionDate: input.inspectionDate,
      notes: input.notes,
      submittedBy: ctx.userId,
      submittedAt: new Date().toISOString(),
      status: 'New',
      severity: input.severity ?? null,
      aiSuggestedSeverity: null,
      sensitivePlaces: input.sensitivePlaces ?? [],
      sensitivePlaceNote: input.sensitivePlaceNote,
      isSample: false,
    };

    this.db.inspections.unshift(ins);
    if (input.assignmentId) {
      const asg = this.db.inspectionAssignments.find(
        (a) => a.id === input.assignmentId && a.organisationId === ctx.organisationId
      );
      if (asg) asg.status = 'completed';
    }

    this.recomputePriority(ins.id);
    this.checkRecurrenceForInspection(ins);
    this.logActivity(ctx, {
      entityType: 'inspection',
      entityId: ins.id,
      action: 'Created inspection',
      toStatus: 'New',
      summary: `Submitted ${ins.code} on ${road.code} (${road.name}).`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async startReview(ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched> {
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');

    const check = validateTransition(ins.status, 'Under Review', { role: ctx.role });
    if (!check.allowed) throw new RepositoryError('VALIDATION', 400, check.error!);

    const prev = ins.status;
    ins.status = 'Under Review';
    this.logActivity(ctx, {
      entityType: 'inspection',
      entityId: ins.id,
      action: 'Started review',
      fromStatus: prev,
      toStatus: 'Under Review',
      summary: `${ins.code} moved to Under Review.`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async runServerDetection(ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched> {
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');
    return this.saveDetectionRun(
      ctx,
      inspectionId,
      {
        provider: 'mock',
        modelName: 'Placeholder provider',
        modelVersion: '0.0-mock',
        status: 'completed',
        durationMs: 420,
      },
      [{ classLabel: 'pothole', confidence: 0.85, bbox: { x: 0.25, y: 0.4, w: 0.2, h: 0.18 } }]
    );
  }

  async updateReviewInputs(
    ctx: RequestContext,
    inspectionId: string,
    patch: {
      severity?: Severity | null;
      sensitivePlaces?: SensitivePlaceType[];
      sensitivePlaceNote?: string;
      notes?: string;
    }
  ): Promise<InspectionEnriched> {
    this.requirePermission(ctx, 'severity.set');
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');

    if (patch.severity !== undefined) ins.severity = patch.severity;
    if (patch.sensitivePlaces !== undefined) ins.sensitivePlaces = patch.sensitivePlaces;
    if (patch.sensitivePlaceNote !== undefined) ins.sensitivePlaceNote = patch.sensitivePlaceNote;
    if (patch.notes !== undefined) ins.notes = patch.notes;

    this.recomputePriority(ins.id);
    this.logActivity(ctx, {
      entityType: 'inspection',
      entityId: ins.id,
      action: 'Updated review assessment',
      summary: `Updated severity (${ins.severity ?? 'unset'}) and priority inputs on ${ins.code}.`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async saveDetectionRun(
    ctx: RequestContext,
    inspectionId: string,
    run: Omit<DetectionRun, 'id' | 'organisationId' | 'inspectionId' | 'createdAt' | 'isSample'>,
    items: Array<{ classLabel: string; confidence: number | null; bbox: NormalizedBbox }>
  ): Promise<InspectionEnriched> {
    this.requirePermission(ctx, 'detection.run');
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');

    const runRecord: DetectionRun = {
      ...run,
      id: uid('run'),
      organisationId: ctx.organisationId,
      inspectionId: ins.id,
      createdAt: new Date().toISOString(),
      isSample: run.provider === 'mock',
    };
    this.db.detectionRuns.unshift(runRecord);

    for (const item of items) {
      this.db.detections.push({
        id: uid('det'),
        organisationId: ctx.organisationId,
        inspectionId: ins.id,
        runId: runRecord.id,
        source: 'model',
        classLabel: item.classLabel,
        confidence: item.confidence,
        bbox: item.bbox,
        reviewStatus: 'pending',
        isSample: run.provider === 'mock',
      });
    }

    this.logActivity(ctx, {
      entityType: 'inspection',
      entityId: ins.id,
      action: `AI detection ${run.status}`,
      summary: `Detection run (${run.modelName}) finished with ${items.length} suggestion(s).`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async updateDetectionReview(
    ctx: RequestContext,
    detectionId: string,
    action: 'confirm' | 'reject' | 'adjust',
    bbox?: NormalizedBbox
  ): Promise<Detection> {
    this.requirePermission(ctx, 'detection.review');
    const det = this.db.detections.find(
      (d) => d.id === detectionId && d.organisationId === ctx.organisationId
    );
    if (!det) throw new RepositoryError('NOT_FOUND', 404, 'Detection not found.');

    if (action === 'confirm') det.reviewStatus = 'confirmed';
    if (action === 'reject') det.reviewStatus = 'rejected';
    if (action === 'adjust' && bbox) {
      if (!det.originalBbox) det.originalBbox = { ...det.bbox };
      det.bbox = bbox;
      det.reviewStatus = 'confirmed';
    }
    det.reviewedBy = ctx.userId;
    det.reviewedAt = new Date().toISOString();
    this.save();
    return { ...det };
  }

  async bulkUpdateDetections(
    ctx: RequestContext,
    inspectionId: string,
    detectionIds: string[],
    action: 'confirm' | 'reject'
  ): Promise<Detection[]> {
    this.requirePermission(ctx, 'detection.review');
    const updated: Detection[] = [];
    for (const id of detectionIds) {
      const det = this.db.detections.find(
        (d) =>
          d.id === id &&
          d.inspectionId === inspectionId &&
          d.organisationId === ctx.organisationId
      );
      if (det) {
        det.reviewStatus = action === 'confirm' ? 'confirmed' : 'rejected';
        det.reviewedBy = ctx.userId;
        det.reviewedAt = new Date().toISOString();
        updated.push({ ...det });
      }
    }
    this.save();
    return updated;
  }

  async addManualDetection(
    ctx: RequestContext,
    inspectionId: string,
    bbox: NormalizedBbox,
    classLabel = 'pothole',
    severity: Severity | null = null
  ): Promise<Detection> {
    this.requirePermission(ctx, 'detection.review');
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');

    const det: Detection = {
      id: uid('det'),
      organisationId: ctx.organisationId,
      inspectionId,
      source: 'reviewer',
      classLabel,
      confidence: null,
      areaPercent: Number((bbox.w * bbox.h * 100).toFixed(2)),
      severity,
      bbox,
      reviewStatus: 'confirmed',
      reviewedBy: ctx.userId,
      reviewedAt: new Date().toISOString(),
      isSample: false,
    };
    this.db.detections.push(det);
    this.save();
    return { ...det };
  }

  async listInspectionAssignments(ctx: RequestContext): Promise<InspectionAssignment[]> {
    const items = this.db.inspectionAssignments.filter(
      (a) => a.organisationId === ctx.organisationId
    );
    if (isManagementRole(ctx.role)) return items;
    return items.filter((a) => a.assigneeId === ctx.userId);
  }

  async createInspectionAssignment(
    ctx: RequestContext,
    input: { roadId: string; assigneeId: string; dueDate?: string; note?: string }
  ): Promise<InspectionAssignment> {
    this.requirePermission(ctx, 'inspection.assign');
    const assignment: InspectionAssignment = {
      id: uid('asg'),
      organisationId: ctx.organisationId,
      roadId: input.roadId,
      assigneeId: input.assigneeId,
      assignedBy: ctx.userId,
      dueDate: input.dueDate,
      note: input.note,
      status: 'pending',
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    this.db.inspectionAssignments.unshift(assignment);
    this.save();
    return assignment;
  }

  async listRepairs(ctx: RequestContext): Promise<InspectionEnriched[]> {
    const res = await this.listInspections(ctx, { pageSize: 200 });
    return res.items.filter(
      (e) =>
        e.repairTask !== null ||
        e.inspection.status === 'Under Review' ||
        e.inspection.status === 'Reopened'
    );
  }

  async assignRepair(
    ctx: RequestContext,
    inspectionId: string,
    input: { crewId: string; dueDate: string; notes: string; contractOverrideNote?: string }
  ): Promise<InspectionEnriched> {
    this.requirePermission(ctx, 'repair.assign');
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');
    const road = this.db.roads.find((r) => r.id === ins.roadId)!;
    const confirmedCount = this.db.detections.filter(
      (d) => d.inspectionId === ins.id && d.reviewStatus === 'confirmed'
    ).length;

    const check = validateTransition(ins.status, 'Assigned', {
      role: ctx.role,
      confirmedDetectionsCount: confirmedCount,
      roadResponsibility: road.responsibilityType,
      crewId: input.crewId,
      dueDate: input.dueDate,
    });
    if (!check.allowed) throw new RepositoryError('VALIDATION', 400, check.error!);

    const prev = ins.status;
    ins.status = 'Assigned';
    const existingTask = this.db.repairTasks.find((t) => t.inspectionId === ins.id);
    if (existingTask) {
      existingTask.crewId = input.crewId;
      existingTask.dueDate = input.dueDate;
      existingTask.notes = input.notes;
      existingTask.status = 'Assigned';
      existingTask.contractOverrideNote = input.contractOverrideNote;
    } else {
      this.db.repairTasks.push({
        id: uid('rep'),
        organisationId: ctx.organisationId,
        inspectionId: ins.id,
        crewId: input.crewId,
        assignedBy: ctx.userId,
        assignmentDate: new Date().toISOString(),
        dueDate: input.dueDate,
        contractOverrideNote: input.contractOverrideNote,
        status: 'Assigned',
        notes: input.notes,
        isSample: false,
      });
    }

    this.logActivity(ctx, {
      entityType: 'repair',
      entityId: ins.id,
      action: 'Assigned repair',
      fromStatus: prev,
      toStatus: 'Assigned',
      summary: `Assigned ${ins.code} to crew with due date ${input.dueDate}.`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async reassignRepair(
    ctx: RequestContext,
    repairTaskId: string,
    crewId: string
  ): Promise<RepairTask> {
    this.requirePermission(ctx, 'repair.reassign');
    const task = this.db.repairTasks.find(
      (t) => t.id === repairTaskId && t.organisationId === ctx.organisationId
    );
    if (!task) throw new RepositoryError('NOT_FOUND', 404, 'Repair task not found.');
    task.crewId = crewId;
    this.logActivity(ctx, {
      entityType: 'repair',
      entityId: task.inspectionId,
      action: 'Reassigned repair',
      summary: `Reassigned repair task to another crew.`,
    });
    this.save();
    return { ...task };
  }

  async updateRepairProgress(
    ctx: RequestContext,
    repairTaskId: string,
    input: {
      status: 'In Progress' | 'Awaiting Verification';
      notes?: string;
      afterImageUrls?: string[];
    }
  ): Promise<InspectionEnriched> {
    this.requirePermission(ctx, 'repair.update_progress');
    const task = this.db.repairTasks.find(
      (t) => t.id === repairTaskId && t.organisationId === ctx.organisationId
    );
    if (!task) throw new RepositoryError('NOT_FOUND', 404, 'Repair task not found.');
    const ins = this.db.inspections.find((i) => i.id === task.inspectionId)!;

    const existingEv = this.db.repairEvidences.find((e) => e.repairTaskId === task.id);
    const totalAfterPhotos =
      (input.afterImageUrls?.length ?? 0) + (existingEv?.afterImageUrls.length ?? 0);

    const check = validateTransition(ins.status, input.status, {
      role: ctx.role,
      afterPhotoCount: totalAfterPhotos,
    });
    if (!check.allowed) throw new RepositoryError('VALIDATION', 400, check.error!);

    const prev = ins.status;
    ins.status = input.status;
    task.status = input.status;
    if (input.notes) task.notes = input.notes;

    if (input.afterImageUrls?.length) {
      if (existingEv) {
        existingEv.afterImageUrls.push(...input.afterImageUrls);
        if (input.notes) existingEv.notes = input.notes;
        existingEv.uploadedAt = new Date().toISOString();
      } else {
        this.db.repairEvidences.push({
          id: uid('ev'),
          organisationId: ctx.organisationId,
          repairTaskId: task.id,
          beforeImageUrl: ins.imageUrl,
          afterImageUrls: [...input.afterImageUrls],
          notes: input.notes ?? '',
          uploadedBy: ctx.userId,
          uploadedAt: new Date().toISOString(),
          isSample: false,
        });
      }
    }

    if (input.status === 'Awaiting Verification') {
      this.checkRecurrenceForInspection(ins);
    }

    this.logActivity(ctx, {
      entityType: 'repair',
      entityId: ins.id,
      action: `Updated repair to ${input.status}`,
      fromStatus: prev,
      toStatus: input.status,
      summary: `${ins.code} moved to ${input.status}.`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async reopenRepair(
    ctx: RequestContext,
    inspectionId: string,
    reason: string
  ): Promise<InspectionEnriched> {
    this.requirePermission(ctx, 'repair.reopen');
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');

    const check = validateTransition(ins.status, 'Reopened', { role: ctx.role, reason });
    if (!check.allowed) throw new RepositoryError('VALIDATION', 400, check.error!);

    const prev = ins.status;
    ins.status = 'Reopened';
    const task = this.db.repairTasks.find((t) => t.inspectionId === ins.id);
    if (task) task.status = 'Reopened';

    this.logActivity(ctx, {
      entityType: 'repair',
      entityId: ins.id,
      action: 'Reopened repair',
      fromStatus: prev,
      toStatus: 'Reopened',
      reason: reason.trim(),
      summary: `Reopened ${ins.code}: ${reason.trim()}`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async listVerificationQueue(ctx: RequestContext): Promise<InspectionEnriched[]> {
    this.requirePermission(ctx, 'verification.view_queue');
    const items = this.db.inspections
      .filter((i) => i.organisationId === ctx.organisationId)
      .map((i) => this.enrichInspection(i))
      .filter(
        (enriched) =>
          ['Awaiting Verification', 'Verified', 'Needs Rework'].includes(
            enriched.inspection.status
          ) || (enriched.evidence?.afterImageUrls.length ?? 0) > 0
      )
      .sort((a, b) =>
        b.inspection.submittedAt.localeCompare(a.inspection.submittedAt)
      );
    return items;
  }

  async recordVerificationDecision(
    ctx: RequestContext,
    inspectionId: string,
    input: { outcome: VerificationOutcome; reason: string }
  ): Promise<InspectionEnriched> {
    this.requirePermission(ctx, 'verification.decide');
    const ins = this.db.inspections.find(
      (i) => i.id === inspectionId && i.organisationId === ctx.organisationId
    );
    if (!ins) throw new RepositoryError('NOT_FOUND', 404, 'Inspection not found.');
    const task = this.db.repairTasks.find((t) => t.inspectionId === ins.id);
    if (!task) throw new RepositoryError('VALIDATION', 400, 'No repair task linked.');

    if (!input.reason || input.reason.trim().length < 3) {
      throw new RepositoryError('VALIDATION', 400, 'A verification reason is required.');
    }

    const actor = this.getActor(ctx);
    const now = new Date().toISOString();

    if (input.outcome === 'Unable to Confirm') {
      // Stays in Awaiting Verification, flagged
      ins.unableToConfirmFlag = {
        reason: input.reason.trim(),
        decidedBy: actor.id,
        decidedAt: now,
      };
    } else {
      const check = validateTransition(ins.status, input.outcome, {
        role: ctx.role,
        reason: input.reason,
      });
      if (!check.allowed) throw new RepositoryError('VALIDATION', 400, check.error!);
      ins.status = input.outcome;
      task.status = input.outcome;
      ins.unableToConfirmFlag = undefined;
    }

    this.db.verificationDecisions.unshift({
      id: uid('ver'),
      organisationId: ctx.organisationId,
      repairTaskId: task.id,
      inspectionId: ins.id,
      outcome: input.outcome,
      reason: input.reason.trim(),
      reviewerId: actor.id,
      reviewerName: actor.name,
      decidedAt: now,
      isSample: false,
    });

    this.logActivity(ctx, {
      entityType: 'verification',
      entityId: ins.id,
      action: `Recorded ${input.outcome}`,
      fromStatus: 'Awaiting Verification',
      toStatus: ins.status,
      reason: input.reason.trim(),
      summary: `Verification decision "${input.outcome}" on ${ins.code}.`,
    });
    this.save();
    return this.enrichInspection(ins);
  }

  async listRecurrenceFlags(ctx: RequestContext): Promise<RecurrenceFlag[]> {
    return this.db.recurrenceFlags.filter(
      (f) => f.organisationId === ctx.organisationId
    );
  }

  async reviewRecurrenceFlag(
    ctx: RequestContext,
    flagId: string,
    decision: 'confirmed' | 'rejected',
    reason: string
  ): Promise<RecurrenceFlag> {
    this.requirePermission(ctx, 'recurrence.review');
    const flag = this.db.recurrenceFlags.find(
      (f) => f.id === flagId && f.organisationId === ctx.organisationId
    );
    if (!flag) throw new RepositoryError('NOT_FOUND', 404, 'Recurrence flag not found.');
    if (!reason || reason.trim().length < 3) {
      throw new RepositoryError('VALIDATION', 400, 'A reason is required.');
    }

    flag.status = decision;
    flag.reviewedBy = ctx.userId;
    flag.reviewedAt = new Date().toISOString();
    flag.reason = reason.trim();

    this.recomputePriority(flag.newInspectionId);
    this.logActivity(ctx, {
      entityType: 'recurrence',
      entityId: flag.newInspectionId,
      action: `Recurrence ${decision}`,
      reason: flag.reason,
      summary: `Recurrence flag ${decision} (${flag.distanceMeters}m).`,
    });
    this.save();
    return { ...flag };
  }

  async listRoads(ctx: RequestContext): Promise<Road[]> {
    return this.db.roads.filter((r) => r.organisationId === ctx.organisationId);
  }

  async upsertRoad(
    ctx: RequestContext,
    road: Omit<Road, 'id' | 'organisationId' | 'isSample'> & { id?: string }
  ): Promise<Road> {
    this.requirePermission(ctx, 'roads.manage');
    if (road.id) {
      const existing = this.db.roads.find(
        (r) => r.id === road.id && r.organisationId === ctx.organisationId
      );
      if (!existing) throw new RepositoryError('NOT_FOUND', 404, 'Road not found.');
      Object.assign(existing, road);
      this.save();
      return { ...existing };
    }
    const created: Road = {
      ...road,
      id: uid('road'),
      organisationId: ctx.organisationId,
      isSample: false,
    };
    this.db.roads.push(created);
    this.save();
    return created;
  }

  async listUsers(ctx: RequestContext): Promise<User[]> {
    return this.db.users.filter((u) => u.organisationId === ctx.organisationId);
  }

  async listCrews(ctx: RequestContext): Promise<Crew[]> {
    return this.db.crews.filter((c) => c.organisationId === ctx.organisationId);
  }

  async listInvitations(ctx: RequestContext): Promise<Invitation[]> {
    this.requirePermission(ctx, 'team.view');
    return this.db.invitations.filter((i) => i.organisationId === ctx.organisationId);
  }

  async inviteMember(
    ctx: RequestContext,
    input: { email: string; role: Role }
  ): Promise<Invitation> {
    this.requirePermission(ctx, 'team.manage_members');
    const token = uid('inv');
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const inv: Invitation = {
      id: token,
      organisationId: ctx.organisationId,
      email: input.email.trim(),
      role: input.role,
      token,
      inviteUrl: `${origin}/sign-in?invite=${token}`,
      createdBy: ctx.userId,
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    this.db.invitations.unshift(inv);
    this.save();
    return inv;
  }

  async updateMemberRole(ctx: RequestContext, userId: string, role: Role): Promise<User> {
    this.requirePermission(ctx, 'team.manage_members');
    const target = this.db.users.find(
      (u) => u.id === userId && u.organisationId === ctx.organisationId
    );
    if (!target) throw new RepositoryError('NOT_FOUND', 404, 'Member not found.');

    if (target.role === 'owner' && role !== 'owner') {
      const activeOwners = this.db.users.filter(
        (u) =>
          u.organisationId === ctx.organisationId &&
          u.role === 'owner' &&
          u.status === 'active'
      );
      if (activeOwners.length <= 1) {
        throw new RepositoryError(
          'CONFLICT',
          409,
          'Cannot demote the last active Owner in the organisation.'
        );
      }
    }
    target.role = role;
    this.save();
    return { ...target };
  }

  async setMemberStatus(
    ctx: RequestContext,
    userId: string,
    status: 'active' | 'deactivated'
  ): Promise<User> {
    this.requirePermission(ctx, 'team.manage_members');
    const target = this.db.users.find(
      (u) => u.id === userId && u.organisationId === ctx.organisationId
    );
    if (!target) throw new RepositoryError('NOT_FOUND', 404, 'Member not found.');

    if (target.role === 'owner' && status === 'deactivated') {
      const activeOwners = this.db.users.filter(
        (u) =>
          u.organisationId === ctx.organisationId &&
          u.role === 'owner' &&
          u.status === 'active'
      );
      if (activeOwners.length <= 1) {
        throw new RepositoryError(
          'CONFLICT',
          409,
          'Cannot deactivate the last active Owner in the organisation.'
        );
      }
    }
    target.status = status;
    this.save();
    return { ...target };
  }

  async upsertCrew(
    ctx: RequestContext,
    input: { id?: string; name: string; leadId?: string; memberIds: string[] }
  ): Promise<Crew> {
    this.requirePermission(ctx, 'team.manage_crews');
    if (input.id) {
      const existing = this.db.crews.find(
        (c) => c.id === input.id && c.organisationId === ctx.organisationId
      );
      if (!existing) throw new RepositoryError('NOT_FOUND', 404, 'Crew not found.');
      existing.name = input.name.trim();
      existing.leadId = input.leadId || undefined;
      existing.memberIds = input.memberIds;
      this.save();
      return { ...existing };
    }
    const created: Crew = {
      id: uid('crew'),
      organisationId: ctx.organisationId,
      name: input.name.trim(),
      leadId: input.leadId || undefined,
      memberIds: input.memberIds,
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    this.db.crews.push(created);
    this.save();
    return created;
  }

  async getAnalyticsSummary(ctx: RequestContext): Promise<AnalyticsSummary> {
    this.requirePermission(ctx, 'analytics.view');
    const res = await this.listInspections(ctx, { pageSize: 500 });
    const items = res.items;
    const byStatus: Record<string, number> = {};
    const byPriorityBand: Record<string, number> = {};
    const byVerificationOutcome: Record<string, number> = {};
    const byDetectionReviewStatus: Record<string, number> = {};

    for (const item of items) {
      byStatus[item.inspection.status] = (byStatus[item.inspection.status] ?? 0) + 1;
      const band = item.priority?.band ?? 'Low';
      byPriorityBand[band] = (byPriorityBand[band] ?? 0) + 1;
      for (const dec of item.verificationDecisions) {
        byVerificationOutcome[dec.outcome] = (byVerificationOutcome[dec.outcome] ?? 0) + 1;
      }
      for (const det of item.detections) {
        byDetectionReviewStatus[det.reviewStatus] =
          (byDetectionReviewStatus[det.reviewStatus] ?? 0) + 1;
      }
    }

    const flags = this.db.recurrenceFlags.filter((f) => f.organisationId === ctx.organisationId);
    const pendingRec = flags.filter((f) => f.status === 'pending').length;
    const confirmedRec = flags.filter((f) => f.status === 'confirmed').length;

    return {
      orgId: ctx.organisationId,
      totalInspections: items.length,
      byStatus,
      byPriorityBand,
      byVerificationOutcome,
      byDetectionReviewStatus,
      highOrCriticalCount: (byPriorityBand.High ?? 0) + (byPriorityBand.Critical ?? 0),
      pendingRepairsCount: items.filter((i) =>
        ['Assigned', 'In Progress', 'Needs Rework', 'Reopened'].includes(i.inspection.status)
      ).length,
      overdueRepairsCount: items.filter((i) => i.isOverdue).length,
      awaitingVerificationCount: byStatus['Awaiting Verification'] ?? 0,
      verifiedCount: byStatus.Verified ?? 0,
      pendingRecurrenceFlags: pendingRec,
      confirmedRecurrenceFlags: confirmedRec,
      possibleRecurrenceCases: pendingRec + confirmedRec,
    };
  }

  async exportInspectionsCsv(ctx: RequestContext): Promise<string> {
    this.requirePermission(ctx, 'reports.export');
    const res = await this.listInspections(ctx, { pageSize: 500 });
    const header = [
      'Inspection Code',
      'Road Code',
      'Road Name',
      'Responsibility',
      'Status',
      'Severity (Human)',
      'Priority Score',
      'Priority Band',
      'Inspection Date',
      'Repair Due Date',
      'Overdue',
    ].join(',');
    const rows = res.items.map((r) =>
      [
        r.inspection.code,
        r.road.code,
        `"${r.road.name.replace(/"/g, '""')}"`,
        r.road.responsibilityType,
        r.inspection.status,
        r.inspection.severity ?? '',
        r.priority?.score ?? 0,
        r.priority?.band ?? 'Low',
        r.inspection.inspectionDate,
        r.repairTask?.dueDate ?? '',
        r.isOverdue ? 'Yes' : 'No',
      ].join(',')
    );
    return [header, ...rows].join('\n');
  }

  async listActivity(ctx: RequestContext, entityId?: string): Promise<ActivityEvent[]> {
    return this.db.activityEvents
      .filter(
        (a) =>
          a.organisationId === ctx.organisationId &&
          (!entityId || a.entityId === entityId)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listNotifications(ctx: RequestContext): Promise<Notification[]> {
    return this.db.notifications
      .filter(
        (n) =>
          n.organisationId === ctx.organisationId &&
          (!n.recipientRole || n.recipientRole === ctx.role) &&
          (!n.recipientUserId || n.recipientUserId === ctx.userId)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async markNotificationRead(ctx: RequestContext, notificationId: string): Promise<void> {
    const n = this.db.notifications.find(
      (item) => item.id === notificationId && item.organisationId === ctx.organisationId
    );
    if (n) {
      n.read = true;
      this.save();
    }
  }

  async markAllNotificationsRead(ctx: RequestContext): Promise<void> {
    for (const n of this.db.notifications) {
      if (n.organisationId === ctx.organisationId) {
        n.read = true;
      }
    }
    this.save();
  }
}
