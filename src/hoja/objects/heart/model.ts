// Wiggers cardiac cycle physiology, chamber pressures, valve kinematics,
// His–Purkinje electrical conduction wave, and closed-loop pulmonary/systemic
// spline geometry for the 100 × 120 mm true-size anatomical heart cutaway.

export type CardiacPhaseId = 'diastole' | 'atrial' | 'isovolumetric' | 'ejection';

export type CardiacSnapshot = {
  /** Cycle phase 0..1 */
  phase: number;
  phaseId: CardiacPhaseId;
  /** Atrial contraction 0..1 */
  atrialContract: number;
  /** Ventricular contraction 0..1 */
  ventricularContract: number;
  /** Valve opening 0..1 (AV = mitral & tricuspid; semilunar = aortic & pulmonary) */
  avValveOpen: number;
  semilunarValveOpen: number;
  /** Instantaneous left-ventricular and aortic pressures (mmHg) */
  lvPressureMmHg: number;
  aorticPressureMmHg: number;
  /** Synthetic Lead-II ECG voltage in normalized units (-0.35 .. +1.15) */
  ecg: number;
  /** Electrical conduction wave progress along SA→AV→His→Purkinje (0..1, <0 when quiet) */
  conductionProgress: number;
  /** Instantaneous flow speed multipliers for venous/atrial vs arterial ejection */
  avFlowSpeed: number;
  arterialFlowSpeed: number;
};

export const HEART_W = 100;
export const HEART_H = 120;
export const MIN_BPM = 45;
export const MAX_BPM = 175;
export const DEFAULT_BPM = 72;

function gaussian(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Lead-II ECG waveform (P wave, Q dip, R spike, S dip, T wave) as a function of cycle phase 0..1. */
export function ecgAtPhase(rawPhase: number): number {
  const p = ((rawPhase % 1) + 1) % 1;
  return (
    0.16 * gaussian(p, 0.11, 0.024) -
    0.11 * gaussian(p, 0.205, 0.008) +
    1.05 * gaussian(p, 0.228, 0.01) -
    0.22 * gaussian(p, 0.252, 0.009) +
    0.3 * gaussian(p, 0.455, 0.044)
  );
}

/** Stroke volume (mL) adjusts slightly with heart rate (Frank–Starling + sympathetic curve). */
export function strokeVolumeMl(bpm: number): number {
  const clamped = Math.max(MIN_BPM, Math.min(MAX_BPM, bpm));
  // Mild peak around 105 bpm (~76 mL), gently tapering at very high tachycardia due to shorter filling
  const norm = (clamped - 72) / 100;
  return Math.round(70 + 10 * Math.exp(-Math.pow((clamped - 105) / 55, 2)) - Math.max(0, norm - 0.35) * 14);
}

/** Cardiac output in litres per minute: CO = HR × SV / 1000. */
export function cardiacOutputLpm(bpm: number): number {
  const clamped = Math.max(MIN_BPM, Math.min(MAX_BPM, bpm));
  return (clamped * strokeVolumeMl(clamped)) / 1000;
}

/** Evaluate full Wiggers mechanical + electrical cardiac state at normalized phase φ ∈ [0, 1). */
export function evaluateCardiacCycle(rawPhase: number): CardiacSnapshot {
  const p = ((rawPhase % 1) + 1) % 1;

  // Atrial systole follows the P wave (0.11..0.23)
  const atrialContract =
    p < 0.09 || p > 0.28
      ? 0
      : p < 0.175
        ? smoothstep(0.09, 0.175, p)
        : 1 - smoothstep(0.175, 0.28, p);

  // Ventricular systole follows QRS (0.22..0.53)
  const ventricularContract =
    p < 0.215 || p > 0.57
      ? 0
      : p < 0.37
        ? smoothstep(0.215, 0.37, p)
        : 1 - smoothstep(0.37, 0.57, p);

  // Chamber pressures (mmHg) inspired by the Wiggers diagram
  const lvSystolic = 114 * Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, (p - 0.215) / 0.315))), 1.35);
  const lvDiastolic = 6 + 6 * atrialContract + 4 * smoothstep(0.57, 0.98, p);
  const lvPressureMmHg = p >= 0.215 && p <= 0.53 ? Math.max(lvDiastolic, lvSystolic + 6) : lvDiastolic;

  // Aortic pressure stays high (80–120 mmHg) with Windkessel diastolic decay + dicrotic notch
  let aorticPressureMmHg: number;
  if (p >= 0.26 && p <= 0.49) {
    aorticPressureMmHg = Math.max(82, lvPressureMmHg - 2.5);
  } else {
    const sinceClose = p > 0.49 ? p - 0.49 : p + 0.51;
    const decay = Math.exp(-sinceClose * 0.42);
    const dicrotic = 4.2 * gaussian(p, 0.515, 0.016);
    aorticPressureMmHg = 78 + 26 * decay + dicrotic;
  }

  // Valve kinematics driven by pressure crossings
  const avValveOpen =
    p >= 0.225 && p <= 0.555
      ? 0
      : p > 0.555
        ? smoothstep(0.555, 0.6, p)
        : 1 - smoothstep(0.205, 0.225, p);

  const semilunarValveOpen =
    p >= 0.255 && p <= 0.495
      ? Math.min(smoothstep(0.255, 0.285, p), 1 - smoothstep(0.465, 0.495, p))
      : 0;

  let phaseId: CardiacPhaseId;
  if (p >= 0.09 && p < 0.215) phaseId = 'atrial';
  else if (p >= 0.215 && p < 0.26) phaseId = 'isovolumetric';
  else if (p >= 0.26 && p < 0.50) phaseId = 'ejection';
  else phaseId = 'diastole';

  // Conduction wave progresses from SA node (0.06) through AV delay (0.16..0.20) down Purkinje (0.20..0.33)
  let conductionProgress = -1;
  if (p >= 0.06 && p <= 0.36) {
    conductionProgress = (p - 0.06) / 0.3;
  }

  const avFlowSpeed = 0.25 + avValveOpen * (0.65 + 1.35 * atrialContract);
  const arterialFlowSpeed = 0.28 + semilunarValveOpen * 2.25;

  return {
    phase: p,
    phaseId,
    atrialContract,
    ventricularContract,
    avValveOpen,
    semilunarValveOpen,
    lvPressureMmHg,
    aorticPressureMmHg,
    ecg: ecgAtPhase(p),
    conductionProgress,
    avFlowSpeed,
    arterialFlowSpeed,
  };
}

export type Pt = readonly [number, number];

/** Evaluate piecewise polyline at normalized parameter u ∈ [0, 1]. */
export function samplePolyline(points: readonly Pt[], rawU: number): { x: number; y: number; dx: number; dy: number } {
  const u = Math.max(0, Math.min(1, rawU));
  const segCount = points.length - 1;
  if (segCount <= 0) return { x: points[0]?.[0] ?? 0, y: points[0]?.[1] ?? 0, dx: 1, dy: 0 };

  let totalLen = 0;
  const lens: number[] = [];
  for (let i = 0; i < segCount; i += 1) {
    const l = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    lens.push(l);
    totalLen += l;
  }
  const target = u * totalLen;
  let acc = 0;
  for (let i = 0; i < segCount; i += 1) {
    const l = lens[i];
    if (acc + l >= target || i === segCount - 1) {
      const local = l > 1e-6 ? (target - acc) / l : 0;
      const x = points[i][0] + (points[i + 1][0] - points[i][0]) * local;
      const y = points[i][1] + (points[i + 1][1] - points[i][1]) * local;
      const inv = l > 1e-6 ? 1 / l : 1;
      return { x, y, dx: (points[i + 1][0] - points[i][0]) * inv, dy: (points[i + 1][1] - points[i][1]) * inv };
    }
    acc += l;
  }
  const last = points[points.length - 1];
  return { x: last[0], y: last[1], dx: 1, dy: 0 };
}

/** Deoxygenated venous → right atrium → right ventricle → pulmonary artery stream (mm). */
export const RIGHT_CIRCUIT: readonly Pt[] = [
  [23, 7],
  [23.5, 19],
  [24, 31],
  [25.5, 42],
  [29, 51], // tricuspid valve
  [34, 62],
  [41, 71],
  [45.5, 65],
  [46.5, 53], // pulmonary valve
  [49, 41],
  [57, 32],
  [73, 28], // left pulmonary artery exit
];

/** Inferior vena cava tributary entering right atrium (mm). */
export const IVC_BRANCH: readonly Pt[] = [
  [22, 86],
  [23, 70],
  [24, 56],
  [26, 47],
];

/** Oxygenated pulmonary veins → left atrium → left ventricle → aortic arch stream (mm). */
export const LEFT_CIRCUIT: readonly Pt[] = [
  [85, 39],
  [75, 42],
  [68, 45], // left atrium
  [65, 53], // mitral valve
  [64, 66],
  [59, 79], // apex turn
  [55, 69],
  [54, 55], // aortic valve
  [51, 41],
  [45, 25],
  [47, 15], // aortic arch peak
  [56, 13],
  [63, 21],
  [64, 30], // descending aorta behind pulmonary trunk
];

/** Electrical conduction tracts: SA → AV → Bundle of His → Left & Right Purkinje branches. */
export const CONDUCTION_PATHS = {
  saNode: [21.5, 36.5] as Pt,
  avNode: [42.5, 50.5] as Pt,
  internodal: [
    [21.5, 36.5],
    [29, 38],
    [37, 43],
    [42.5, 50.5],
  ] as readonly Pt[],
  leftPurkinje: [
    [42.5, 50.5],
    [47.5, 57],
    [51.5, 67],
    [56, 80],
    [66, 81],
    [74, 71],
    [76, 58],
  ] as readonly Pt[],
  rightPurkinje: [
    [42.5, 50.5],
    [46.5, 57],
    [47.5, 68],
    [42, 77],
    [31, 74],
    [25, 64],
  ] as readonly Pt[],
};
