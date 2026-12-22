'use strict';

// The initial integration has both reviewed PR heads as parents. All later
// automatic commits are two-parent merges of this line with upstream alpha.
const initial = '5283c97e298ed19048e86c946f229dc361f60310';
const initialAlpha = 'df068bb0482d4fc7668d7ae8f5d4ae933ae2b18a';
const branch = 'alpha-testing';
const isSha = value => /^[0-9a-f]{40}$/.test(value);

module.exports = async function checkAlphaUpdate({ github, context, core, now = Date.now() }) {
  const repo = context.repo;
  const { data: upstream } = await github.rest.repos.getBranch({
    owner: 'Artificial-Pancreas', repo: 'iAPS', branch: 'alpha'
  });
  const { data: target } = await github.rest.repos.getBranch({ ...repo, branch });
  const sha = upstream.commit.sha;
  const head = target.commit.sha;
  if (![sha, head].every(isSha)) throw new Error('Invalid branch head.');
  let previousAlpha = initialAlpha;
  if (head !== initial) {
    const { data: commit } = await github.rest.repos.getCommit({ ...repo, ref: head });
    const marker = commit.commit.message.match(/^Upstream-alpha: ([a-f0-9]{40})$/m);
    if (!marker || commit.parents.length !== 2 || marker[1] !== commit.parents[1].sha) {
      throw new Error('Unexpected alpha-testing head. Review it before resuming automatic builds.');
    }
    previousAlpha = marker[1];
  }
  // Only explicit dispatches count. A successful push check may have skipped the build.
  const { data } = await github.rest.actions.listWorkflowRuns({
    ...repo, workflow_id: 'build_iAPS.yml', branch, event: 'workflow_dispatch', per_page: 100
  });
  const runs = data.workflow_runs;
  const active = runs.find(run => run.status !== 'completed');
  const successful = runs.find(run => run.conclusion === 'success' && run.head_sha === head);
  // The first integrated build used one Mac after the multi-job workflow timed out.
  // Its workflow head differs from the verified source checkout, so record that upload explicitly.
  // https://github.com/JohnKitching/iAPS/actions/runs/51030826531
  const uploaded = head === '5283c97e298ed19048e86c946f229dc361f60310' &&
    now - Date.parse('2026-12-22T10:57:11Z') < 60 * 86400000;
  const latest = runs[0];
  const manual = context.eventName === 'workflow_dispatch';
  const force = manual && String(context.payload.inputs?.force) === 'true';
  const ageDays = run => (now - Date.parse(run.updated_at || run.created_at)) / 86400000;
  const changed = previousAlpha !== sha;
  let reason;
  let build = false;
  if (active) {
    reason = 'Build ' + active.id + ' is active. Skipping this check.';
  } else if (!changed && !force && (uploaded || (successful && ageDays(successful) < 60))) {
    reason = 'This integration was built successfully within the last 60 days.';
  } else if (!changed && !manual && latest?.head_sha === head &&
             latest.conclusion !== 'success' && ageDays(latest) < 1) {
    reason = 'Automatic retry waits 24 hours after failure or cancellation.';
  } else {
    build = true;
    reason = changed ? 'Merge the new upstream alpha revision before building.' :
      force ? 'Manual rebuild requested.' :
      successful ? 'Refresh the TestFlight build after 60 days.' : 'No successful build of this integration yet.';
  }
  core.setOutput('sha', sha);
  core.setOutput('previous_alpha', previousAlpha);
  core.setOutput('previous_sha', head);
  core.setOutput('build', String(build));
  core.setOutput('sync', String(build && changed));
  await core.summary.addHeading('Upstream alpha check')
    .addRaw('Upstream alpha ' + sha + '\n\nIntegration ' + head + '\n\n' + reason + '\n').write();
};
