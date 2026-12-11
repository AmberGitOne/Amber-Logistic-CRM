import crypto from "node:crypto";

const LOWER = "abcdefghjkmnpqrstuvwxyz"; // no i, l, o to avoid confusion
const UPPER = "ABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789"; // no 0, 1
const SYMBOLS = "!@#$%*?";
const ALL = LOWER + UPPER + DIGITS + SYMBOLS;

function pick(charset: string): string {
  const idx = crypto.randomInt(0, charset.length);
  return charset[idx];
}

/**
 * Generates a random, readable password that's guaranteed to contain at
 * least one lowercase, uppercase, digit and symbol character — suitable
 * for handing to a client as their initial CRM login password.
 */
export function generateSecurePassword(length = 14): string {
  const required = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)];
  const rest = Array.from({ length: length - required.length }, () => pick(ALL));
  const chars = [...required, ...rest];

  // Fisher-Yates shuffle so the required chars aren't always at the front.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}
