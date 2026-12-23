/**
 * checklist.ts
 * Purpose: the AHA-style skills-check checklist. The teacher ticks the spoken steps;
 * compressions are scored automatically from the 2-minute test.
 * Serves: F8. Playbook §9 F8 and §12 S7.
 */

/** One checklist step. */
export interface ChecklistItem {
  id: 'sceneSafe' | 'checkResponse' | 'call911Aed' | 'compressions';
  /** true = scored by the app, not ticked by the teacher. */
  auto: boolean;
}

/** The standard steps, in the order a rescuer does them. */
export const CHECKLIST: readonly ChecklistItem[] = [
  { id: 'sceneSafe', auto: false },
  { id: 'checkResponse', auto: false },
  { id: 'call911Aed', auto: false },
  { id: 'compressions', auto: true },
];

/** The 2-minute standardized test length. */
export const TEST_DURATION_S = 120;

/**
 * A student passes only if every teacher-ticked step was done AND compressions passed.
 * @param ticks            which manual steps the teacher ticked
 * @param compressionsPass result of isPass() on the 2-minute test
 */
export function checklistPass(
  ticks: Partial<Record<ChecklistItem['id'], boolean>>,
  compressionsPass: boolean,
): boolean {
  const manualDone = CHECKLIST.filter((i) => !i.auto).every((i) => ticks[i.id] === true);
  return manualDone && compressionsPass;
}
