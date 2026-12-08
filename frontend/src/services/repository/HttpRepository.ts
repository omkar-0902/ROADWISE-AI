import { appConfig } from '../../config/appConfig';
import type {
  ActivityEvent,
  AnalyticsSummary,
  AuthSession,
  Crew,
  Detection,
  DetectionRun,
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
import {
  mapActivityEvent,
  mapAnalyticsSummary,
  mapCrew,
  mapDetection,
  mapInspectionAssignment,
  mapInspectionEnriched,
  mapInvitation,
  mapMapMarker,
  mapNotification,
  mapOrganisation,
  mapRecurrenceFlag,
  mapRepairTask,
  mapRoad,
  mapUploadedImage,
  mapUser,
  toBackendDetectionSeverity,
  toBackendSortBy,
} from './mappers';

const TOKEN_STORAGE_KEY = 'roadwise_ai_jwt_token_v1';

export class HttpRepository implements DataRepository {
  private accessToken: string | null = null;
  private unauthorizedHandler: (() => void) | null = null;

  constructor(private readonly baseUrl: string = appConfig.apiBaseUrl) {
    if (typeof window !== 'undefined' && window.localStorage) {
      this.accessToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    }
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token;
    if (typeof window !== 'undefined' && window.localStorage) {
      if (token) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  setUnauthorizedHandler(handler: (() => void) | null): void {
    this.unauthorizedHandler = handler;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    opts: { auth?: boolean; expectText?: boolean } = {}
  ): Promise<T> {
    const { auth = true, expectText = false } = opts;
    const headers = new Headers(init.headers ?? {});

    if (auth && this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    }
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (res.status === 401) {
      if (auth) {
        this.setAccessToken(null);
        this.unauthorizedHandler?.();
      }
      const errBody = await res.json().catch(() => ({}));
      throw new RepositoryError(
        'UNAUTHORIZED',
        401,
        String(errBody.detail ?? 'Authentication required.')
      );
    }

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const rawDetail = (errBody as { detail?: unknown }).detail;
      const msg = Array.isArray(rawDetail)
        ? rawDetail
            .map((item) =>
              typeof item === 'object' && item !== null && 'msg' in item
                ? String((item as { msg: unknown }).msg)
                : String(item)
            )
            .join('; ')
        : String(rawDetail ?? `Request failed with HTTP ${res.status}`);
      if (res.status === 403) throw new RepositoryError('FORBIDDEN', 403, msg);
      if (res.status === 404) throw new RepositoryError('NOT_FOUND', 404, msg);
      if (res.status === 409) throw new RepositoryError('CONFLICT', 409, msg);
      if (res.status === 503) throw new RepositoryError('UNAVAILABLE', 503, msg);
      throw new RepositoryError('VALIDATION', res.status, msg);
    }

    if (res.status === 204) {
      return undefined as T;
    }
    if (expectText) {
      return (await res.text()) as T;
    }
    return (await res.json()) as T;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private mapAuthResponse(raw: Record<string, any>): AuthSession {
    const token = String(raw.access_token);
    this.setAccessToken(token);
    return {
      user: mapUser(raw.user),
      organisation: mapOrganisation(raw.organisation),
      accessToken: token,
      isDemoMode: false,
    };
  }

  async login(email: string, password: string): Promise<AuthSession> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      { auth: false }
    );
    return this.mapAuthResponse(raw);
  }

  async registerWorkspace(input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
    password: string;
  }): Promise<AuthSession> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      '/api/v1/auth/register-org',
      {
        method: 'POST',
        body: JSON.stringify({
          org_name: input.organisationName,
          region: input.region,
          owner_name: input.adminName,
          email: input.adminEmail,
          password: input.password,
        }),
      },
      { auth: false }
    );
    return this.mapAuthResponse(raw);
  }

  async acceptInvite(input: {
    token: string;
    name: string;
    password: string;
  }): Promise<AuthSession> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      '/api/v1/auth/accept-invite',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      { auth: false }
    );
    return this.mapAuthResponse(raw);
  }

  async restoreSession(token: string): Promise<AuthSession> {
    this.setAccessToken(token);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/auth/me');
    return this.mapAuthResponse(raw);
  }

  async listDemoOrganisations(): Promise<Organisation[]> {
    return [];
  }

  async listDemoUsers(_organisationId: string): Promise<User[]> {
    return [];
  }

  async getOrganisation(_ctx: RequestContext): Promise<Organisation> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/org');
    return mapOrganisation(raw);
  }

  async updateOrganisation(
    _ctx: RequestContext,
    patch: Partial<Pick<Organisation, 'name' | 'region'>>
  ): Promise<Organisation> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/org', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    return mapOrganisation(raw);
  }

  async createWorkspace(input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
    password?: string;
  }): Promise<{ organisation: Organisation; user: User; accessToken?: string | null }> {
    const session = await this.registerWorkspace({
      organisationName: input.organisationName,
      region: input.region,
      adminName: input.adminName,
      adminEmail: input.adminEmail,
      password: input.password ?? 'Password123!',
    });
    return {
      organisation: session.organisation,
      user: session.user,
      accessToken: session.accessToken,
    };
  }

  async uploadImage(_ctx: RequestContext, file: File): Promise<UploadedImageResult> {
    const form = new FormData();
    form.append('file', file);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/inspections/upload-image', {
      method: 'POST',
      body: form,
    });
    return mapUploadedImage(raw);
  }

  private buildFilterQuery(filters: InspectionListFilters = {}): URLSearchParams {
    const params = new URLSearchParams();
    if (filters.status && filters.status !== 'ALL') params.set('status', filters.status);
    if (filters.priorityBand && filters.priorityBand !== 'ALL') {
      params.set('priority', filters.priorityBand);
    }
    if (filters.severity && filters.severity !== 'ALL') {
      params.set('severity', filters.severity);
    }
    if (filters.roadId && filters.roadId !== 'ALL') params.set('road_id', filters.roadId);
    if (filters.responsibility && filters.responsibility !== 'ALL') {
      params.set('responsibility', filters.responsibility);
    }
    if (filters.overdueOnly) params.set('overdue_only', 'true');
    if (filters.search) params.set('search', filters.search);
    return params;
  }

  async listInspections(
    _ctx: RequestContext,
    filters: InspectionListFilters = {}
  ): Promise<PaginatedResult<InspectionEnriched>> {
    const params = this.buildFilterQuery(filters);
    if (filters.sortBy) params.set('sort_by', toBackendSortBy(filters.sortBy));
    if (filters.sortDir) params.set('sort_dir', filters.sortDir);
    if (filters.page) params.set('page', String(filters.page));
    if (filters.pageSize) params.set('page_size', String(filters.pageSize));

    const qs = params.toString();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/inspections${qs ? `?${qs}` : ''}`
    );
    return {
      items: Array.isArray(raw.items) ? raw.items.map(mapInspectionEnriched) : [],
      total: Number(raw.total ?? 0),
      page: Number(raw.page ?? 1),
      pageSize: Number(raw.page_size ?? 20),
    };
  }

  async listMapMarkers(
    _ctx: RequestContext,
    filters: Omit<InspectionListFilters, 'page' | 'pageSize' | 'sortBy' | 'sortDir'> = {}
  ): Promise<InspectionMapMarker[]> {
    const qs = this.buildFilterQuery(filters).toString();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>(
      `/api/v1/inspections/map${qs ? `?${qs}` : ''}`
    );
    return raw.map(mapMapMarker);
  }

  async getInspection(_ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(`/api/v1/inspections/${inspectionId}`);
    return mapInspectionEnriched(raw);
  }

  async createInspection(
    _ctx: RequestContext,
    input: CreateInspectionInput
  ): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/inspections', {
      method: 'POST',
      body: JSON.stringify({
        road_id: input.roadId,
        chainage: input.chainage,
        image_url: input.imageUrl,
        image_width: input.imageWidth,
        image_height: input.imageHeight,
        latitude: input.latitude,
        longitude: input.longitude,
        location_source: input.locationSource,
        inspection_date: input.inspectionDate,
        notes: input.notes,
        severity: input.severity ?? null,
        sensitive_places: input.sensitivePlaces ?? [],
        sensitive_place_note: input.sensitivePlaceNote,
        assignment_id: input.assignmentId,
        run_ai_detection: input.runAiDetection ?? true,
      }),
    });
    return mapInspectionEnriched(raw);
  }

  async startReview(_ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/inspections/${inspectionId}/start-review`,
      { method: 'POST' }
    );
    return mapInspectionEnriched(raw);
  }

  async updateReviewInputs(
    _ctx: RequestContext,
    inspectionId: string,
    patch: {
      severity?: Severity | null;
      sensitivePlaces?: SensitivePlaceType[];
      sensitivePlaceNote?: string;
      notes?: string;
    }
  ): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/inspections/${inspectionId}/review-inputs`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          severity: patch.severity,
          sensitive_places: patch.sensitivePlaces,
          sensitive_place_note: patch.sensitivePlaceNote,
          notes: patch.notes,
        }),
      }
    );
    return mapInspectionEnriched(raw);
  }

  async runServerDetection(
    _ctx: RequestContext,
    inspectionId: string
  ): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/inspections/${inspectionId}/detect`,
      { method: 'POST' }
    );
    return mapInspectionEnriched(raw);
  }

  async saveDetectionRun(
    ctx: RequestContext,
    inspectionId: string,
    _run: Omit<DetectionRun, 'id' | 'organisationId' | 'inspectionId' | 'createdAt' | 'isSample'>,
    _items: Array<{ classLabel: string; confidence: number | null; bbox: NormalizedBbox }>
  ): Promise<InspectionEnriched> {
    // Server runs detection directly and persists the DetectionRun + Detections
    return this.runServerDetection(ctx, inspectionId);
  }

  async updateDetectionReview(
    _ctx: RequestContext,
    detectionId: string,
    action: 'confirm' | 'reject' | 'adjust',
    bbox?: NormalizedBbox
  ): Promise<Detection> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/detections/${detectionId}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify({ action, bbox }),
      }
    );
    return mapDetection(raw);
  }

  async bulkUpdateDetections(
    _ctx: RequestContext,
    inspectionId: string,
    detectionIds: string[],
    action: 'confirm' | 'reject'
  ): Promise<Detection[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>(
      `/api/v1/inspections/${inspectionId}/detections/bulk-review`,
      {
        method: 'POST',
        body: JSON.stringify({ detection_ids: detectionIds, action }),
      }
    );
    return raw.map(mapDetection);
  }

  async addManualDetection(
    _ctx: RequestContext,
    inspectionId: string,
    bbox: NormalizedBbox,
    classLabel = 'pothole',
    severity: Severity | null = null
  ): Promise<Detection> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/inspections/${inspectionId}/detections`,
      {
        method: 'POST',
        body: JSON.stringify({
          bbox,
          class_label: classLabel,
          severity: toBackendDetectionSeverity(severity),
        }),
      }
    );
    return mapDetection(raw);
  }

  async listInspectionAssignments(_ctx: RequestContext): Promise<InspectionAssignment[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>(
      '/api/v1/inspections/assignments'
    );
    return raw.map(mapInspectionAssignment);
  }

  async createInspectionAssignment(
    _ctx: RequestContext,
    input: { roadId: string; assigneeId: string; dueDate?: string; note?: string }
  ): Promise<InspectionAssignment> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/inspections/assignments', {
      method: 'POST',
      body: JSON.stringify({
        road_id: input.roadId,
        assignee_id: input.assigneeId,
        due_date: input.dueDate,
        note: input.note,
      }),
    });
    return mapInspectionAssignment(raw);
  }

  async listRepairs(_ctx: RequestContext): Promise<InspectionEnriched[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/repairs/workspace');
    return raw.map(mapInspectionEnriched);
  }

  async assignRepair(
    _ctx: RequestContext,
    inspectionId: string,
    input: { crewId: string; dueDate: string; notes: string; contractOverrideNote?: string }
  ): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/inspections/${inspectionId}/assign-repair`,
      {
        method: 'POST',
        body: JSON.stringify({
          crew_id: input.crewId,
          due_date: input.dueDate,
          notes: input.notes,
          contract_override_note: input.contractOverrideNote,
        }),
      }
    );
    return mapInspectionEnriched(raw);
  }

  async reassignRepair(
    _ctx: RequestContext,
    repairTaskId: string,
    crewId: string
  ): Promise<RepairTask> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/repairs/${repairTaskId}/reassign`,
      {
        method: 'PATCH',
        body: JSON.stringify({ crew_id: crewId }),
      }
    );
    return mapRepairTask(raw);
  }

  async updateRepairProgress(
    _ctx: RequestContext,
    repairTaskId: string,
    input: {
      status: 'In Progress' | 'Awaiting Verification';
      notes?: string;
      afterImageUrls?: string[];
    }
  ): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/repairs/${repairTaskId}/progress`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: input.status,
          notes: input.notes,
          after_image_urls: input.afterImageUrls,
        }),
      }
    );
    return mapInspectionEnriched(raw);
  }

  async reopenRepair(
    _ctx: RequestContext,
    inspectionId: string,
    reason: string
  ): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/inspections/${inspectionId}/reopen`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
    return mapInspectionEnriched(raw);
  }

  async listVerificationQueue(_ctx: RequestContext): Promise<InspectionEnriched[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/verification/queue');
    return raw.map(mapInspectionEnriched);
  }

  async recordVerificationDecision(
    _ctx: RequestContext,
    inspectionId: string,
    input: { outcome: VerificationOutcome; reason: string }
  ): Promise<InspectionEnriched> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/verification/${inspectionId}/decide`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    return mapInspectionEnriched(raw);
  }

  async listRecurrenceFlags(_ctx: RequestContext): Promise<RecurrenceFlag[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/recurrence/flags');
    return raw.map(mapRecurrenceFlag);
  }

  async reviewRecurrenceFlag(
    _ctx: RequestContext,
    flagId: string,
    decision: 'confirmed' | 'rejected',
    reason: string
  ): Promise<RecurrenceFlag> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(
      `/api/v1/recurrence/flags/${flagId}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, reason }),
      }
    );
    return mapRecurrenceFlag(raw);
  }

  async listRoads(_ctx: RequestContext): Promise<Road[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/roads');
    return raw.map(mapRoad);
  }

  async upsertRoad(
    _ctx: RequestContext,
    road: Omit<Road, 'id' | 'organisationId' | 'isSample'> & { id?: string }
  ): Promise<Road> {
    const body = JSON.stringify({
      code: road.code,
      name: road.name,
      geometry_geojson: road.geometryGeoJson ?? null,
      responsibility_type: road.responsibilityType,
      contract_reference: road.contractReference ?? null,
      coverage_start: road.coverageStart ?? null,
      coverage_end: road.coverageEnd ?? null,
      road_importance: road.roadImportance,
      notes: road.notes ?? null,
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = road.id
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await this.request<Record<string, any>>(`/api/v1/roads/${road.id}`, {
          method: 'PATCH',
          body,
        })
      : // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await this.request<Record<string, any>>('/api/v1/roads', {
          method: 'POST',
          body,
        });
    return mapRoad(raw);
  }

  async listUsers(_ctx: RequestContext): Promise<User[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/team/users');
    return raw.map(mapUser);
  }

  async listCrews(_ctx: RequestContext): Promise<Crew[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/team/crews');
    return raw.map(mapCrew);
  }

  async listInvitations(_ctx: RequestContext): Promise<Invitation[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/team/invitations');
    return raw.map(mapInvitation);
  }

  async inviteMember(
    _ctx: RequestContext,
    input: { email: string; role: Role; name?: string }
  ): Promise<Invitation> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/team/invitations', {
      method: 'POST',
      body: JSON.stringify({
        email: input.email,
        name: input.name ?? '',
        role: input.role,
      }),
    });
    return mapInvitation(raw);
  }

  async updateMemberRole(_ctx: RequestContext, userId: string, role: Role): Promise<User> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(`/api/v1/team/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    return mapUser(raw);
  }

  async setMemberStatus(
    _ctx: RequestContext,
    userId: string,
    status: 'active' | 'deactivated'
  ): Promise<User> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>(`/api/v1/team/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    return mapUser(raw);
  }

  async upsertCrew(
    _ctx: RequestContext,
    input: { id?: string; name: string; leadId?: string; memberIds: string[] }
  ): Promise<Crew> {
    const body = JSON.stringify({
      name: input.name,
      lead_id: input.leadId || null,
      member_ids: input.memberIds,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = input.id
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await this.request<Record<string, any>>(`/api/v1/team/crews/${input.id}`, {
          method: 'PATCH',
          body,
        })
      : // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await this.request<Record<string, any>>('/api/v1/team/crews', {
          method: 'POST',
          body,
        });
    return mapCrew(raw);
  }

  async getAnalyticsSummary(_ctx: RequestContext): Promise<AnalyticsSummary> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Record<string, any>>('/api/v1/analytics/summary');
    return mapAnalyticsSummary(raw);
  }

  async exportInspectionsCsv(_ctx: RequestContext): Promise<string> {
    return this.request<string>('/api/v1/analytics/export.csv', {}, { expectText: true });
  }

  async listActivity(_ctx: RequestContext, entityId?: string): Promise<ActivityEvent[]> {
    const path = entityId ? `/api/v1/inspections/${entityId}/activity` : '/api/v1/activity';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>(path);
    return raw.map(mapActivityEvent);
  }

  async listNotifications(_ctx: RequestContext): Promise<Notification[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await this.request<Array<Record<string, any>>>('/api/v1/notifications');
    return raw.map(mapNotification);
  }

  async markNotificationRead(_ctx: RequestContext, notificationId: string): Promise<void> {
    await this.request<void>(`/api/v1/notifications/${notificationId}/read`, {
      method: 'POST',
    });
  }

  async markAllNotificationsRead(_ctx: RequestContext): Promise<void> {
    await this.request<void>('/api/v1/notifications/read-all', {
      method: 'POST',
    });
  }
}
