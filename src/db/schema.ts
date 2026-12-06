export interface DbStoredMeasurements {
  scanDate: string | null;
  gestationalAgeWeeks: number | null;
  gestationalAgeDays: number | null;
  bpdMm: number | null;
  hcMm: number | null;
  acMm: number | null;
  flMm: number | null;
  crlMm: number | null;
  efwGrams: number | null;
  efwSource: 'extracted' | 'calculated_hadlock' | null;
  fhrBpm: number | null;
  placentalPosition: string | null;
  amnioticFluid: string | null;
  rawNotes: string | null;
}

export interface DbStoredExplanation {
  summary: string;
  gestationalAgeContext: string;
  weightContext: string;
  growthInformation: string;
  measurementsExplained: Array<{ term: string; valueDisplay: string; meaning: string }>;
  terminology: Array<{ term: string; explanation: string }>;
  doctorDiscussionNote: string;
  generatedAt: string;
}
