/**
 * classStore.ts
 * Purpose: class codes and initials for the teacher skills-check station (no accounts).
 * Serves: F8. Playbook Prompt 7: "class code generator: 6 chars, no ambiguous letters".
 */

/**
 * Letters and digits that cannot be confused when read aloud or written on a board:
 * no 0/O, 1/I/L, 5/S, 2/Z, 8/B.
 */
export const CODE_ALPHABET = 'ACDEFGHJKMNPQRTUVWXY34679';
/** Length of a class code (shown as LW3-7Q style: 3 + dash + 3). */
export const CODE_LENGTH = 6;
const INITIALS_MAX = 3;

/**
 * Make a new class code like "K7M-4QX".
 * @param random  source of randomness in [0,1) (injectable for tests)
 */
export function generateClassCode(random: () => number = secureRandom): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)] ?? 'A';
  }
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

/** Is this a well-formed class code? Accepts lower case and a missing dash. */
export function normalizeClassCode(input: string): string | null {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== CODE_LENGTH) return null;
  if ([...clean].some((c) => !CODE_ALPHABET.includes(c))) return null;
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

/**
 * Clean student initials: letters only, upper case, at most 3. Names are never stored.
 * @returns the cleaned initials, or null if nothing usable was typed
 */
export function normalizeInitials(input: string): string | null {
  const letters = input
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, INITIALS_MAX);
  return letters.length >= 1 ? letters : null;
}

/** Crypto-quality random number in [0,1). */
function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 0) / 4294967296;
}
