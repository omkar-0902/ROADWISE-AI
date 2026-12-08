import type {
  ActivityEvent,
  AnalyticsSummary,
  Crew,
  CrewSummary,
  Detection,
  DetectionReviewStatus,
  DetectionRun,
  DetectionRunStatus,
  Inspection,
  InspectionAssignment,
  InspectionMapMarker,
  InspectionStatus,
  Invitation,
  NormalizedBbox,
  Notification,
  Organisation,
  PriorityBand,
  PrioritySnapshot,
  RecurrenceFlag,
  RecurrenceStatus,
  RepairEvidence,
  RepairTask,
  ResponsibilityType,
  Road,
  RoadImportance,
  Role,
  SensitivePlaceType,
  Severity,
  SubmitterSummary,
  User,
  VerificationDecision,
  VerificationOutcome,
} from '../../types/domain';
import type { InspectionEnriched, InspectionListFilters, UploadedImageResult } from './DataRepository';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RawRecord = Record<string, any>;

export function normaliseSeverity(value: string | null | undefined): Severity | null {
  if (!value) return null;
  const lower = value.trim().toLowerCase();
  if (lower === 'high') return 'High';
  if (lower === 'medium' || lower === 'moderate') return 'Moderate';
  if (lower === 'low') return 'Low';
  return null;
}

export function toBackendDetectionSeverity(
  value: Severity | null | undefined
): 'low' | 'medium' | 'high' | undefined {
  if (!value) return undefined;
  if (value === 'High') return 'high';
  if (value === 'Moderate') return 'medium';
  return 'low';
}

export function toBackendSortBy(
  sortBy: InspectionListFilters['sortBy']
): 'code' | 'inspection_date' | 'priority_score' | 'status' | 'severity' | 'submitted_at' {
  switch (sortBy) {
    case 'code':
      return 'code';
    case 'inspectionDate':
      return 'inspection_date';
    case 'priorityScore':
      return 'priority_score';
    case 'status':
      return 'status';
    case 'severity':
      return 'severity';
    case 'submittedAt':
    default:
      return 'submitted_at';
  }
}

export function mapOrganisation(raw: RawRecord): Organisation {
  return {
    id: String(raw.id),
    name: String(raw.name),
    region: String(raw.region ?? ''),
    createdAt: String(raw.created_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapUser(raw: RawRecord): User {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    name: String(raw.name),
    email: String(raw.email),
    role: raw.role as Role,
    status: raw.status as User['status'],
    lastActiveAt: String(raw.last_active_at),
    avatarInitials: String(raw.avatar_initials ?? 'U'),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapSubmitterSummary(raw: RawRecord): SubmitterSummary {
  return {
    id: String(raw.id),
    name: String(raw.name),
    role: raw.role as Role,
  };
}

export function mapCrewSummary(raw: RawRecord): CrewSummary {
  return {
    id: String(raw.id),
    name: String(raw.name),
  };
}

export function mapCrew(raw: RawRecord): Crew {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    name: String(raw.name),
    leadId: raw.lead_id ? String(raw.lead_id) : undefined,
    memberIds: Array.isArray(raw.member_ids) ? raw.member_ids.map(String) : [],
    createdAt: String(raw.created_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapInvitation(raw: RawRecord): Invitation {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const relOrAbs = String(raw.invite_url || `/accept-invite?token=${raw.token}`);
  const inviteUrl = relOrAbs.startsWith('http') ? relOrAbs : `${origin}${relOrAbs}`;
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    email: String(raw.email),
    name: raw.name ? String(raw.name) : undefined,
    role: raw.role as Role,
    token: String(raw.token),
    inviteUrl,
    createdBy: String(raw.created_by),
    createdAt: String(raw.created_at),
    acceptedAt: raw.accepted_at ? String(raw.accepted_at) : undefined,
    isSample: Boolean(raw.is_sample),
  };
}

export function mapRoad(raw: RawRecord): Road {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    code: String(raw.code),
    name: String(raw.name),
    geometryGeoJson: raw.geometry_geojson ?? undefined,
    responsibilityType: raw.responsibility_type as ResponsibilityType,
    contractReference: raw.contract_reference ?? undefined,
    coverageStart: raw.coverage_start ?? undefined,
    coverageEnd: raw.coverage_end ?? undefined,
    roadImportance: raw.road_importance as RoadImportance,
    notes: raw.notes ?? undefined,
    isSample: Boolean(raw.is_sample),
  };
}

export function mapInspectionAssignment(raw: RawRecord): InspectionAssignment {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    roadId: String(raw.road_id),
    assigneeId: String(raw.assignee_id),
    assignedBy: String(raw.assigned_by),
    dueDate: raw.due_date ?? undefined,
    note: raw.note ?? undefined,
    status: raw.status as InspectionAssignment['status'],
    createdAt: String(raw.created_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapInspection(raw: RawRecord): Inspection {
  const flag = raw.unable_to_confirm_flag;
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    code: String(raw.code),
    imageUrl: String(raw.image_url),
    thumbnailUrl: raw.thumbnail_url ?? undefined,
    imageWidth: Number(raw.image_width ?? 1280),
    imageHeight: Number(raw.image_height ?? 720),
    latitude: Number(raw.latitude),
    longitude: Number(raw.longitude),
    locationSource: (raw.location_source ?? 'gps') as Inspection['locationSource'],
    roadId: String(raw.road_id),
    chainage: raw.chainage ?? undefined,
    inspectionDate: String(raw.inspection_date),
    notes: String(raw.notes ?? ''),
    submittedBy: String(raw.submitted_by),
    submittedAt: String(raw.submitted_at),
    status: raw.status as InspectionStatus,
    severity: normaliseSeverity(raw.severity),
    aiSuggestedSeverity: normaliseSeverity(raw.ai_suggested_severity),
    sensitivePlaces: Array.isArray(raw.sensitive_places)
      ? (raw.sensitive_places as SensitivePlaceType[])
      : [],
    sensitivePlaceNote: raw.sensitive_place_note ?? undefined,
    unableToConfirmFlag: flag
      ? {
          reason: String(flag.reason),
          decidedBy: String(flag.decided_by ?? flag.decidedBy ?? ''),
          decidedAt: String(flag.decided_at ?? flag.decidedAt ?? ''),
        }
      : undefined,
    isSample: Boolean(raw.is_sample),
  };
}

export function mapDetectionRun(raw: RawRecord): DetectionRun {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    inspectionId: String(raw.inspection_id),
    provider: raw.provider as DetectionRun['provider'],
    modelName: String(raw.model_name),
    modelVersion: String(raw.model_version),
    status: raw.status as DetectionRunStatus,
    durationMs: raw.duration_ms ?? undefined,
    errorMessage: raw.error_message ?? undefined,
    annotatedImageUrl: raw.annotated_image_url ?? undefined,
    noDetectionMessage: raw.no_detection_message ?? undefined,
    mock: Boolean(raw.mock),
    rawResponse: raw.raw_response ?? undefined,
    createdAt: String(raw.created_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapDetection(raw: RawRecord): Detection {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    inspectionId: String(raw.inspection_id),
    runId: raw.run_id ?? undefined,
    source: raw.source as Detection['source'],
    classLabel: String(raw.class_label),
    confidence: raw.confidence !== null && raw.confidence !== undefined ? Number(raw.confidence) : null,
    areaPercent:
      raw.area_percent !== null && raw.area_percent !== undefined ? Number(raw.area_percent) : null,
    severity: normaliseSeverity(raw.severity),
    bbox: raw.bbox as NormalizedBbox,
    originalBbox: raw.original_bbox ?? undefined,
    reviewStatus: raw.review_status as DetectionReviewStatus,
    reviewedBy: raw.reviewed_by ?? undefined,
    reviewedAt: raw.reviewed_at ?? undefined,
    isSample: Boolean(raw.is_sample),
  };
}

export function mapPrioritySnapshot(raw: RawRecord): PrioritySnapshot {
  const f = raw.factors ?? {};
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    inspectionId: String(raw.inspection_id),
    score: Number(raw.score),
    band: raw.band as PriorityBand,
    factors: {
      severity: Number(f.severity ?? 0),
      roadImportance: Number(f.road_importance ?? f.roadImportance ?? 0),
      sensitivePlaces: Number(f.sensitive_places ?? f.sensitivePlaces ?? 0),
      recurrence: Number(f.recurrence ?? 0),
      waitingTime: Number(f.waiting_time ?? f.waitingTime ?? 0),
    },
    computedAt: String(raw.computed_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapRepairTask(raw: RawRecord): RepairTask {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    inspectionId: String(raw.inspection_id),
    crewId: String(raw.crew_id),
    assignedBy: String(raw.assigned_by),
    assignmentDate: String(raw.assignment_date),
    dueDate: String(raw.due_date),
    contractOverrideNote: raw.contract_override_note ?? undefined,
    status: raw.status as InspectionStatus,
    notes: String(raw.notes ?? ''),
    isOverdue: Boolean(raw.is_overdue),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapRepairEvidence(raw: RawRecord): RepairEvidence {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    repairTaskId: String(raw.repair_task_id),
    beforeImageUrl: String(raw.before_image_url),
    afterImageUrls: Array.isArray(raw.after_image_urls) ? raw.after_image_urls.map(String) : [],
    notes: String(raw.notes ?? ''),
    uploadedBy: String(raw.uploaded_by),
    uploadedAt: String(raw.uploaded_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapVerificationDecision(raw: RawRecord): VerificationDecision {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    repairTaskId: String(raw.repair_task_id),
    inspectionId: String(raw.inspection_id),
    outcome: raw.outcome as VerificationOutcome,
    reason: String(raw.reason),
    reviewerId: String(raw.reviewer_id),
    reviewerName: String(raw.reviewer_name),
    decidedAt: String(raw.decided_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapRecurrenceFlag(raw: RawRecord): RecurrenceFlag {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    newInspectionId: String(raw.new_inspection_id),
    priorInspectionId: String(raw.prior_inspection_id),
    priorRepairTaskId: String(raw.prior_repair_task_id),
    roadId: String(raw.road_id),
    distanceMeters: Number(raw.distance_meters),
    status: raw.status as RecurrenceStatus,
    reviewedBy: raw.reviewed_by ?? undefined,
    reviewedAt: raw.reviewed_at ?? undefined,
    reason: raw.reason ?? undefined,
    createdAt: String(raw.created_at),
    isSample: Boolean(raw.is_sample),
    newInspectionCode: raw.new_inspection_code ?? undefined,
    priorInspectionCode: raw.prior_inspection_code ?? undefined,
    priorInspectionDate: raw.prior_inspection_date ?? undefined,
    priorRepairStatus: raw.prior_repair_status ?? undefined,
    priorRepairDueDate: raw.prior_repair_due_date ?? undefined,
    priorAfterImageUrls: Array.isArray(raw.prior_after_image_urls)
      ? raw.prior_after_image_urls.map(String)
      : undefined,
    roadCode: raw.road_code ?? undefined,
    roadName: raw.road_name ?? undefined,
  };
}

export function mapInspectionEnriched(raw: RawRecord): InspectionEnriched {
  return {
    inspection: mapInspection(raw.inspection),
    road: mapRoad(raw.road),
    submitter: raw.submitter
      ? mapSubmitterSummary(raw.submitter)
      : { id: String(raw.inspection?.submitted_by ?? ''), name: 'Staff', role: 'field_inspector' },
    isRepairEligible: Boolean(raw.is_repair_eligible),
    priority: raw.priority ? mapPrioritySnapshot(raw.priority) : null,
    latestRun: raw.latest_run ? mapDetectionRun(raw.latest_run) : null,
    detections: Array.isArray(raw.detections) ? raw.detections.map(mapDetection) : [],
    repairTask: raw.repair_task ? mapRepairTask(raw.repair_task) : null,
    crew: raw.crew ? mapCrewSummary(raw.crew) : null,
    evidence: raw.evidence ? mapRepairEvidence(raw.evidence) : null,
    verificationDecisions: Array.isArray(raw.verification_decisions)
      ? raw.verification_decisions.map(mapVerificationDecision)
      : [],
    recurrenceFlags: Array.isArray(raw.recurrence_flags)
      ? raw.recurrence_flags.map(mapRecurrenceFlag)
      : [],
    isOverdue: Boolean(raw.is_overdue),
  };
}

export function mapMapMarker(raw: RawRecord): InspectionMapMarker {
  return {
    id: String(raw.id),
    code: String(raw.code),
    latitude: Number(raw.latitude),
    longitude: Number(raw.longitude),
    priorityScore: Number(raw.priority_score ?? 0),
    priorityBand: (raw.priority_band ?? 'Low') as PriorityBand,
    status: raw.status as InspectionStatus,
    severity: normaliseSeverity(raw.severity),
    aiSuggestedSeverity: normaliseSeverity(raw.ai_suggested_severity),
    roadId: String(raw.road_id),
    roadCode: String(raw.road_code),
    roadName: String(raw.road_name),
    responsibilityType: raw.responsibility_type as ResponsibilityType,
    isRepairEligible: Boolean(raw.is_repair_eligible),
    isOverdue: Boolean(raw.is_overdue),
  };
}

export function mapAnalyticsSummary(raw: RawRecord): AnalyticsSummary {
  return {
    orgId: String(raw.org_id),
    totalInspections: Number(raw.total_inspections ?? 0),
    byStatus: raw.by_status ?? {},
    byPriorityBand: raw.by_priority_band ?? {},
    byVerificationOutcome: raw.by_verification_outcome ?? {},
    byDetectionReviewStatus: raw.by_detection_review_status ?? {},
    highOrCriticalCount: Number(raw.high_or_critical_count ?? 0),
    pendingRepairsCount: Number(raw.pending_repairs_count ?? 0),
    overdueRepairsCount: Number(raw.overdue_repairs_count ?? 0),
    awaitingVerificationCount: Number(raw.awaiting_verification_count ?? 0),
    verifiedCount: Number(raw.verified_count ?? 0),
    pendingRecurrenceFlags: Number(raw.pending_recurrence_flags ?? 0),
    confirmedRecurrenceFlags: Number(raw.confirmed_recurrence_flags ?? 0),
    possibleRecurrenceCases: Number(raw.possible_recurrence_cases ?? 0),
  };
}

export function mapActivityEvent(raw: RawRecord): ActivityEvent {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    entityType: raw.entity_type as ActivityEvent['entityType'],
    entityId: String(raw.entity_id),
    actorId: String(raw.actor_id),
    actorName: String(raw.actor_name),
    actorRole: raw.actor_role as Role,
    action: String(raw.action),
    fromStatus: raw.from_status ?? undefined,
    toStatus: raw.to_status ?? undefined,
    reason: raw.reason ?? undefined,
    summary: String(raw.summary),
    createdAt: String(raw.created_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapNotification(raw: RawRecord): Notification {
  return {
    id: String(raw.id),
    organisationId: String(raw.org_id),
    recipientRole: (raw.recipient_role as Role) ?? undefined,
    recipientUserId: raw.recipient_user_id ?? undefined,
    title: String(raw.title),
    body: String(raw.body),
    entityUrl: String(raw.entity_url),
    read: Boolean(raw.read),
    createdAt: String(raw.created_at),
    isSample: Boolean(raw.is_sample),
  };
}

export function mapUploadedImage(raw: RawRecord): UploadedImageResult {
  return {
    imageUrl: String(raw.image_url),
    filename: String(raw.filename),
    contentType: String(raw.content_type),
    sizeBytes: Number(raw.size_bytes),
    imageWidth: Number(raw.image_width),
    imageHeight: Number(raw.image_height),
  };
}
