const FAN_OUT = new Set(['whoami', 'queue']);
const BY_ID = new Set(['issue', 'update', 'comment']);

function valuesOf(argv, flag) {
  return argv.flatMap((arg, i) => (arg === `--${flag}` && argv[i + 1] !== undefined ? [argv[i + 1]] : []));
}

function withoutFlag(argv, flag) {
  return argv.filter((arg, i) => arg !== `--${flag}` && argv[i - 1] !== `--${flag}`);
}

function sameTracker(config, tracker, argv) {
  const foreign = [...valuesOf(argv, 'parent'), ...valuesOf(argv, 'blocked-by')].filter(
    (id) => config.id.trackerOf(id) !== tracker,
  );
  return foreign.length === 0
    ? null
    : `${foreign.join(', ')} ${foreign.length === 1 ? 'is not a' : 'are not'} ${tracker} issue${foreign.length === 1 ? '' : 's'}; a parent or blocker must live in the same tracker`;
}

export function route(config, [command, ...argv]) {
  if (FAN_OUT.has(command)) return { trackers: config.trackers, command, argv };

  let tracker;
  let rest = argv;
  if (command === 'graph') {
    const scope = argv.find((arg) => !arg.startsWith('--'));
    tracker = config.id.trackerOf(scope) ?? (config.trackers.includes('linear') ? 'linear' : null);
    if (!tracker) return { error: `Not an epic id for this project: ${scope} (expected like ${config.id.example})` };
  } else if (BY_ID.has(command)) {
    tracker = config.id.trackerOf(argv[0]);
    if (!tracker) return { error: `Not an issue id for this project: ${argv[0]} (expected like ${config.id.example})` };
  } else if (command === 'create') {
    const asked = valuesOf(argv, 'tracker').at(-1);
    if (asked && !config.trackers.includes(asked)) {
      return { error: `--tracker must be one of ${config.trackers.join(', ')}` };
    }
    const parent = valuesOf(argv, 'parent').at(-1);
    tracker = asked ?? config.id.trackerOf(parent) ?? config.default;
    rest = withoutFlag(argv, 'tracker');
  } else {
    return { error: `Unknown command: ${command}` };
  }

  const mismatch = sameTracker(config, tracker, rest);
  if (mismatch) return { error: mismatch };
  return { trackers: [tracker], command, argv: rest };
}
