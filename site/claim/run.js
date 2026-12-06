// CT-2 builds this (tasks/CT-2.md). Keep the four exports as they are.

/** The state before anything happened (SPEC.md R2). */
export function startRun() {
  throw new Error('not built yet');
}

/** The next state and what the tile must do (SPEC.md R3 to R9): { state, claim, pulse, burst, ended }. */
export function nextRun(state, event) {
  throw new Error(`not built yet: ${typeof state}, ${typeof event}`);
}

/** What the tile shows for a state (SPEC.md R10): { phase, amount, step, of }. */
export function runView(state) {
  throw new Error(`not built yet: ${typeof state}`);
}

/** The thin runner around the machine (SPEC.md R11 to R14): { owed(items), press(), stop(), state() }. */
export function makeRunner(options) {
  throw new Error(`not built yet: ${typeof options}`);
}
