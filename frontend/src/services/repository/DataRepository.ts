import type {
  ActivityEvent,
  AnalyticsSummary,
  AuthSession,
  Crew,
  CrewSummary,
  Detection,
  DetectionRun,
  Inspection,
  InspectionAssignment,
  InspectionMapMarker,
  InspectionStatus,
  Invitation,
  NormalizedBbox,
  Notification,
  Organisation,
  PaginatedResult,
  PriorityBand,
  PrioritySnapshot,
  RecurrenceFlag,
  RepairEvidence,
  RepairTask,
  ResponsibilityType,
  Road,
  Role,
  SensitivePlaceType,
  Severity,
  SubmitterSummary,
  User,
  VerificationDecision,
  VerificationOutcome,
} from '../../types/domain';

export class RepositoryError extends Error {
  constructor(
    public readonly code: 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION' | 'CONFLICT' | 'UNAUTHORIZED' | 'UNAVAILABLE',
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'RepositoryError';
  }
}

export interface InspectionListFilters {
  search?: string;
  status?: InspectionStatus | 'ALL';
  priorityBand?: PriorityBand | 'ALL';
  severity?: Severity | 'ALL';
  roadId?: string | 'ALL';
  responsibility?: ResponsibilityType | 'ALL';
  overdueOnly?: boolean;
  submittedBy?: string | 'ALL';
  sortBy?: 'submittedAt' | 'priorityScore' | 'status' | 'code' | 'inspectionDate' | 'severity';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface InspectionEnriched {
  inspection: Inspection;
  road: Road;
  submitter: SubmitterSummary | User;
  isRepairEligible?: boolean;
  priority: PrioritySnapshot | null;
  detections: Detection[];
  latestRun: DetectionRun | null;
  repairTask: RepairTask | null;
  crew: CrewSummary | Crew | null;
  evidence: RepairEvidence | null;
  verificationDecisions: VerificationDecision[];
  recurrenceFlags: RecurrenceFlag[];
  isOverdue: boolean;
}

export interface CreateInspectionInput {
  roadId: string;
  chainage?: string;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  latitude: number;
  longitude: number;
  locationSource: 'gps' | 'manual_pin';
  inspectionDate: string;
  notes: string;
  severity?: Severity | null;
  sensitivePlaces?: SensitivePlaceType[];
  sensitivePlaceNote?: string;
  assignmentId?: string;
  runAiDetection?: boolean;
}

export interface UploadedImageResult {
  imageUrl: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  imageWidth: number;
  imageHeight: number;
}

export interface RequestContext {
  userId: string;
  organisationId: string;
  role: Role;
}

export interface DataRepository {
  // Organisations & Auth
  login(email: string, password: string): Promise<AuthSession>;
  registerWorkspace(input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
    password: string;
  }): Promise<AuthSession>;
  acceptInvite(input: {
    token: string;
    name: string;
    password: string;
  }): Promise<AuthSession>;
  restoreSession(token: string): Promise<AuthSession>;
  listDemoOrganisations(): Promise<Organisation[]>;
  listDemoUsers(organisationId: string): Promise<User[]>;
  getOrganisation(ctx: RequestContext): Promise<Organisation>;
  updateOrganisation(
    ctx: RequestContext,
    patch: Partial<Pick<Organisation, 'name' | 'region'>>
  ): Promise<Organisation>;
  createWorkspace(input: {
    organisationName: string;
    region: string;
    adminName: string;
    adminEmail: string;
    password?: string;
  }): Promise<{ organisation: Organisation; user: User; accessToken?: string | null }>;

  // Uploads & Inspections
  uploadImage(ctx: RequestContext, file: File): Promise<UploadedImageResult>;
  listInspections(
    ctx: RequestContext,
    filters?: InspectionListFilters
  ): Promise<PaginatedResult<InspectionEnriched>>;
  listMapMarkers(
    ctx: RequestContext,
    filters?: Omit<InspectionListFilters, 'page' | 'pageSize' | 'sortBy' | 'sortDir'>
  ): Promise<InspectionMapMarker[]>;
  getInspection(ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched>;
  createInspection(
    ctx: RequestContext,
    input: CreateInspectionInput
  ): Promise<InspectionEnriched>;
  startReview(ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched>;
  updateReviewInputs(
    ctx: RequestContext,
    inspectionId: string,
    patch: {
      severity?: Severity | null;
      sensitivePlaces?: SensitivePlaceType[];
      sensitivePlaceNote?: string;
      notes?: string;
    }
  ): Promise<InspectionEnriched>;

  // Detections
  runServerDetection(ctx: RequestContext, inspectionId: string): Promise<InspectionEnriched>;
  saveDetectionRun(
    ctx: RequestContext,
    inspectionId: string,
    run: Omit<DetectionRun, 'id' | 'organisationId' | 'inspectionId' | 'createdAt' | 'isSample'>,
    items: Array<{
      classLabel: string;
      confidence: number | null;
      bbox: NormalizedBbox;
    }>
  ): Promise<InspectionEnriched>;
  updateDetectionReview(
    ctx: RequestContext,
    detectionId: string,
    action: 'confirm' | 'reject' | 'adjust',
    bbox?: NormalizedBbox
  ): Promise<Detection>;
  bulkUpdateDetections(
    ctx: RequestContext,
    inspectionId: string,
    detectionIds: string[],
    action: 'confirm' | 'reject'
  ): Promise<Detection[]>;
  addManualDetection(
    ctx: RequestContext,
    inspectionId: string,
    bbox: NormalizedBbox,
    classLabel?: string,
    severity?: Severity | null
  ): Promise<Detection>;

  // Inspection Assignments
  listInspectionAssignments(ctx: RequestContext): Promise<InspectionAssignment[]>;
  createInspectionAssignment(
    ctx: RequestContext,
    input: { roadId: string; assigneeId: string; dueDate?: string; note?: string }
  ): Promise<InspectionAssignment>;

  // Repairs
  listRepairs(ctx: RequestContext): Promise<InspectionEnriched[]>;
  assignRepair(
    ctx: RequestContext,
    inspectionId: string,
    input: { crewId: string; dueDate: string; notes: string; contractOverrideNote?: string }
  ): Promise<InspectionEnriched>;
  reassignRepair(
    ctx: RequestContext,
    repairTaskId: string,
    crewId: string
  ): Promise<RepairTask>;
  updateRepairProgress(
    ctx: RequestContext,
    repairTaskId: string,
    input: {
      status: 'In Progress' | 'Awaiting Verification';
      notes?: string;
      afterImageUrls?: string[];
    }
  ): Promise<InspectionEnriched>;
  reopenRepair(
    ctx: RequestContext,
    inspectionId: string,
    reason: string
  ): Promise<InspectionEnriched>;

  // Verification
  listVerificationQueue(ctx: RequestContext): Promise<InspectionEnriched[]>;
  recordVerificationDecision(
    ctx: RequestContext,
    inspectionId: string,
    input: { outcome: VerificationOutcome; reason: string }
  ): Promise<InspectionEnriched>;

  // Recurrence
  listRecurrenceFlags(ctx: RequestContext): Promise<RecurrenceFlag[]>;
  reviewRecurrenceFlag(
    ctx: RequestContext,
    flagId: string,
    decision: 'confirmed' | 'rejected',
    reason: string
  ): Promise<RecurrenceFlag>;

  // Roads
  listRoads(ctx: RequestContext): Promise<Road[]>;
  upsertRoad(
    ctx: RequestContext,
    road: Omit<Road, 'id' | 'organisationId' | 'isSample'> & { id?: string }
  ): Promise<Road>;

  // Team & Crews & Invitations
  listUsers(ctx: RequestContext): Promise<User[]>;
  listCrews(ctx: RequestContext): Promise<Crew[]>;
  listInvitations(ctx: RequestContext): Promise<Invitation[]>;
  inviteMember(
    ctx: RequestContext,
    input: { email: string; role: Role; name?: string }
  ): Promise<Invitation>;
  updateMemberRole(ctx: RequestContext, userId: string, role: Role): Promise<User>;
  setMemberStatus(
    ctx: RequestContext,
    userId: string,
    status: 'active' | 'deactivated'
  ): Promise<User>;
  upsertCrew(
    ctx: RequestContext,
    input: { id?: string; name: string; leadId?: string; memberIds: string[] }
  ): Promise<Crew>;

  // Analytics, Activity & Notifications
  getAnalyticsSummary(ctx: RequestContext): Promise<AnalyticsSummary>;
  exportInspectionsCsv(ctx: RequestContext): Promise<string>;
  listActivity(ctx: RequestContext, entityId?: string): Promise<ActivityEvent[]>;
  listNotifications(ctx: RequestContext): Promise<Notification[]>;
  markNotificationRead(ctx: RequestContext, notificationId: string): Promise<void>;
  markAllNotificationsRead(ctx: RequestContext): Promise<void>;
}
