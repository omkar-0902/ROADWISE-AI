/**
 * Core domain types for ROADWISE AI post-login application.
 * Six-role model aligned with FastAPI backend RBAC.
 */

export type Role =
  | 'owner'
  | 'admin'
  | 'operations_manager'
  | 'field_inspector'
  | 'maintenance_crew'
  | 'verification_officer';

export type MemberStatus = 'active' | 'invited' | 'deactivated';

export type ResponsibilityType = 'client_owned' | 'contract' | 'external';

export type RoadImportance = 'Low' | 'Medium' | 'High';

export type InspectionStatus =
  | 'New'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Awaiting Verification'
  | 'Verified'
  | 'Needs Rework'
  | 'Reopened';

export type Severity = 'Low' | 'Moderate' | 'High';

export type PriorityBand = 'Critical' | 'High' | 'Medium' | 'Low';

export type SensitivePlaceType = 'school' | 'hospital' | 'other';

export type VerificationOutcome = 'Verified' | 'Needs Rework' | 'Unable to Confirm';

export type DetectionRunStatus =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'completed_empty'
  | 'failed'
  | 'timed_out';

export type DetectionReviewStatus = 'pending' | 'confirmed' | 'rejected';

export type RecurrenceStatus = 'pending' | 'confirmed' | 'rejected';

export interface NormalizedBbox {
  /** Top-left X as fraction 0..1 */
  x: number;
  /** Top-left Y as fraction 0..1 */
  y: number;
  /** Width as fraction 0..1 */
  w: number;
  /** Height as fraction 0..1 */
  h: number;
}

export interface Organisation {
  id: string;
  name: string;
  region: string;
  createdAt: string;
  isSample: boolean;
}

export interface User {
  id: string;
  organisationId: string;
  name: string;
  email: string;
  role: Role;
  status: MemberStatus;
  lastActiveAt: string;
  avatarInitials: string;
  isSample: boolean;
}

export interface SubmitterSummary {
  id: string;
  name: string;
  role: Role;
}

export interface CrewSummary {
  id: string;
  name: string;
}

export interface Crew {
  id: string;
  organisationId: string;
  name: string;
  leadId?: string;
  memberIds: string[];
  createdAt: string;
  isSample: boolean;
}

export interface Invitation {
  id: string;
  organisationId: string;
  email: string;
  name?: string;
  role: Role;
  token: string;
  inviteUrl: string;
  createdBy: string;
  createdAt: string;
  acceptedAt?: string;
  isSample: boolean;
}

export interface Road {
  id: string;
  organisationId: string;
  code: string;
  name: string;
  geometryGeoJson?: {
    type: 'LineString';
    coordinates: Array<[number, number]>; // [lng, lat]
  };
  responsibilityType: ResponsibilityType;
  contractReference?: string;
  coverageStart?: string;
  coverageEnd?: string;
  roadImportance: RoadImportance;
  notes?: string;
  isSample: boolean;
}

export interface InspectionAssignment {
  id: string;
  organisationId: string;
  roadId: string;
  assigneeId: string;
  assignedBy: string;
  dueDate?: string;
  note?: string;
  status: 'pending' | 'completed' | 'cancelled';
  createdAt: string;
  isSample: boolean;
}

export interface Inspection {
  id: string;
  organisationId: string;
  code: string;
  imageUrl: string;
  thumbnailUrl?: string;
  imageWidth: number;
  imageHeight: number;
  latitude: number;
  longitude: number;
  locationSource: 'gps' | 'manual_pin';
  roadId: string;
  chainage?: string;
  inspectionDate: string;
  notes: string;
  submittedBy: string;
  submittedAt: string;
  status: InspectionStatus;
  /** Always human-set/overridden */
  severity: Severity | null;
  /** Model overall_severity suggestion mapped to UI severity */
  aiSuggestedSeverity: Severity | null;
  sensitivePlaces: SensitivePlaceType[];
  sensitivePlaceNote?: string;
  unableToConfirmFlag?: {
    reason: string;
    decidedBy: string;
    decidedAt: string;
  };
  isSample: boolean;
}

export interface DetectionRun {
  id: string;
  organisationId: string;
  inspectionId: string;
  provider: 'mock' | 'http' | 'ml';
  modelName: string;
  modelVersion: string;
  status: DetectionRunStatus;
  durationMs?: number;
  errorMessage?: string;
  annotatedImageUrl?: string;
  noDetectionMessage?: string;
  mock?: boolean;
  rawResponse?: unknown;
  createdAt: string;
  isSample: boolean;
}

export interface Detection {
  id: string;
  organisationId: string;
  inspectionId: string;
  runId?: string;
  source: 'model' | 'reviewer';
  classLabel: string;
  confidence: number | null;
  areaPercent?: number | null;
  severity?: Severity | null;
  bbox: NormalizedBbox;
  originalBbox?: NormalizedBbox;
  reviewStatus: DetectionReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  isSample: boolean;
}

export interface PriorityFactors {
  severity: number;
  roadImportance: number;
  sensitivePlaces: number;
  recurrence: number;
  waitingTime: number;
}

export interface PrioritySnapshot {
  id: string;
  organisationId: string;
  inspectionId: string;
  score: number;
  band: PriorityBand;
  factors: PriorityFactors;
  computedAt: string;
  isSample: boolean;
}

export interface RepairTask {
  id: string;
  organisationId: string;
  inspectionId: string;
  crewId: string;
  assignedBy: string;
  assignmentDate: string;
  dueDate: string;
  contractOverrideNote?: string;
  status: InspectionStatus;
  notes: string;
  isOverdue?: boolean;
  isSample: boolean;
}

export interface RepairEvidence {
  id: string;
  organisationId: string;
  repairTaskId: string;
  beforeImageUrl: string;
  afterImageUrls: string[];
  notes: string;
  uploadedBy: string;
  uploadedAt: string;
  isSample: boolean;
}

export interface VerificationDecision {
  id: string;
  organisationId: string;
  repairTaskId: string;
  inspectionId: string;
  outcome: VerificationOutcome;
  reason: string;
  reviewerId: string;
  reviewerName: string;
  decidedAt: string;
  isSample: boolean;
}

export interface RecurrenceFlag {
  id: string;
  organisationId: string;
  newInspectionId: string;
  priorInspectionId: string;
  priorRepairTaskId: string;
  roadId: string;
  distanceMeters: number;
  status: RecurrenceStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reason?: string;
  createdAt: string;
  isSample: boolean;
  newInspectionCode?: string;
  priorInspectionCode?: string;
  priorInspectionDate?: string;
  priorRepairStatus?: string;
  priorRepairDueDate?: string;
  priorAfterImageUrls?: string[];
  roadCode?: string;
  roadName?: string;
}

export interface ActivityEvent {
  id: string;
  organisationId: string;
  entityType: 'inspection' | 'repair' | 'verification' | 'recurrence' | 'road' | 'team';
  entityId: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  reason?: string;
  summary: string;
  createdAt: string;
  isSample: boolean;
}

export interface Notification {
  id: string;
  organisationId: string;
  recipientRole?: Role;
  recipientUserId?: string;
  title: string;
  body: string;
  entityUrl: string;
  read: boolean;
  createdAt: string;
  isSample: boolean;
}

export interface AuthSession {
  user: User;
  organisation: Organisation;
  accessToken: string | null;
  isDemoMode: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InspectionMapMarker {
  id: string;
  code: string;
  latitude: number;
  longitude: number;
  priorityScore: number;
  priorityBand: PriorityBand;
  status: InspectionStatus;
  severity: Severity | null;
  aiSuggestedSeverity: Severity | null;
  roadId: string;
  roadCode: string;
  roadName: string;
  responsibilityType: ResponsibilityType;
  isRepairEligible: boolean;
  isOverdue: boolean;
}

export interface AnalyticsSummary {
  orgId: string;
  totalInspections: number;
  byStatus: Record<string, number>;
  byPriorityBand: Record<string, number>;
  byVerificationOutcome: Record<string, number>;
  byDetectionReviewStatus: Record<string, number>;
  highOrCriticalCount: number;
  pendingRepairsCount: number;
  overdueRepairsCount: number;
  awaitingVerificationCount: number;
  verifiedCount: number;
  pendingRecurrenceFlags: number;
  confirmedRecurrenceFlags: number;
  possibleRecurrenceCases: number;
}
