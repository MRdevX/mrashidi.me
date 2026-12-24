#!/usr/bin/env node
// One entry for the ticket loop and ticket refine whatever trackers docs/agent/ticket-loop.json
// enables. The id's shape picks the adapter (`TEAM-12` linear.mjs, `#12` github.mjs); commands,
// flags and JSON are theirs.
//
//   whoami | queue        -> every enabled tracker; queue merges their issues
//   graph <scope>         -> the scope's tracker (a Linear project name goes to Linear)
//   issue | update | comment <id> ...
//   create [--tracker linear|github] ...  -> --tracker, else the --parent's tracker, else `default`
//
// A parent or blocker must be in the same tracker as the issue. Exit codes: 0 ok, 1 error,
// 3 an enabled tracker has no credentials (whoami reports which).

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, MAX_BUFFER, TRACKER_EXIT } from './lib/cli.mjs';
import { loopConfigOrFail } from './lib/config.mjs';
import { route } from './lib/route.mjs';

const EXIT = TRACKER_EXIT;
const here = dirname(fileURLToPath(import.meta.url));

function run(tracker, command, argv) {
  const result = spawnSync(process.execPath, [join(here, `${tracker}.mjs`), command, ...argv], {
    encoding: 'utf8',
    maxBuffer: MAX_BUFFER,
  });
  if (result.error) return { status: EXIT.error, payload: { ok: false, error: `${tracker}.mjs: ${result.error.message}` } };
  if (result.stderr) process.stderr.write(result.stderr);
  let payload;
  try {
    payload = JSON.parse(result.stdout);
  } catch {
    payload = { ok: false, error: result.stdout.trim() || `${tracker}.mjs exited ${result.status}` };
  }
  return { status: result.status ?? EXIT.error, payload };
}

const config = loopConfigOrFail();

const plan = route(config, process.argv.slice(2));
if (plan.error) fail(plan.error);

const results = Object.fromEntries(plan.trackers.map((t) => [t, run(t, plan.command, plan.argv)]));
const statuses = Object.values(results).map((r) => r.status);
const status = statuses.includes(EXIT.error)
  ? EXIT.error
  : statuses.includes(EXIT.noAuth)
    ? EXIT.noAuth
    : EXIT.ok;

if (plan.trackers.length === 1) {
  console.log(JSON.stringify(results[plan.trackers[0]].payload, null, 2));
} else if (plan.command === 'queue') {
  const parts = plan.trackers.map((t) => results[t]);
  const failed = parts.find((r) => r.status !== EXIT.ok);
  if (failed) {
    console.log(JSON.stringify(failed.payload, null, 2));
  } else {
    const fallback = results[config.default] ?? parts[0];
    console.log(
      JSON.stringify(
        {
          mode: 'workspace',
          me: fallback.payload.me,
          order: [],
          issues: parts.flatMap((r) => r.payload.issues),
        },
        null,
        2,
      ),
    );
  }
} else {
  const trackers = Object.fromEntries(plan.trackers.map((t) => [t, { status: results[t].status, ...results[t].payload }]));
  console.log(JSON.stringify({ ok: status === EXIT.ok, trackers }, null, 2));
}
process.exit(status);
