# ROADWISE AI — Frontend Domain Data Model

All entities live in `src/types/domain.ts`, carry `organisationId` (except `Organisation` itself), and use strict TypeScript unions. Seeded demo records carry `isSample: true`.

---

## Core Types & Enums

- **Role:** `'administrator' | 'field_ops'`
- **MemberStatus:** `'active' | 'invited' | 'deactivated'`
- **ResponsibilityType:** `'client_owned' | 'contract' | 'external'`
- **RoadImportance:** `'Low' | 'Medium' | 'High'`
- **InspectionStatus:**
  `'New' | 'Under Review' | 'Assigned' | 'In Progress' | 'Awaiting Verification' | 'Verified' | 'Needs Rework' | 'Reopened' | 'Closed'`
  *(Overdue is derived: `dueDate < now && ['Assigned', 'In Progress', 'Needs Rework'].includes(status)`)*
- **Severity:** `'Low' | 'Moderate' | 'High'` *(always reviewer-set)*
- **PriorityBand:** `'Critical' | 'High' | 'Medium' | 'Low'`
- **VerificationOutcome:** `'Verified' | 'Needs Rework' | 'Unable to Confirm'`
- **DetectionRunStatus:** `'queued' | 'processing' | 'completed' | 'completed_empty' | 'failed' | 'timed_out'`
- **DetectionReviewStatus:** `'pending' | 'confirmed' | 'rejected'`
- **RecurrenceStatus:** `'pending' | 'confirmed' | 'rejected'`

---

## Entities

1. **Organisation:** `id`, `name`, `region`, `createdAt`, `isSample`
2. **User / Membership:** `id`, `organisationId`, `name`, `email`, `role` (`administrator` | `field_ops`), `status` (`active` | `invited` | `deactivated`), `lastActiveAt`, `avatarInitials`, `isSample`
3. **Crew & CrewMembership:** `id`, `organisationId`, `name`, `memberIds: string[]`, `createdAt`, `isSample`
4. **Invitation:** `id`, `organisationId`, `email`, `role`, `token`, `inviteUrl`, `createdBy`, `createdAt`, `acceptedAt?`, `isSample`
5. **Road:** `id`, `organisationId`, `code` (e.g. `SEG-04`), `name`, `geometryGeoJson?`, `responsibilityType`, `contractReference?`, `coverageStart?`, `coverageEnd?`, `roadImportance`, `notes?`, `isSample`
6. **InspectionAssignment:** `id`, `organisationId`, `roadId`, `assigneeId`, `assignedBy`, `dueDate?`, `note?`, `status` (`pending` | `completed` | `cancelled`), `createdAt`, `isSample`
7. **Inspection (Road Damage Report):** `id`, `organisationId`, `code` (e.g. `INS-0412`), `imageUrl`, `thumbnailUrl?`, `imageWidth`, `imageHeight`, `latitude`, `longitude`, `locationSource` (`gps` | `manual_pin`), `roadId`, `chainage?`, `inspectionDate`, `notes`, `submittedBy`, `submittedAt`, `status`, `severity: Severity | null`, `aiSuggestedSeverity: Severity | null` (always `null`), `sensitivePlaces: Array<'school' | 'hospital' | 'other'>`, `sensitivePlaceNote?`, `closedReason?`, `isSample`
8. **DetectionRun:** `id`, `organisationId`, `inspectionId`, `provider` (`mock` | `http`), `modelName`, `modelVersion`, `status`, `durationMs?`, `errorMessage?`, `annotatedImageUrl?`, `rawResponse?`, `createdAt`, `isSample`
9. **Detection:** `id`, `organisationId`, `inspectionId`, `runId?`, `source` (`model` | `reviewer`), `classLabel`, `confidence: number | null`, `bbox: { x: number; y: number; w: number; h: number }` *(normalised `0..1` from top-left)*, `originalBbox?: { x: number; y: number; w: number; h: number }`, `reviewStatus`, `reviewedBy?`, `reviewedAt?`, `isSample`
10. **PrioritySnapshot:** `id`, `organisationId`, `inspectionId`, `score` (`0..100`), `band`, `factors: { severity: number; roadImportance: number; sensitivePlaces: number; recurrence: number; waitingTime: number }`, `computedAt`, `isSample`
11. **RepairTask:** `id`, `organisationId`, `inspectionId`, `crewId`, `assignedBy`, `assignmentDate`, `dueDate`, `contractOverrideNote?`, `status`, `notes`, `isSample`
12. **RepairEvidence:** `id`, `organisationId`, `repairTaskId`, `beforeImageUrl`, `afterImageUrls: string[]`, `notes`, `uploadedBy`, `uploadedAt`, `isSample`
13. **VerificationDecision:** `id`, `organisationId`, `repairTaskId`, `inspectionId`, `outcome`, `reason`, `reviewerId`, `reviewerName`, `decidedAt` *(immutable; later decisions append a new record)*, `isSample`
14. **RecurrenceFlag:** `id`, `organisationId`, `newInspectionId`, `priorInspectionId`, `priorRepairTaskId`, `roadId`, `distanceMeters`, `status`, `reviewedBy?`, `reviewedAt?`, `reason?`, `createdAt`, `isSample`
15. **ActivityEvent:** `id`, `organisationId`, `entityType`, `entityId`, `actorId`, `actorName`, `actorRole`, `action`, `fromStatus?`, `toStatus?`, `reason?`, `summary`, `createdAt`, `isSample`
16. **Notification:** `id`, `organisationId`, `recipientRole?`, `recipientUserId?`, `title`, `body`, `entityUrl`, `read`, `createdAt`, `isSample`
