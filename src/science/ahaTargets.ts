/**
 * ahaTargets.ts
 * Purpose: the single source of truth for every CPR guideline number ReStart uses.
 * Inputs/outputs: none; exports named constants only.
 * Serves: F1 (phone practice), F2 (report), F4 (form), F8 (teacher test), F13 (populations).
 *
 * Why one file: when a judge asks "where did 5-6 cm come from?", the answer is this file
 * and the citation above each constant. No other module may hard-code a guideline value.
 *
 * Primary source: American Heart Association. (2025). 2025 American Heart Association
 * Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care,
 * Part 7: Adult Basic Life Support; and the Pediatric Basic Life Support part.
 */

/** Which body the learner is practicing on. Adult is the default for teens and lay rescuers. */
export type Population = 'adult' | 'child' | 'infant';

// ---------------------------------------------------------------------------------------
// Compression rate
// ---------------------------------------------------------------------------------------

/** AHA 2025 Adult BLS: compress at a rate of 100 to 120 per minute. */
export const RATE_TARGET_MIN_CPM = 100;
/** AHA 2025 Adult BLS: upper bound of the recommended compression rate. */
export const RATE_TARGET_MAX_CPM = 120;
/**
 * Metronome tempo. 110 is the middle of the 100-120 band, so a learner who drifts a
 * little either way is still inside the target.
 */
export const METRONOME_BPM = 110;

// ---------------------------------------------------------------------------------------
// Compression depth (adult)
// ---------------------------------------------------------------------------------------

/** AHA 2025 Adult BLS: compress at least 5 cm (2 in). */
export const DEPTH_TARGET_MIN_CM = 5.0;
/** AHA 2025 Adult BLS: avoid compressing more than 6 cm (2.4 in). */
export const DEPTH_TARGET_MAX_CM = 6.0;
/**
 * Practice-mode tolerance band (playbook §13). Shown as "good enough" while practicing
 * only; the teacher skills-check always scores against the strict 5.0-6.0 band.
 */
export const DEPTH_PRACTICE_MIN_CM = 4.8;
/** Upper edge of the practice-mode tolerance band. */
export const DEPTH_PRACTICE_MAX_CM = 6.2;

// ---------------------------------------------------------------------------------------
// Recoil and interruptions
// ---------------------------------------------------------------------------------------

/**
 * AHA 2025: allow full chest recoil after each compression; do not lean on the chest.
 * Training materials teach roughly equal push and release time, so the ideal
 * "duty cycle" (time pushing ÷ whole cycle) is 0.5.
 */
export const IDEAL_DUTY_CYCLE = 0.5;
/** A duty cycle 0.25 away from ideal (0.25 or 0.75) scores zero release quality. */
export const DUTY_CYCLE_TOLERANCE = 0.25;

/**
 * AHA 2025: minimize interruptions; chest compression fraction as high as possible,
 * at least 60%. ReStart counts any gap longer than this as "hands-off" time.
 */
export const HANDS_OFF_GAP_MS = 2000;
/** AHA 2025: chest compression fraction of at least 60%. */
export const MIN_COMPRESSION_FRACTION = 0.6;

// ---------------------------------------------------------------------------------------
// Posture (camera)
// ---------------------------------------------------------------------------------------

/**
 * AHA 2025: arms straight, shoulders directly over the hands. ReStart treats an elbow
 * angle of 160° or more as "locked" (180° is perfectly straight).
 */
export const ELBOW_LOCKED_MIN_DEG = 160;
/**
 * Shoulders-over-hands: horizontal offset between shoulder midpoint and wrist midpoint,
 * as a fraction of torso length (shoulder-to-hip). 0.15 or less counts as aligned.
 */
export const SHOULDER_OFFSET_MAX_FRACTION = 0.15;

// ---------------------------------------------------------------------------------------
// Populations (F13, COULD tier). Values per AHA 2025 Pediatric BLS: child about 5 cm
// (about one third of chest depth), infant about 4 cm. The team must re-verify wording
// before release, because the 2025 pediatric update changed infant technique guidance.
// ---------------------------------------------------------------------------------------

/** Depth target band for each population, in centimetres. */
export const DEPTH_TARGETS_CM: Record<Population, { min: number; max: number }> = {
  adult: { min: DEPTH_TARGET_MIN_CM, max: DEPTH_TARGET_MAX_CM },
  child: { min: 4.5, max: 5.5 },
  infant: { min: 3.5, max: 4.5 },
};

/** Statement shown in the app wherever a score appears (playbook §13). */
export const PRACTICE_DISCLAIMER =
  'ReStart is a practice tool. It does not provide CPR certification. Follow your instructor and the AHA guidelines.';

/** Centimetres to inches, for the "5.3 cm (2.1 in)" report format (playbook §12). */
export const CM_PER_INCH = 2.54;
