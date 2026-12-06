export interface NavItem {
  num: string;
  label: string;
  href: string;
  sectionId: string;
}

export const NAV_ITEMS: NavItem[] = [
  { num: '01', label: 'The Problem', href: '#problem', sectionId: 'problem' },
  { num: '02', label: 'How It Works', href: '#how-it-works', sectionId: 'how-it-works' },
  { num: '03', label: 'Recurrence', href: '#recurrence', sectionId: 'recurrence' },
  { num: '04', label: 'About', href: '#about', sectionId: 'about' },
];

export interface HeroStep {
  step: 1 | 2 | 3 | 4;
  num: string;
  label: string;
  readout: string;
  mobileReadout: string;
  tagTitle: string;
}

export const HERO_STEPS: HeroStep[] = [
  {
    step: 1,
    num: '01',
    label: 'Detect',
    readout: 'Potential pothole · 94% confidence',
    mobileReadout: 'Potential pothole · 94%',
    tagTitle: 'POTENTIAL POTHOLE DETECTED',
  },
  {
    step: 2,
    num: '02',
    label: 'Understand',
    readout: 'Estimated severity · Moderate',
    mobileReadout: 'Severity · Moderate',
    tagTitle: 'ESTIMATED SEVERITY · MODERATE',
  },
  {
    step: 3,
    num: '03',
    label: 'Prioritise',
    readout: 'Priority score 68 · High',
    mobileReadout: 'Priority score 68 · High',
    tagTitle: 'PRIORITY SCORE 68 · HIGH',
  },
  {
    step: 4,
    num: '04',
    label: 'Verify',
    readout: 'Awaiting verification · Human review',
    mobileReadout: 'Human review required',
    tagTitle: 'AWAITING VERIFICATION · HUMAN REVIEW REQUIRED',
  },
];

export const PROBLEM_CONTENT = {
  eyebrow: 'THE PROBLEM',
  headlineLines: ['Road damage is recorded', 'in too many places.'],
  body: 'Road maintenance teams often collect inspection photos, location notes and repair updates across separate tools, messages and spreadsheets. Without one shared record, critical work is harder to coordinate.',
  challenges: [
    {
      num: '01',
      title: 'Fragmented Reporting',
      description:
        'Road damage information is scattered across field inspections, photographs and records.',
      artifactLabel: 'Camera roll · Message thread · Paper note',
      artifactDetail: 'IMG_4819.JPG · "Near km 14 culvert" · unlinked',
    },
    {
      num: '02',
      title: 'Inconsistent Prioritisation',
      description:
        'Teams need a more organised way to assess damage and determine which eligible repairs require attention first.',
      artifactLabel: 'Spreadsheet · Ad-hoc review',
      artifactDetail: 'Row 84 | SEG-04 | Urgency unclear',
    },
    {
      num: '03',
      title: 'Limited Repair Visibility',
      description:
        'Tracking maintenance progress and reviewing completed work can be difficult across different teams.',
      artifactLabel: 'Status update · Missing evidence',
      artifactDetail: 'Patching scheduled · follow-up photo not attached',
    },
  ],
};

export const HOW_IT_WORKS_CONTENT = {
  eyebrow: 'HOW ROADWISE AI WORKS',
  headlineLines: ['One connected journey,', 'from inspection to verification.'],
  intro:
    'ROADWISE AI connects field inspections, AI-assisted review, priority assessment, authorised repair tracking and human verification in one private workspace per organisation. The Organisation Admin manages team access and road records, without automatically authorising road repairs.',
  stages: {
    detect: {
      num: '01',
      chainage: 'CH 0+000',
      label: 'Detect',
      role: 'Field Inspector',
      roleNote: 'Captures road images and submits them with location and inspection details.',
      description:
        'ROADWISE AI uses AI-assisted image detection to identify potential road damage for staff to review.',
      capabilities: [
        'Inspection and reporting',
        'Image upload',
        'Location information',
        'AI-assisted pothole detection',
      ],
      footnote: 'AI results are suggestions for staff to review.',
    },
    understand: {
      num: '02',
      chainage: 'CH 0+240',
      label: 'Understand',
      role: 'Staff & Operations Review',
      roleNote: 'Reviews the suggested detection, confirms or corrects it, and classifies severity.',
      description:
        'Staff review the detected damage alongside the annotated road image and assess its condition and severity.',
      capabilities: ['Detection review', 'Damage assessment', 'Severity classification'],
    },
    prioritise: {
      num: '03',
      chainage: 'CH 0+480',
      label: 'Prioritise',
      role: 'Operations Manager',
      roleNote:
        'Reviews the report, checks road responsibility and assigns eligible repair work.',
      description:
        'An explainable prototype priority score and road-responsibility check help managers sort eligible repairs and track progress.',
      capabilities: [
        'Priority assessment',
        'Road map and report list',
        'Road responsibility checks',
        'Repair assignment and status tracking',
      ],
      authorityNote:
        'ROADWISE AI is a management tool, not a permit system. Only client-owned or contract-authorised roads enter repair assignment; others are marked External authority / action required.',
      priorityFactors: [
        { factor: 'Damage severity', maxPoints: 35, samplePoints: 24 },
        { factor: 'Road importance / traffic', maxPoints: 25, samplePoints: 18 },
        { factor: 'Nearby sensitive places', maxPoints: 15, samplePoints: 10 },
        { factor: 'Repeat reports / recurrence', maxPoints: 15, samplePoints: 10 },
        { factor: 'Waiting time', maxPoints: 10, samplePoints: 6 },
      ],
      priorityBands: [
        { band: 'Low', range: '0–34' },
        { band: 'Medium', range: '35–59' },
        { band: 'High', range: '60–79' },
        { band: 'Critical', range: '80–100' },
      ],
      responsibilityRows: [
        { type: 'Client-owned / private', eligibility: 'Eligible for repair assignment', eligible: true },
        { type: 'Covered by authorised contract', eligibility: 'Eligible for repair assignment', eligible: true },
        { type: 'Outside organisation authority', eligibility: 'External authority / action required', eligible: false },
      ],
      repairStatuses: [
        'New',
        'Under Review',
        'Assigned',
        'In Progress',
        'Awaiting Verification',
        'Verified',
        'Needs Rework',
        'Reopened',
      ],
    },
    verify: {
      num: '04',
      chainage: 'CH 0+720',
      label: 'Verify',
      role: 'Maintenance Team & Verification Officer',
      roleNote:
        'The Maintenance Team performs authorised repair work and uploads after-repair evidence. A Verification Officer reviews the before-and-after evidence and records the outcome.',
      description:
        'Before-and-after photographs sit beside crew work notes. If the evidence is unclear, the job is not marked verified.',
      caption: 'Image comparison does not prove a repair on its own.',
      capabilities: ['Repair evidence', 'Before-and-after comparison', 'Human verification'],
      outcomes: [
        {
          label: 'Verified',
          note: 'After-repair evidence and crew notes meet review criteria.',
        },
        {
          label: 'Needs Rework',
          note: 'Repair is incomplete or surface condition requires further crew action.',
        },
        {
          label: 'Unable to Confirm',
          note: 'Submitted photo or context is unclear; job is not marked verified.',
        },
      ],
    },
  },
};

export interface RecurrenceEvent {
  id: string;
  inspection: string;
  chainage: string;
  date: string;
  status: string;
  note: string;
  flagged?: boolean;
}

export const RECURRENCE_CONTENT = {
  eyebrow: 'RECURRENCE INTELLIGENCE',
  headlineLines: ['Some damage comes back.', 'ROADWISE AI flags where.'],
  body: 'When a later inspection records similar damage near a previously repaired road segment, ROADWISE AI flags a possible recurrence and surfaces the prior history. Matching is a flag for human review, not proof that the same damage has returned.',
  flagLabel: 'POSSIBLE RECURRENCE · NEEDS HUMAN CONFIRMATION',
  sampleNote: 'Sample data · Segment 04 · Chainage CH 0+240',
  events: [
    {
      id: 'insp-1',
      inspection: 'Inspection 01',
      chainage: 'CH 0+240',
      date: '14 Jan',
      status: 'Damage recorded',
      note: 'Initial pothole logged by Field Inspector on Segment 04.',
    },
    {
      id: 'insp-2',
      inspection: 'Inspection 02',
      chainage: 'CH 0+240',
      date: '19 Jan',
      status: 'Repair recorded',
      note: 'Authorised Maintenance Team completed patch and uploaded evidence.',
    },
    {
      id: 'insp-3',
      inspection: 'Inspection 03',
      chainage: 'CH 0+244',
      date: '09 Mar',
      status: 'Similar damage observed',
      note: 'Observed at a potentially matching location (4 m from prior patch) · Flagged for human review.',
      flagged: true,
    },
  ] as RecurrenceEvent[],
};

export const CTA_CONTENT = {
  headlineLines: ['See the whole road-maintenance', 'lifecycle in one place.'],
  body: 'Built for road maintenance contractors and infrastructure maintenance companies.',
  tagline: 'DETECT. UNDERSTAND. PRIORITISE. VERIFY.',
};

export const FOOTER_CONTENT = {
  description:
    'A web-based platform for road maintenance contractors and infrastructure maintenance companies.',
  tagline: 'Detect. Understand. Prioritise. Verify.',
  disclaimer: 'Sample data and illustrations on this page are for demonstration.',
  links: [
    { label: 'The Problem', href: '#problem' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Recurrence', href: '#recurrence' },
    { label: 'About', href: '#about' },
  ],
};
