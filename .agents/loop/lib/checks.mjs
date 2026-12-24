// startup_failure is red here: a workflow that never started has not passed.
const BUCKETS = {
  success: 'pass',
  neutral: 'skipping',
  skipped: 'skipping',
  failure: 'fail',
  error: 'fail',
  timed_out: 'fail',
  action_required: 'fail',
  startup_failure: 'fail',
  cancelled: 'cancel',
};
const bucketOf = (state) => BUCKETS[String(state).toLowerCase()] ?? 'pending';

export function checksFrom(checkRuns, workflowRuns, statuses) {
  const workflows = new Map(workflowRuns.map((run) => [run.check_suite_id, run.name]));
  return [
    ...checkRuns.map((run) => {
      const state = run.status === 'completed' ? run.conclusion : run.status;
      const workflow = workflows.get(run.check_suite?.id) ?? '';
      return { name: run.name, state: String(state).toUpperCase(), bucket: bucketOf(state), link: run.html_url, workflow };
    }),
    ...statuses.map((status) => ({
      name: status.context,
      state: String(status.state).toUpperCase(),
      bucket: bucketOf(status.state),
      link: status.target_url,
      workflow: '',
    })),
  ];
}

// What the loop does about the epic PR's checks between tickets. Only a check that failed is work: a cancelled run
// was superseded by a newer push, and one that has not reported yet is read again on the next pass.
export function epicChecks(checks, required) {
  const failing = checks.filter((check) => check.bucket === 'fail').map(({ name, link }) => ({ name, link }));
  if (failing.length > 0) return { state: 'red', failing };
  return { state: verdict(checks, required).state === 'green' ? 'green' : 'pending', failing };
}

const unmet = (checks, required) =>
  required.filter((name) => !checks.some((check) => check.name === name && check.bucket === 'pass'));

/**
 * A cancelled run counts as red. verify.yml cancels in-progress runs of the same ref, so a
 * cancellation means either a superseded push or a runner that went away, and neither is
 * evidence that the branch is good.
 */
export function verdict(checks, required) {
  const bucket = (name) => checks.filter((check) => check.bucket === name);
  const failing = [...bucket('fail'), ...bucket('cancel')];
  const pending = bucket('pending');
  const waitingFor = unmet(checks, required);

  if (failing.length > 0) return { state: 'red', failing, pending, waitingFor };
  if (pending.length > 0 || waitingFor.length > 0) return { state: 'pending', failing, pending, waitingFor };
  return { state: 'green', failing, pending, waitingFor };
}
