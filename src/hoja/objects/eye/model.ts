// Paraxial optical refraction model & Mariotte blind-spot geometry for the
// ISO A6 landscape (148 × 105 mm) human eye plate.
//
// Models real human reduced-eye dioptrics:
//   - Cornea fixed refractive power: +43.0 D
//   - Elastic crystalline lens accommodation: +17.0 D (far) up to +29.0 D (near)
//   - Axial eye length: 22.6 mm emmetropic (normal), 23.8 mm myopic (-3.0 D),
//     21.6 mm hyperopic (+2.5 D)
//   - Optic disc (blind spot): 15° nasal on retina (15° temporal in visual field)

export type EyeCondition = 'normal' | 'myopia' | 'hyperopia';
export type SpectacleLens = 0 | -3 | 2.5;
export type EyeMode = 'optics' | 'blindspot';

export const CORNEA_D = 43.0;
export const BASE_LENS_D = 17.0;
export const MAX_ACCOMMODATION_D = 11.0;

/** Refractive error (dioptres) relative to emmetropic axial length. */
export const CONDITION_ERROR_D: Record<EyeCondition, number> = {
  normal: 0,
  myopia: -3.0, // eye too long / too strong → focuses in front of retina
  hyperopia: 2.5, // eye too short / too weak → focuses behind retina
};

export type OpticalSolution = {
  /** Object distance in metres (0.18 .. 4.0) */
  objectDistM: number;
  /** Crystalline lens extra accommodation power (dioptres) */
  accommodationD: number;
  /** Total optical power (cornea + lens + spectacles) in dioptres */
  totalPowerD: number;
  /** Required power to focus cleanly on this eye's retina (dioptres) */
  targetPowerD: number;
  /** Signed defocus error in dioptres (>0 focuses in front of retina; <0 behind) */
  defocusD: number;
  /** Normalized focal plane x-position relative to retina (1.0 = exact fovea, <1 = in front, >1 = behind) */
  focalRatio: number;
  /** Retinal blur circle radius (0 = razor sharp, 1 = heavily blurred) */
  blurAmount: number;
  /** Crystalline lens bulge factor (0 = flat far focus, 1 = plump near focus) */
  lensBulge: number;
  inFocus: boolean;
};

/** Solve thin-lens paraxial eye refraction for object distance, eye condition, and glasses. */
export function solveEyeOptics(
  rawDistM: number,
  condition: EyeCondition,
  glassesD: SpectacleLens,
  autoAccommodate = true,
): OpticalSolution {
  const objectDistM = Math.max(0.18, Math.min(4.0, rawDistM));
  const vergenceDemandD = 1 / objectDistM; // dioptres needed beyond infinity

  // Target total power needed to focus cleanly on the retina:
  // Myopic eye has longer axial length (needs less power: 60 - 3 = 57 D at infinity).
  // Hyperopic eye is shorter (needs more power: 60 + 2.5 = 62.5 D at infinity).
  const baseRetinaD = CORNEA_D + BASE_LENS_D + CONDITION_ERROR_D[condition];
  const targetPowerD = baseRetinaD + vergenceDemandD;

  // Natural ciliary muscle can only ADD positive power (0..MAX_ACCOMMODATION_D), never subtract.
  const accommodationD = autoAccommodate
    ? Math.max(0, Math.min(MAX_ACCOMMODATION_D, targetPowerD - (CORNEA_D + BASE_LENS_D + glassesD)))
    : Math.min(MAX_ACCOMMODATION_D, vergenceDemandD);

  const totalPowerD = CORNEA_D + BASE_LENS_D + accommodationD + glassesD;
  // Positive defocusD means too much power → rays cross BEFORE reaching the retina
  const defocusD = totalPowerD - targetPowerD;

  // Map defocus into focal plane ratio along vitreous depth (1.0 = exact retina)
  const focalRatio = Math.max(0.62, Math.min(1.36, 1 - defocusD * 0.068));
  const blurAmount = Math.min(1, Math.abs(defocusD) / 3.4);
  const lensBulge = accommodationD / MAX_ACCOMMODATION_D;

  return {
    objectDistM,
    accommodationD,
    totalPowerD,
    targetPowerD,
    defocusD,
    focalRatio,
    blurAmount,
    lensBulge,
    inFocus: Math.abs(defocusD) < 0.28,
  };
}

/**
 * Compute visual-field angle (degrees) between fixation cross and sliding target dot
 * at a nominal viewing distance of ~350 mm on screen (scaled to plate mm).
 * Real human optic disc sits ~15° nasal on retina (12.5°–17.5° blind zone).
 */
export function blindSpotAngleDeg(separationMm: number, viewingMm = 340): number {
  return (Math.atan(Math.max(0, separationMm) / Math.max(80, viewingMm)) * 180) / Math.PI;
}

export function isInBlindSpot(angleDeg: number): boolean {
  return angleDeg >= 12.5 && angleDeg <= 17.5;
}
