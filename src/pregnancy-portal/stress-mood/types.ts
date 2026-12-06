export * from '@/shared/types/unified';

export type AppTab = 'pose-coach' | 'pelvic-breathwork';

export interface TrackedAngles {
  shoulderAngle: number | null;
  elbowAngle: number | null;
  hipAngle: number | null;
  kneeAngle: number | null;
  spineInclination: number | null;
  shoulderSymmetry: number | null;
  neckInclination: number | null;
}
