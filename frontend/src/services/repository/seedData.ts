import { computePriorityScore } from '../../domain/priority';
import type {
  ActivityEvent,
  Crew,
  Detection,
  DetectionRun,
  Inspection,
  InspectionAssignment,
  InspectionStatus,
  Invitation,
  Notification,
  Organisation,
  PrioritySnapshot,
  RecurrenceFlag,
  RepairEvidence,
  RepairTask,
  Road,
  Severity,
  User,
  VerificationDecision,
} from '../../types/domain';

export interface SeedDatabase {
  organisations: Organisation[];
  users: User[];
  crews: Crew[];
  invitations: Invitation[];
  roads: Road[];
  inspectionAssignments: InspectionAssignment[];
  inspections: Inspection[];
  detectionRuns: DetectionRun[];
  detections: Detection[];
  prioritySnapshots: PrioritySnapshot[];
  repairTasks: RepairTask[];
  repairEvidences: RepairEvidence[];
  verificationDecisions: VerificationDecision[];
  recurrenceFlags: RecurrenceFlag[];
  activityEvents: ActivityEvent[];
  notifications: Notification[];
}

const ROAD_IMAGES = [
  '/images/road/rw-02-pothole-inspection-960.jpg',
  '/images/road/rw-01-hero-wide-1280.jpg',
  '/images/road/rw-03-macro-cracks-960.jpg',
  '/images/road/rw-04-macro-aggregate-640.jpg',
  '/images/road/rw-05-repair-before-1280.jpg',
];

const AFTER_IMAGE = '/images/road/rw-06-repair-after-1280.jpg';

export function buildSeedDatabase(): SeedDatabase {
  const organisations: Organisation[] = [
    {
      id: 'org-abc',
      name: 'ABC Infrastructure Pvt. Ltd.',
      region: 'Bengaluru Metro Corridor',
      createdAt: '2025-11-01T08:00:00Z',
      isSample: true,
    },
    {
      id: 'org-metro',
      name: 'MetroCivil Roadworks Ltd.',
      region: 'Pune Expressway Sector',
      createdAt: '2026-01-15T08:00:00Z',
      isSample: true,
    },
  ];

  const users: User[] = [
    {
      id: 'usr-abc-adm1',
      organisationId: 'org-abc',
      name: 'Ananya Rao',
      email: 'owner@abcinfra.in',
      role: 'owner',
      status: 'active',
      lastActiveAt: '2026-12-06T10:15:00Z',
      avatarInitials: 'AR',
      isSample: true,
    },
    {
      id: 'usr-abc-adm2',
      organisationId: 'org-abc',
      name: 'Vikram Desai',
      email: 'admin@abcinfra.in',
      role: 'admin',
      status: 'active',
      lastActiveAt: '2026-12-05T17:40:00Z',
      avatarInitials: 'VD',
      isSample: true,
    },
    {
      id: 'usr-abc-ops1',
      organisationId: 'org-abc',
      name: 'Priya Menon',
      email: 'ops@abcinfra.in',
      role: 'operations_manager',
      status: 'active',
      lastActiveAt: '2026-12-06T09:10:00Z',
      avatarInitials: 'PM',
      isSample: true,
    },
    {
      id: 'usr-abc-fo1',
      organisationId: 'org-abc',
      name: 'Rohan Kulkarni',
      email: 'inspector@abcinfra.in',
      role: 'field_inspector',
      status: 'active',
      lastActiveAt: '2026-12-06T09:50:00Z',
      avatarInitials: 'RK',
      isSample: true,
    },
    {
      id: 'usr-abc-fo2',
      organisationId: 'org-abc',
      name: 'Meera Nair',
      email: 'verifier@abcinfra.in',
      role: 'verification_officer',
      status: 'active',
      lastActiveAt: '2026-12-06T08:30:00Z',
      avatarInitials: 'MN',
      isSample: true,
    },
    {
      id: 'usr-abc-fo3',
      organisationId: 'org-abc',
      name: 'Karthik Shetty',
      email: 'crew@abcinfra.in',
      role: 'maintenance_crew',
      status: 'active',
      lastActiveAt: '2026-12-05T16:20:00Z',
      avatarInitials: 'KS',
      isSample: true,
    },
    {
      id: 'usr-abc-fo4',
      organisationId: 'org-abc',
      name: 'Deepak Verma',
      email: 'deepak.v@abcinfra.in',
      role: 'maintenance_crew',
      status: 'active',
      lastActiveAt: '2026-12-04T14:10:00Z',
      avatarInitials: 'DV',
      isSample: true,
    },
    {
      id: 'usr-abc-fo5',
      organisationId: 'org-abc',
      name: 'Sana Patel',
      email: 'sana.p@abcinfra.in',
      role: 'field_inspector',
      status: 'invited',
      lastActiveAt: '2026-12-03T11:00:00Z',
      avatarInitials: 'SP',
      isSample: true,
    },
    // Organisation B users
    {
      id: 'usr-metro-adm1',
      organisationId: 'org-metro',
      name: 'Siddharth Joshi',
      email: 'owner@metrocivil.in',
      role: 'owner',
      status: 'active',
      lastActiveAt: '2026-12-06T09:00:00Z',
      avatarInitials: 'SJ',
      isSample: true,
    },
    {
      id: 'usr-metro-fo1',
      organisationId: 'org-metro',
      name: 'Priya Deshmukh',
      email: 'p.deshmukh@metrocivil.in',
      role: 'maintenance_crew',
      status: 'active',
      lastActiveAt: '2026-12-06T08:45:00Z',
      avatarInitials: 'PD',
      isSample: true,
    },
  ];

  const crews: Crew[] = [
    {
      id: 'crew-alpha',
      organisationId: 'org-abc',
      name: 'Crew Alpha — North Patch Unit',
      memberIds: ['usr-abc-fo3', 'usr-abc-fo4'],
      createdAt: '2025-11-10T09:00:00Z',
      isSample: true,
    },
    {
      id: 'crew-beta',
      organisationId: 'org-abc',
      name: 'Crew Beta — South Resurfacing',
      memberIds: ['usr-abc-fo4'],
      createdAt: '2025-11-12T09:00:00Z',
      isSample: true,
    },
    {
      id: 'crew-metro-1',
      organisationId: 'org-metro',
      name: 'Expressway Rapid Crew 1',
      memberIds: ['usr-metro-fo1'],
      createdAt: '2026-01-20T09:00:00Z',
      isSample: true,
    },
  ];

  const invitations: Invitation[] = [
    {
      id: 'inv-abc-1',
      organisationId: 'org-abc',
      email: 'sana.p@abcinfra.in',
      role: 'field_inspector',
      token: 'demo-inv-sana-2026',
      inviteUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/sign-in?invite=demo-inv-sana-2026`,
      createdBy: 'usr-abc-adm1',
      createdAt: '2026-12-03T11:00:00Z',
      isSample: true,
    },
  ];

  const roads: Road[] = [
    {
      id: 'road-01',
      organisationId: 'org-abc',
      code: 'SEG-04',
      name: 'Outer Ring Road (Eastbound)',
      geometryGeoJson: {
        type: 'LineString',
        coordinates: [
          [77.5946, 12.9716],
          [77.6042, 12.9742],
          [77.6148, 12.9768],
        ],
      },
      responsibilityType: 'contract',
      contractReference: 'CON-2025-ORR-04',
      coverageStart: '2025-04-01',
      coverageEnd: '2027-03-31',
      roadImportance: 'High',
      notes: 'Active arterial maintenance contract; high commuter and bus volume.',
      isSample: true,
    },
    {
      id: 'road-02',
      organisationId: 'org-abc',
      code: 'SEG-11',
      name: 'Whitefield Tech Park Access',
      geometryGeoJson: {
        type: 'LineString',
        coordinates: [
          [77.728, 12.9698],
          [77.736, 12.972],
        ],
      },
      responsibilityType: 'client_owned',
      roadImportance: 'High',
      notes: 'Private campus spine road operated directly by ABC Infrastructure.',
      isSample: true,
    },
    {
      id: 'road-03',
      organisationId: 'org-abc',
      code: 'SEG-19',
      name: 'Old Airport Service Lane',
      geometryGeoJson: {
        type: 'LineString',
        coordinates: [
          [77.651, 12.9592],
          [77.661, 12.961],
        ],
      },
      responsibilityType: 'contract',
      contractReference: 'CON-2024-OAP-02',
      coverageStart: '2024-01-01',
      coverageEnd: '2025-06-30', // expired coverage to demonstrate warning flow
      roadImportance: 'Medium',
      notes: 'Coverage dates expired; confirm renewal before assigning new work.',
      isSample: true,
    },
    {
      id: 'road-04',
      organisationId: 'org-abc',
      code: 'NH-44-EXT',
      name: 'National Highway 44 Mainline',
      geometryGeoJson: {
        type: 'LineString',
        coordinates: [
          [77.58, 12.995],
          [77.592, 13.005],
        ],
      },
      responsibilityType: 'external',
      roadImportance: 'High',
      notes: 'Outside ABC authority. Log observations for reference only.',
      isSample: true,
    },
    {
      id: 'road-05',
      organisationId: 'org-abc',
      code: 'SEG-27',
      name: 'Industrial Estate Feeder Rd',
      geometryGeoJson: {
        type: 'LineString',
        coordinates: [
          [77.542, 12.948],
          [77.55, 12.951],
        ],
      },
      responsibilityType: 'client_owned',
      roadImportance: 'Low',
      notes: 'Low-speed service corridor.',
      isSample: true,
    },
    // Org B roads
    {
      id: 'road-m1',
      organisationId: 'org-metro',
      code: 'EXP-01',
      name: 'Pune Expressway KM 14–18',
      geometryGeoJson: {
        type: 'LineString',
        coordinates: [
          [73.758, 18.628],
          [73.772, 18.636],
        ],
      },
      responsibilityType: 'contract',
      contractReference: 'MC-EXP-2026',
      coverageStart: '2026-01-01',
      coverageEnd: '2028-12-31',
      roadImportance: 'High',
      isSample: true,
    },
  ];

  const inspectionSpecs: Array<{
    id: string;
    orgId: string;
    code: string;
    roadId: string;
    chainage: string;
    lat: number;
    lng: number;
    status: InspectionStatus;
    severity: Severity | null;
    sensitive: Array<'school' | 'hospital' | 'other'>;
    submittedBy: string;
    submittedAt: string;
    imgIdx: number;
    notes: string;
    crewId?: string;
    dueDate?: string;
    unableFlag?: { reason: string; decidedBy: string; decidedAt: string };
  }> = [
    { id: 'ins-401', orgId: 'org-abc', code: 'INS-0401', roadId: 'road-01', chainage: 'CH 0+120', lat: 12.9718, lng: 77.5952, status: 'New', severity: 'High', sensitive: ['school'], submittedBy: 'usr-abc-fo1', submittedAt: '2026-12-05T08:30:00Z', imgIdx: 0, notes: 'Deep edge break near school bus bay.' },
    { id: 'ins-402', orgId: 'org-abc', code: 'INS-0402', roadId: 'road-02', chainage: 'CH 0+340', lat: 12.9704, lng: 77.7295, status: 'New', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo2', submittedAt: '2026-12-05T10:15:00Z', imgIdx: 1, notes: 'Wheel-track depression at main gate turn.' },
    { id: 'ins-403', orgId: 'org-abc', code: 'INS-0403', roadId: 'road-04', chainage: 'KM 12+400', lat: 12.9985, lng: 77.5842, status: 'Under Review', severity: 'High', sensitive: ['hospital'], submittedBy: 'usr-abc-fo1', submittedAt: '2026-12-03T09:00:00Z', imgIdx: 3, notes: 'Observed on NH-44 mainline; external authority road.' },
    { id: 'ins-404', orgId: 'org-abc', code: 'INS-0404', roadId: 'road-01', chainage: 'CH 0+240', lat: 12.9725, lng: 77.5978, status: 'Under Review', severity: 'High', sensitive: ['hospital'], submittedBy: 'usr-abc-fo1', submittedAt: '2026-12-01T11:20:00Z', imgIdx: 0, notes: 'Right lane pothole cluster adjacent to clinic entrance.' },
    { id: 'ins-405', orgId: 'org-abc', code: 'INS-0405', roadId: 'road-03', chainage: 'CH 1+050', lat: 12.9598, lng: 77.6542, status: 'Under Review', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo3', submittedAt: '2026-12-02T14:40:00Z', imgIdx: 2, notes: 'Alligator cracking and shallow pothole.' },
    { id: 'ins-406', orgId: 'org-abc', code: 'INS-0406', roadId: 'road-01', chainage: 'CH 0+510', lat: 12.9736, lng: 77.6012, status: 'Assigned', severity: 'High', sensitive: [], submittedBy: 'usr-abc-fo2', submittedAt: '2026-11-28T08:00:00Z', imgIdx: 4, notes: 'Assigned for hot-mix patch.', crewId: 'crew-alpha', dueDate: '2026-12-04' }, // Overdue
    { id: 'ins-407', orgId: 'org-abc', code: 'INS-0407', roadId: 'road-02', chainage: 'CH 0+610', lat: 12.9712, lng: 77.7325, status: 'Assigned', severity: 'Moderate', sensitive: ['school'], submittedBy: 'usr-abc-fo1', submittedAt: '2026-12-01T09:30:00Z', imgIdx: 1, notes: 'Pedestrian crossing approach.', crewId: 'crew-beta', dueDate: '2026-12-10' },
    { id: 'ins-408', orgId: 'org-abc', code: 'INS-0408', roadId: 'road-01', chainage: 'CH 0+820', lat: 12.9749, lng: 77.6061, status: 'Verified', severity: 'High', sensitive: [], submittedBy: 'usr-abc-fo1', submittedAt: '2026-11-10T07:45:00Z', imgIdx: 4, notes: 'Prior pothole repaired and verified in November.', crewId: 'crew-alpha', dueDate: '2026-11-18' },
    { id: 'ins-409', orgId: 'org-abc', code: 'INS-0409', roadId: 'road-05', chainage: 'CH 0+190', lat: 12.9489, lng: 77.5452, status: 'In Progress', severity: 'Low', sensitive: [], submittedBy: 'usr-abc-fo3', submittedAt: '2026-11-29T13:10:00Z', imgIdx: 2, notes: 'Crew on site milling loose aggregate.', crewId: 'crew-alpha', dueDate: '2026-12-05' }, // Overdue
    { id: 'ins-410', orgId: 'org-abc', code: 'INS-0410', roadId: 'road-02', chainage: 'CH 0+900', lat: 12.9718, lng: 77.7348, status: 'Verified', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo2', submittedAt: '2026-11-12T10:00:00Z', imgIdx: 4, notes: 'Resurfaced 4m2 patch.', crewId: 'crew-beta', dueDate: '2026-11-20' },
    { id: 'ins-411', orgId: 'org-abc', code: 'INS-0411', roadId: 'road-01', chainage: 'CH 1+120', lat: 12.9756, lng: 77.6092, status: 'In Progress', severity: 'High', sensitive: ['hospital'], submittedBy: 'usr-abc-fo1', submittedAt: '2026-11-30T15:00:00Z', imgIdx: 0, notes: 'Ambulance bay approach cut-and-patch.', crewId: 'crew-beta', dueDate: '2026-12-09' },
    { id: 'ins-412', orgId: 'org-abc', code: 'INS-0412', roadId: 'road-01', chainage: 'CH 1+340', lat: 12.9762, lng: 77.6114, status: 'Awaiting Verification', severity: 'High', sensitive: [], submittedBy: 'usr-abc-fo1', submittedAt: '2026-11-24T09:15:00Z', imgIdx: 4, notes: 'Compacted asphalt patch ready for verification.', crewId: 'crew-alpha', dueDate: '2026-12-03' },
    { id: 'ins-413', orgId: 'org-abc', code: 'INS-0413', roadId: 'road-02', chainage: 'CH 0+440', lat: 12.9708, lng: 77.731, status: 'Awaiting Verification', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo2', submittedAt: '2026-11-25T11:30:00Z', imgIdx: 4, notes: 'Night-shift photo had glare; flagged Unable to Confirm once.', crewId: 'crew-beta', dueDate: '2026-12-04', unableFlag: { reason: 'After-repair photo captured under low-light glare; daytime re-upload requested.', decidedBy: 'usr-abc-fo2', decidedAt: '2026-12-05T14:20:00Z' } },
    { id: 'ins-414', orgId: 'org-abc', code: 'INS-0414', roadId: 'road-05', chainage: 'CH 0+510', lat: 12.9501, lng: 77.5481, status: 'Needs Rework', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo3', submittedAt: '2026-11-20T08:45:00Z', imgIdx: 3, notes: 'Patch edge settled unevenly; rework requested.', crewId: 'crew-alpha', dueDate: '2026-12-02' }, // Overdue
    { id: 'ins-415', orgId: 'org-abc', code: 'INS-0415', roadId: 'road-01', chainage: 'CH 1+480', lat: 12.9766, lng: 77.6132, status: 'Verified', severity: 'High', sensitive: ['school'], submittedBy: 'usr-abc-fo1', submittedAt: '2026-11-18T08:00:00Z', imgIdx: 4, notes: 'Verified flush surface.', crewId: 'crew-alpha', dueDate: '2026-11-25' },
    { id: 'ins-416', orgId: 'org-abc', code: 'INS-0416', roadId: 'road-03', chainage: 'CH 0+300', lat: 12.9595, lng: 77.6528, status: 'Reopened', severity: 'High', sensitive: [], submittedBy: 'usr-abc-fo4', submittedAt: '2026-11-15T12:00:00Z', imgIdx: 0, notes: 'Reopened after early edge ravelling.', crewId: 'crew-beta', dueDate: '2026-11-24' },
    { id: 'ins-417', orgId: 'org-abc', code: 'INS-0417', roadId: 'road-05', chainage: 'CH 0+720', lat: 12.9507, lng: 77.5494, status: 'Under Review', severity: null, sensitive: [], submittedBy: 'usr-abc-fo4', submittedAt: '2026-12-01T16:15:00Z', imgIdx: 2, notes: 'Shadow artifact on dry asphalt; awaiting manual confirmation.' },
    { id: 'ins-418', orgId: 'org-abc', code: 'INS-0418', roadId: 'road-01', chainage: 'CH 0+950', lat: 12.9752, lng: 77.6075, status: 'Assigned', severity: 'Low', sensitive: [], submittedBy: 'usr-abc-fo2', submittedAt: '2026-12-02T09:10:00Z', imgIdx: 2, notes: 'Minor shoulder crack sealing.', crewId: 'crew-beta', dueDate: '2026-12-12' },
    { id: 'ins-419', orgId: 'org-abc', code: 'INS-0419', roadId: 'road-02', chainage: 'CH 0+150', lat: 12.9701, lng: 77.7286, status: 'Awaiting Verification', severity: 'Low', sensitive: [], submittedBy: 'usr-abc-fo3', submittedAt: '2026-11-26T10:20:00Z', imgIdx: 1, notes: 'Cold-mix patch completed.', crewId: 'crew-alpha', dueDate: '2026-12-08' },
    { id: 'ins-420', orgId: 'org-abc', code: 'INS-0420', roadId: 'road-01', chainage: 'CH 0+080', lat: 12.9717, lng: 77.5949, status: 'New', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo4', submittedAt: '2026-12-06T07:20:00Z', imgIdx: 0, notes: 'Fresh pothole near storm drain.' },
    // Recurrence candidates (close to INS-0408 and INS-0410)
    { id: 'ins-421', orgId: 'org-abc', code: 'INS-0421', roadId: 'road-01', chainage: 'CH 0+825', lat: 12.9750, lng: 77.6062, status: 'Under Review', severity: 'High', sensitive: [], submittedBy: 'usr-abc-fo1', submittedAt: '2026-12-05T15:30:00Z', imgIdx: 3, notes: 'New depression ~16m from November patch INS-0408.' },
    { id: 'ins-422', orgId: 'org-abc', code: 'INS-0422', roadId: 'road-02', chainage: 'CH 0+910', lat: 12.9719, lng: 77.7350, status: 'New', severity: 'Moderate', sensitive: ['other'], submittedBy: 'usr-abc-fo2', submittedAt: '2026-12-06T08:00:00Z', imgIdx: 0, notes: 'Repeat cracking ~24m from INS-0410.' },
    { id: 'ins-423', orgId: 'org-abc', code: 'INS-0423', roadId: 'road-04', chainage: 'KM 12+620', lat: 13.0005, lng: 77.5868, status: 'New', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo3', submittedAt: '2026-12-04T12:00:00Z', imgIdx: 1, notes: 'External highway ramp observation.' },
    { id: 'ins-424', orgId: 'org-abc', code: 'INS-0424', roadId: 'road-01', chainage: 'CH 0+620', lat: 12.9741, lng: 77.6031, status: 'Verified', severity: 'Moderate', sensitive: [], submittedBy: 'usr-abc-fo4', submittedAt: '2026-11-16T09:00:00Z', imgIdx: 4, notes: 'Verified flush surface.', crewId: 'crew-beta', dueDate: '2026-11-24' },
    // Org B inspections
    { id: 'ins-m1', orgId: 'org-metro', code: 'INS-M001', roadId: 'road-m1', chainage: 'KM 14+200', lat: 18.6292, lng: 73.7605, status: 'New', severity: 'High', sensitive: [], submittedBy: 'usr-metro-fo1', submittedAt: '2026-12-05T11:00:00Z', imgIdx: 0, notes: 'Expressway shoulder spalling.' },
    { id: 'ins-m2', orgId: 'org-metro', code: 'INS-M002', roadId: 'road-m1', chainage: 'KM 15+800', lat: 18.6318, lng: 73.7652, status: 'Assigned', severity: 'Moderate', sensitive: [], submittedBy: 'usr-metro-fo1', submittedAt: '2026-12-02T09:30:00Z', imgIdx: 4, notes: 'Scheduled slab joint patch.', crewId: 'crew-metro-1', dueDate: '2026-12-09' },
    { id: 'ins-m3', orgId: 'org-metro', code: 'INS-M003', roadId: 'road-m1', chainage: 'KM 16+400', lat: 18.6341, lng: 73.769, status: 'Awaiting Verification', severity: 'Low', sensitive: [], submittedBy: 'usr-metro-fo1', submittedAt: '2026-11-29T10:00:00Z', imgIdx: 4, notes: 'After-repair evidence uploaded.', crewId: 'crew-metro-1', dueDate: '2026-12-05' },
  ];

  const inspections: Inspection[] = [];
  const detectionRuns: DetectionRun[] = [];
  const detections: Detection[] = [];
  const prioritySnapshots: PrioritySnapshot[] = [];
  const repairTasks: RepairTask[] = [];
  const repairEvidences: RepairEvidence[] = [];
  const verificationDecisions: VerificationDecision[] = [];

  for (const spec of inspectionSpecs) {
    const road = roads.find((r) => r.id === spec.roadId)!;
    const imageUrl = ROAD_IMAGES[spec.imgIdx % ROAD_IMAGES.length];

    inspections.push({
      id: spec.id,
      organisationId: spec.orgId,
      code: spec.code,
      imageUrl,
      imageWidth: 1280,
      imageHeight: 720,
      latitude: spec.lat,
      longitude: spec.lng,
      locationSource: 'gps',
      roadId: spec.roadId,
      chainage: spec.chainage,
      inspectionDate: spec.submittedAt.slice(0, 10),
      notes: spec.notes,
      submittedBy: spec.submittedBy,
      submittedAt: spec.submittedAt,
      status: spec.status,
      severity: spec.severity,
      aiSuggestedSeverity: null,
      sensitivePlaces: spec.sensitive,
      unableToConfirmFlag: spec.unableFlag,
      isSample: true,
    });

    const runId = `run-${spec.id}`;
    const isEmptySpec = spec.id === 'ins-417';
    detectionRuns.push({
      id: runId,
      organisationId: spec.orgId,
      inspectionId: spec.id,
      provider: 'mock',
      modelName: 'Placeholder provider',
      modelVersion: '0.0-mock',
      status: isEmptySpec ? 'completed_empty' : 'completed',
      durationMs: 1120,
      createdAt: spec.submittedAt,
      isSample: true,
    });

    if (!isEmptySpec) {
      const reviewStatus =
        spec.status === 'New' ? 'pending' : 'confirmed';
      detections.push({
        id: `det-${spec.id}-1`,
        organisationId: spec.orgId,
        inspectionId: spec.id,
        runId,
        source: 'model',
        classLabel: 'pothole',
        confidence: 0.89,
        bbox: { x: 0.36, y: 0.48, w: 0.24, h: 0.19 },
        reviewStatus,
        reviewedBy: reviewStatus === 'confirmed' ? 'usr-abc-adm1' : undefined,
        reviewedAt: reviewStatus === 'confirmed' ? spec.submittedAt : undefined,
        isSample: true,
      });
    }

    const prio = computePriorityScore({
      severity: spec.severity,
      roadImportance: road.roadImportance,
      sensitivePlaces: spec.sensitive,
      hasConfirmedRecurrence: false,
      submittedAt: spec.submittedAt,
      now: new Date('2026-12-06T12:00:00Z'),
    });

    prioritySnapshots.push({
      id: `prio-${spec.id}`,
      organisationId: spec.orgId,
      inspectionId: spec.id,
      score: prio.score,
      band: prio.band,
      factors: prio.factors,
      computedAt: spec.submittedAt,
      isSample: true,
    });

    if (spec.crewId && spec.dueDate) {
      const taskId = `rep-${spec.id}`;
      repairTasks.push({
        id: taskId,
        organisationId: spec.orgId,
        inspectionId: spec.id,
        crewId: spec.crewId,
        assignedBy: spec.orgId === 'org-abc' ? 'usr-abc-adm1' : 'usr-metro-adm1',
        assignmentDate: spec.submittedAt,
        dueDate: spec.dueDate,
        status: spec.status,
        notes: spec.notes,
        isSample: true,
      });

      if (
        spec.status === 'Awaiting Verification' ||
        spec.status === 'Verified' ||
        spec.status === 'Needs Rework' ||
        spec.status === 'Reopened'
      ) {
        repairEvidences.push({
          id: `ev-${spec.id}`,
          organisationId: spec.orgId,
          repairTaskId: taskId,
          beforeImageUrl: imageUrl,
          afterImageUrls: [AFTER_IMAGE],
          notes: 'Hot-mix patch compacted and edge-sealed.',
          uploadedBy: spec.submittedBy,
          uploadedAt: spec.submittedAt,
          isSample: true,
        });
      }

      if (spec.status === 'Verified') {
        verificationDecisions.push({
          id: `ver-${spec.id}`,
          organisationId: spec.orgId,
          repairTaskId: taskId,
          inspectionId: spec.id,
          outcome: 'Verified',
          reason: 'Surface flush with surrounding carriageway; no standing water.',
          reviewerId: spec.orgId === 'org-abc' ? 'usr-abc-fo2' : 'usr-metro-fo1',
          reviewerName: spec.orgId === 'org-abc' ? 'Meera Nair' : 'Priya Deshmukh',
          decidedAt: spec.submittedAt,
          isSample: true,
        });
      } else if (spec.status === 'Needs Rework') {
        verificationDecisions.push({
          id: `ver-${spec.id}`,
          organisationId: spec.orgId,
          repairTaskId: taskId,
          inspectionId: spec.id,
          outcome: 'Needs Rework',
          reason: 'Edge settlement of ~18mm visible on right shoulder; re-compact required.',
          reviewerId: 'usr-abc-fo2',
          reviewerName: 'Meera Nair',
          decidedAt: spec.submittedAt,
          isSample: true,
        });
      } else if (spec.unableFlag) {
        verificationDecisions.push({
          id: `ver-${spec.id}`,
          organisationId: spec.orgId,
          repairTaskId: taskId,
          inspectionId: spec.id,
          outcome: 'Unable to Confirm',
          reason: spec.unableFlag.reason,
          reviewerId: spec.unableFlag.decidedBy,
          reviewerName: 'Meera Nair',
          decidedAt: spec.unableFlag.decidedAt,
          isSample: true,
        });
      }
    }
  }

  const recurrenceFlags: RecurrenceFlag[] = [
    {
      id: 'rec-01',
      organisationId: 'org-abc',
      newInspectionId: 'ins-421',
      priorInspectionId: 'ins-408',
      priorRepairTaskId: 'rep-ins-408',
      roadId: 'road-01',
      distanceMeters: 15.6,
      status: 'pending',
      createdAt: '2026-12-05T15:31:00Z',
      isSample: true,
    },
    {
      id: 'rec-02',
      organisationId: 'org-abc',
      newInspectionId: 'ins-422',
      priorInspectionId: 'ins-410',
      priorRepairTaskId: 'rep-ins-410',
      roadId: 'road-02',
      distanceMeters: 24.4,
      status: 'pending',
      createdAt: '2026-12-06T08:01:00Z',
      isSample: true,
    },
  ];

  const inspectionAssignments: InspectionAssignment[] = [
    {
      id: 'asg-01',
      organisationId: 'org-abc',
      roadId: 'road-01',
      assigneeId: 'usr-abc-fo1',
      assignedBy: 'usr-abc-adm1',
      dueDate: '2026-12-08',
      note: 'Check storm-drain inlets along CH 0+000 to CH 0+500 after rain.',
      status: 'pending',
      createdAt: '2026-12-05T09:00:00Z',
      isSample: true,
    },
    {
      id: 'asg-02',
      organisationId: 'org-abc',
      roadId: 'road-02',
      assigneeId: 'usr-abc-fo2',
      assignedBy: 'usr-abc-adm1',
      dueDate: '2026-12-09',
      note: 'Routine weekly surface check on Whitefield Tech Park spine.',
      status: 'pending',
      createdAt: '2026-12-05T09:30:00Z',
      isSample: true,
    },
  ];

  const activityEvents: ActivityEvent[] = [
    {
      id: 'act-1',
      organisationId: 'org-abc',
      entityType: 'inspection',
      entityId: 'ins-401',
      actorId: 'usr-abc-fo1',
      actorName: 'Rohan Kulkarni',
      actorRole: 'field_inspector',
      action: 'Created inspection',
      toStatus: 'New',
      summary: 'Submitted INS-0401 on SEG-04 (Outer Ring Road).',
      createdAt: '2026-12-05T08:30:00Z',
      isSample: true,
    },
    {
      id: 'act-2',
      organisationId: 'org-abc',
      entityType: 'verification',
      entityId: 'ins-413',
      actorId: 'usr-abc-fo2',
      actorName: 'Meera Nair',
      actorRole: 'verification_officer',
      action: 'Recorded Unable to Confirm',
      fromStatus: 'Awaiting Verification',
      toStatus: 'Awaiting Verification',
      reason: 'After-repair photo captured under low-light glare; daytime re-upload requested.',
      summary: 'Unable to Confirm on INS-0413 — remains in Awaiting Verification.',
      createdAt: '2026-12-05T14:20:00Z',
      isSample: true,
    },
    {
      id: 'act-3',
      organisationId: 'org-abc',
      entityType: 'recurrence',
      entityId: 'ins-421',
      actorId: 'usr-abc-fo1',
      actorName: 'Rohan Kulkarni',
      actorRole: 'field_inspector',
      action: 'Possible recurrence flagged',
      summary: 'INS-0421 matched within 15.6m of prior repair INS-0408 on SEG-04.',
      createdAt: '2026-12-05T15:31:00Z',
      isSample: true,
    },
  ];

  const notifications: Notification[] = [
    {
      id: 'notif-1',
      organisationId: 'org-abc',
      recipientRole: 'operations_manager',
      title: '2 possible recurrence flags pending review',
      body: 'INS-0421 (SEG-04) and INS-0422 (SEG-11) were flagged within 50m of prior repairs.',
      entityUrl: '/app/recurrence',
      read: false,
      createdAt: '2026-12-06T08:01:00Z',
      isSample: true,
    },
    {
      id: 'notif-2',
      organisationId: 'org-abc',
      recipientRole: 'owner',
      title: '3 overdue repair tasks',
      body: 'INS-0406, INS-0409, and INS-0414 have passed their scheduled due dates.',
      entityUrl: '/app/repairs',
      read: false,
      createdAt: '2026-12-06T07:00:00Z',
      isSample: true,
    },
    {
      id: 'notif-3',
      organisationId: 'org-abc',
      recipientRole: 'field_inspector',
      title: 'New inspection assignment on SEG-04',
      body: 'Check storm-drain inlets along CH 0+000 to CH 0+500 after rain.',
      entityUrl: '/app/inspections/new',
      read: false,
      createdAt: '2026-12-05T09:00:00Z',
      isSample: true,
    },
    {
      id: 'notif-4',
      organisationId: 'org-abc',
      recipientRole: 'verification_officer',
      title: '3 jobs awaiting verification',
      body: 'INS-0412, INS-0413, and INS-0419 are ready for before/after review.',
      entityUrl: '/app/verification',
      read: false,
      createdAt: '2026-12-05T16:00:00Z',
      isSample: true,
    },
  ];

  return {
    organisations,
    users,
    crews,
    invitations,
    roads,
    inspectionAssignments,
    inspections,
    detectionRuns,
    detections,
    prioritySnapshots,
    repairTasks,
    repairEvidences,
    verificationDecisions,
    recurrenceFlags,
    activityEvents,
    notifications,
  };
}
