import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

const rl = readline.createInterface({ input: stdin, output: stdout });

/** Prompts for a line of input. Returns `fallback` (if given) when the user presses Enter with no input. */
export async function ask(question: string, fallback?: string): Promise<string> {
  const suffix = fallback ? ` (${fallback})` : "";
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  return answer || fallback || "";
}

/** Prompts until a non-empty value is provided. */
export async function askRequired(question: string): Promise<string> {
  let value = "";
  while (!value) {
    value = (await rl.question(`${question}: `)).trim();
    if (!value) console.log("  ⚠ This field is required.");
  }
  return value;
}

/** Yes/no prompt, defaulting to Yes unless `defaultNo` is set. */
export async function confirm(question: string, defaultNo = false): Promise<boolean> {
  const hint = defaultNo ? "y/N" : "Y/n";
  const answer = (await rl.question(`${question} [${hint}]: `)).trim().toLowerCase();
  if (!answer) return !defaultNo;
  return answer === "y" || answer === "yes";
}

export function closePrompt() {
  rl.close();
}
