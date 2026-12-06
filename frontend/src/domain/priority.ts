import { appConfig } from '../config/appConfig';
import type {
  PriorityBand,
  PriorityFactors,
  RoadImportance,
  SensitivePlaceType,
  Severity,
} from '../types/domain';

export interface PriorityInput {
  severity: Severity | null;
  roadImportance: RoadImportance;
  sensitivePlaces: SensitivePlaceType[];
  hasConfirmedRecurrence: boolean;
  submittedAt: string;
  now?: Date;
}

export interface PriorityComputationResult {
  score: number;
  band: PriorityBand;
  factors: PriorityFactors;
}

export function getPriorityBand(score: number): PriorityBand {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
}

/**
 * Pure prototype priority score calculation (0..100).
 * Always accompanied in UI by "Prototype decision-support score".
 */
export function computePriorityScore(input: PriorityInput): PriorityComputationResult {
  const cfg = appConfig.priority;

  const severity = input.severity ? cfg.severityPoints[input.severity] : 0;
  const roadImportance = cfg.roadImportancePoints[input.roadImportance];
  const sensitivePlaces = input.sensitivePlaces.length > 0 ? cfg.sensitivePlacePoints : 0;
  const recurrence = input.hasConfirmedRecurrence ? cfg.recurrencePoints : 0;

  const nowMs = (input.now ?? new Date()).getTime();
  const submittedMs = new Date(input.submittedAt).getTime();
  const daysWaiting = Math.max(0, (nowMs - submittedMs) / (1000 * 60 * 60 * 24));
  const waitingTime = Math.min(
    cfg.weights.waitingTime,
    Math.round((daysWaiting / cfg.waitingTimeMaxDays) * cfg.weights.waitingTime)
  );

  const score = Math.min(
    100,
    Math.max(0, severity + roadImportance + sensitivePlaces + recurrence + waitingTime)
  );

  return {
    score,
    band: getPriorityBand(score),
    factors: {
      severity,
      roadImportance,
      sensitivePlaces,
      recurrence,
      waitingTime,
    },
  };
}
