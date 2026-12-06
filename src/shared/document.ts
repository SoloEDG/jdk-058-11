import type { Point } from './geometry';

export type Vehicle = {
  position: Point; charge: number; hull: number; heading: number; speed: number;
};
export type Water = { temperature: number; chemical: number; turbidity: number; wear: number; flow: Point };

/** 探头内腔：上一次吸入的水会按保留比例留在腔内。 */
export type Chamber = { temperature: number; chemical: number; sampled: Point };

export type Channel = 'thermal' | 'chemical';

/** 一次扫描（或反冲回流）读数；carry 为腔内旧水对读数的估计贡献。 */
export type Reading = {
  position: Point; time: number; channel: Channel; range: number;
  source: 'scan' | 'backwash';
  observed: { temperature: number; chemical: number };
  carry: { temperature: number; chemical: number };
  retention: number;
};

export type BackwashStep = { label: string; temperature: number; chemical: number; carry: number; note: string };
export type Backwash = {
  id: number; position: Point; time: number;
  steps: BackwashStep[];
  purge: number; refill: number; ratio: number; power: number;
  verdict: 'real' | 'residual' | 'inconclusive';
  detail: string;
};

export type SampleStatus = 'confirmed' | 'pending';
export type Sample = {
  position: Point; time: number; id: number;
  observed: { temperature: number; chemical: number };
  carryShare: number;
  verdict: string; status: SampleStatus; reason: string;
};

export type PeakStatus = 'real' | 'residual' | 'unresolved';
export type PeakCandidate = {
  id: 'residue' | 'near'; label: string; position: Point; time: number; peak: number;
  status: PeakStatus;
};
export type PeakPair = {
  residue: PeakCandidate; near: PeakCandidate | null;
  equal: boolean; separated: boolean; power: number; margin: number; note: string;
};

export type SegmentKind = 'residue' | 'near' | 'background';
export type Segment = {
  id: string; label: string; detail: string; kind: SegmentKind;
  points: Point[]; position: Point; peak: number;
  support: number; unresolved: boolean; reason: string;
};

export type EvidenceEntry = { time: number; confidence: number; margin: number; note: string };
export type RouteEvidence = {
  scans: number; segments: number; supported: number; unresolved: number;
  confirmed: number; pending: number;
  confidence: number; margin: number; note: string;
};
export type Plan = {
  points: Point[]; estimate: number; hasEvidence: boolean;
  evidence: RouteEvidence; pair: PeakPair | null;
};
/** 兼容旧字段名 */
export type Route = Plan;

export type EventType = 'dive' | 'scan' | 'backwash' | 'sample' | 'route' | 'dock' | 'lost' | 'check';
export type Event = { time: number; type: EventType; text: string; position: Point };

export type Dive = {
  vehicle: Vehicle; time: number; chamber: Chamber;
  readings: Reading[]; samples: Sample[]; backwashes: Backwash[];
  events: Event[]; trail: Point[]; route: Plan | null;
  evidenceLog: EvidenceEntry[];
  outcome: 'active' | 'returned' | 'lost';
};
