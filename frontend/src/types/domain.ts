/**
 * Core domain types for ROADWISE AI post-login application.
 * Two-role model: 'administrator' and 'field_ops'.
 */

export type Role = 'administrator' | 'field_ops';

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
  | 'Reopened'
  | 'Closed';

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

export interface Crew {
  id: string;
  organisationId: string;
  name: string;
  memberIds: string[];
  createdAt: string;
  isSample: boolean;
}

export interface Invitation {
  id: string;
  organisationId: string;
  email: string;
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
  /** Always reviewer-set; never labelled as AI output */
  severity: Severity | null;
  /** Reserved for future model documentation; stays null */
  aiSuggestedSeverity: Severity | null;
  sensitivePlaces: SensitivePlaceType[];
  sensitivePlaceNote?: string;
  closedReason?: string;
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
  provider: 'mock' | 'http';
  modelName: string;
  modelVersion: string;
  status: DetectionRunStatus;
  durationMs?: number;
  errorMessage?: string;
  annotatedImageUrl?: string;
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
  isDemoMode: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
