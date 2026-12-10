// What every loop script shares: JSON on stdout, one way to fail, one flag parser.
export const LOOP_PARK_MARKER = 'Parked by the ticket loop';
// Exit codes of the tracker scripts (github.mjs, linear.mjs, tracker.mjs). agent-loop.mjs and
// agent-merge.mjs have their own, listed in their headers.
export const TRACKER_EXIT = { ok: 0, error: 1, noAuth: 3 };

export function out(payload) {
  console.log(JSON.stringify(payload, null, 2));
}

export function fail(message, code = 1) {
  out({ ok: false, error: message });
  process.exit(code);
}

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) {
      positional.push(argv[i]);
      continue;
    }
    const name = argv[i].slice(2);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) fail(`--${name} needs a value`);
    flags[name] = [...(flags[name] ?? []), value];
    i++;
  }
  return { positional, one: (name) => flags[name]?.at(-1), many: (name) => flags[name] ?? [] };
}
