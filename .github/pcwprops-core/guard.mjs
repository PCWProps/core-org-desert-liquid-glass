// PCWPROPS Core. Standalone by design. No checkout, package install or repository scripts.
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

export const target = Object.freeze({"id":1150304680,"name":"PCWProps/core-org-desert-liquid-glass","private":false,"job":"validate","workflow":".github/workflows/validate.yml","workflowId":467465464,"anchor":"3e51217ccf51d9dc10a27253a128e7588233c9b7"});
const need = (ok, reason) => { if (!ok) throw new Error(reason); };
const oid = id => typeof id === 'string' && /^[0-9a-f]{40}$/.test(id) && !/^0+$/.test(id);
const branch = 'refs/heads/main';
const actions = 15368;
const message = (before, after) =>
  'revert(core): restore verified main\n\nPCWPROPS-Core-Base: ' + before + '\nPCWPROPS-Core-Push: ' + after;
const marker = /^revert\(core\): restore verified main\n\nPCWPROPS-Core-Base: ([a-f0-9]{40})\nPCWPROPS-Core-Push: ([a-f0-9]{40})\n?$/;

export function github(path, payload, method = payload ? 'POST' : 'GET') {
  const endpoint = path === 'graphql' ? path : 'repos/' + target.name + path;
  // Never surface process errors, patch data, tokens or payloads in Actions logs.
  try {
    const out = execFileSync('gh', ['api', '--hostname', 'github.com', '-X', method, endpoint,
      ...(payload ? ['--input','-'] : [])], {
      input: payload ? JSON.stringify(payload) : '', encoding:'utf8',
      maxBuffer: 24*1024*1024, timeout: 30000, stdio: ['pipe','pipe','pipe']
    });
    const value = out ? JSON.parse(out) : {};
    need(!value.errors, 'GraphQL error');
    return value;
  } catch { throw Error('GitHub ' + method + ' request failed. Check access, API health and branch state.'); }
}

export function policy(api, sleep = wait) {
  const tip = (name = 'main') => api('/git/ref/heads/' + name).object.sha;
  function commit(sha) {
    need(oid(sha), 'Invalid commit');
    const row = api('/commits/' + sha + '?per_page=1');
    need(row.sha === sha && oid(row.commit.tree.sha) && Array.isArray(row.parents), 'Incomplete commit data');
    return row;
  }
  function merged(sha) {
    const rows = api('/commits/' + sha + '/pulls?per_page=100');
    need(Array.isArray(rows) && rows.length < 100, 'Incomplete PR evidence');
    return rows.filter(pr => pr.merged_at && pr.merge_commit_sha === sha &&
      pr.base.ref === 'main' && pr.base.repo.full_name === target.name);
  }
  function reviewed(pr) {
    let after = null;
    for (let page = 0; page < 25; page++) {
      const result = api('graphql', {
        query: 'query($repo:String!,$number:Int!,$after:String){repository(owner:"PCWProps",name:$repo){pullRequest(number:$number){mergeCommit{oid} headRefOid reviewThreads(first:100,after:$after){nodes{isResolved} pageInfo{hasNextPage endCursor}}}}}',
        variables: {repo:target.name.split('/')[1], number:pr.number, after}
      }).data.repository.pullRequest;
      need(result.mergeCommit.oid === pr.merge_commit_sha && result.headRefOid === pr.head.sha &&
        result.reviewThreads.nodes.every(t => t.isResolved === true), 'Inconsistent PR or open discussion');
      const info = result.reviewThreads.pageInfo;
      if (info.hasNextPage === false) return;
      need(info.endCursor && info.endCursor !== after, 'Incomplete review evidence');
      after = info.endCursor;
    }
    throw Error('Review pagination limit');
  }
  function checks(sha, filter = "all") {
    const r = api('/commits/' + sha + '/check-runs?app_id=15368&filter=' + filter + '&per_page=100');
    need(r.total_count === r.check_runs.length, 'Truncated validation evidence');
    return r.check_runs.filter(j => j.app?.id === actions && j.head_sha === sha);
  }
  function verifyMerge(row, prs, depth = 0) {
    need(depth <= 12, 'Historical recovery requires manual review');
    const sha = row.sha;
    need(prs.length === 1 && row.commit.verification?.verified === true && row.parents.length === 1,
      'Expected a signed, linear PR merge');
    const pr = prs[0], base = row.parents[0].sha, head = pr.head.sha;
    need(pr.base.sha === base && pr.head.repo?.full_name === target.name, 'Unexpected PR origin or base');
    const source = commit(head);
    need(source.commit.tree.sha === row.commit.tree.sha, 'PR and merged trees differ');
    if (!source.parents.some(c => c.sha === base)) {
      const diff = api('/compare/' + base + '...' + head + '?per_page=1');
      need(diff.status === 'ahead' && diff.merge_base_commit.sha === base, 'Stale pull request');
    }
    reviewed(pr);
    const mergedAt = Date.parse(pr.merged_at);
    const good = j => j.status === 'completed' && j.conclusion === 'success' &&
      Date.parse(j.started_at) <= Date.parse(j.completed_at) && Date.parse(j.completed_at) <= mergedAt;
    // A later rerun cannot supply, erase or replace evidence that existed at merge time.
    function atMerge(jobs) {
      const attempts = new Map();
      for (const job of jobs) {
        if (job.name !== target.job) continue;
        const started = Date.parse(job.started_at);
        need(Number.isFinite(started) && Number.isSafeInteger(job.check_suite?.id), 'Incomplete check identity');
        if (started > mergedAt) continue;
        const previous = attempts.get(job.check_suite.id);
        if (previous) {
          need(Date.parse(previous.started_at) !== started, 'Ambiguous check attempts');
          if (Date.parse(previous.started_at) > started) continue;
        }
        attempts.set(job.check_suite.id, job);
      }
      return [...attempts.values()];
    }
    function inspectRun(job) {
      need(good(job), 'Required pre-merge validation missing or unsuccessful');
      const url = new URL(job.details_url);
      const ids = /\/actions\/runs\/(\d+)\/job\/(\d+)$/.exec(url.pathname);
      need(ids && url.origin === 'https://github.com' && url.pathname.startsWith('/' + target.name + '/actions/') &&
        String(job.id) === ids[2], 'Unrecognized check source');
      const run = api('/actions/runs/' + ids[1]);
      need(String(run.id) === ids[1] && run.repository.id === target.id && run.head_repository?.id === target.id &&
        run.workflow_id === target.workflowId && run.path === target.workflow &&
        run.check_suite_id === job.check_suite.id && run.head_sha === head &&
        ['pull_request','push'].includes(run.event), 'Unexpected validation workflow or run');
      return run.event;
    }
    const jobs = checks(head);
    const events = atMerge(jobs).map(inspectRun);
    if (!events.includes('pull_request')) {
      const candidates = new Set(jobs.filter(j => good(j) && Date.parse(j.started_at) >= Date.parse(pr.created_at))
        .map(j => /^PCWPROPS test merge ([a-f0-9]{40})$/.exec(j.name)?.[1]).filter(Boolean));
      for (const m of (pr.body || '').matchAll(/^<!-- pcwprops-test-merge: ([a-f0-9]{40}) -->$/gm)) candidates.add(m[1]);
      need(candidates.size === 1, 'Missing exact pull request validation');
      const tested = commit([...candidates][0]);
      need(tested.parents.length === 2 && tested.parents[0].sha === base && tested.parents[1].sha === head &&
        tested.commit.tree.sha === row.commit.tree.sha, 'Unrelated test commit');
      const additional = atMerge(checks(tested.sha));
      need(additional.every(j => Date.parse(j.started_at) >= Date.parse(pr.created_at)), 'Stale test job');
      need(additional.map(inspectRun).includes('pull_request'), 'Missing pull request validation');
    }
    if (base !== target.anchor && sha !== target.anchor) {
      // A valid PR cannot legitimize an intervening unreviewed write. Require
      // the prior push workflow, or a separately verified signed recovery.
      const prior = commit(base);
      if (marker.test(prior.commit.message)) trusted(base, depth + 1);
      else {
        const proofs = checks(base,"latest").filter(j => j.name === 'PCWPROPS Core / push guard');
        need(proofs.length && proofs.every(j => j.status === 'completed' && j.conclusion === 'success'),
          'Parent is missing push clearance');
        for (const proof of proofs) {
          const ids = /\/actions\/runs\/(\d+)\/job\/(\d+)$/.exec(proof.details_url);
          need(ids && String(proof.id) === ids[2], 'Missing parent run identity');
          const run = api('/actions/runs/' + ids[1]);
          need(run.repository.id === target.id && run.head_sha === base && run.head_branch === 'main' &&
            run.event === 'push' && run.path === '.github/workflows/pcwprops-core-guard.yml' &&
            run.check_suite_id === proof.check_suite.id, 'Parent guard identity mismatch');
        }
      }
    }
    return pr.number;
  }
  // An unverified PR is not proof of a direct push. Only a fully enumerated
  // linear sequence without a merged PR may reach the write path.
  function direct(before, after) {
    let cursor = after;
    const ids = [];
    while (cursor !== before) {
      need(ids.length < 20 && !ids.includes(cursor), 'Push exceeds linear recovery limit');
      const row = commit(cursor);
      need(row.parents.length === 1 && !merged(cursor).length, 'Mixed, merged or non-linear push');
      ids.push(cursor);
      cursor = row.parents[0].sha;
    }
    need(ids.length, 'Empty push');
    return ids;
  }
  function trusted(sha, depth = 0) {
    const row = commit(sha);
    const restored = marker.exec(row.commit.message);
    if (!restored) return verifyMerge(row, merged(sha), depth);
    const [, base, pushed] = restored;
    need(depth < 3 && row.author?.id === 41898282 && row.author.login === 'github-actions[bot]' &&
      row.committer?.id === 19864447 && row.committer.login === 'web-flow' &&
      row.commit.verification?.verified === true && row.commit.verification.reason === 'valid' &&
      row.parents.length === 1 && row.parents[0].sha === pushed && commit(base).commit.tree.sha === row.commit.tree.sha,
      'Unverified restore');
    direct(base, pushed);
    return trusted(base, depth + 1);
  }
  function entries(tree) {
    const result = api('/git/trees/' + tree + '?recursive=1');
    need(result.sha === tree && result.truncated === false, 'Incomplete tree');
    need(Array.isArray(result.tree) && new Set(result.tree.map(e => e.path)).size === result.tree.length &&
      result.tree.every(e => typeof e.path === 'string' && e.path && oid(e.sha) &&
        ['tree','blob','commit'].includes(e.type)), 'Malformed or duplicate tree entry');
    return new Map(result.tree.filter(e => e.type !== 'tree').map(e => [e.path,e]));
  }
  function patches(before, after) {
    const a = entries(before), b = entries(after);
    const undo = {additions:[], deletions:[]}, redo = {additions:[], deletions:[]};
    let count = 0, size = 0;
    function copy(result, path, entry) {
      if (!entry) return result.deletions.push({path});
      need(entry.type === 'blob' && entry.mode === '100644' && Number.isSafeInteger(entry.size) &&
        entry.size >= 0 && (size += entry.size) <= 2000000, 'Non-regular file or size limit');
      const blob = api('/git/blobs/' + entry.sha);
      need(blob.sha === entry.sha && blob.encoding === 'base64' && blob.size === entry.size, 'Missing blob');
      const contents = blob.content.replace(/\s/g,'');
      const decoded = Buffer.from(contents,'base64');
      need(decoded.length === entry.size && decoded.toString('base64') === contents, 'Incomplete blob data');
      result.additions.push({path,contents});
    }
    for (const path of new Set([...a.keys(), ...b.keys()])) {
      const start = a.get(path), end = b.get(path);
      if (start?.sha === end?.sha && start?.mode === end?.mode) continue;
      need(++count <= 50 && !/(^|\/)(\.\.?|\.git|\.github|\.env[^/]*|\.gitmodules)(\/|$)|[\x00-\x1f\\]|\.(pem|key|p12)$/i.test(path),
        'Sensitive or unsupported change requires manual recovery');
      need(!path.split('/').slice(0,-1).some((_,i) => {
        const prefix = path.split('/').slice(0,i+1).join('/');
        return a.has(prefix) || b.has(prefix);
      }), 'File and directory collision');
      copy(undo, path, start);
      copy(redo, path, end);
    }
    need(count > 0, 'No net change');
    return {undo,redo};
  }
  function write(name, expected, text, changes) {
    const [headline,body] = text.split('\n\n');
    const input = {branch:{repositoryNameWithOwner:target.name,branchName:name},expectedHeadOid:expected,
      message:{headline, ...(body ? {body} : {})},fileChanges:changes};
    const out = api('graphql', {query:'mutation($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid}}}',variables:{input}});
    const row = commit(out.data.createCommitOnBranch.commit.oid);
    need(row.parents.length === 1 && row.parents[0].sha === expected && row.commit.verification?.verified === true &&
      row.author?.id === 41898282, 'Unexpected commit identity or signature');
    return row;
  }
  const create = (name, sha) => api('/git/refs', {ref:'refs/heads/' + name, sha});
  function restore(name, before, after, patch) {
    need(tip(name) === after.sha, 'Branch changed during audit');
    const restored = write(name, after.sha, message(before.sha, after.sha), patch.undo);
    need(restored.commit.tree.sha === before.commit.tree.sha && tip(name) === restored.sha, 'Verify restoration manually');
    return restored;
  }
  function corrective(name, restored, after, patch, rehearsal = false) {
    const ref = 'pcwprops/review-' + after.sha;
    create(ref, restored.sha);
    const replay = write(ref, restored.sha, 'review(core): preserve changes from ' + after.sha, patch.redo);
    need(replay.commit.tree.sha === after.commit.tree.sha && tip(name) === restored.sha &&
      tip(ref) === replay.sha, 'Review branch changed');
    const pr = api('/pulls', {base:name,head:ref,draft:true,
      title: rehearsal ? 'test(core): isolated rollback rehearsal' : 'Review direct push ' + after.sha.slice(0,12),
      body:'Original commit ' + after.sha + '\n\nRestored by ' + restored.sha +
        '\n\nReview the original changes and require normal validation before merging. No automatic approval.'});
    need(pr.head.sha === replay.sha && pr.draft === true, 'Verify review request manually');
    return {number:pr.number,ref,sha:replay.sha};
  }
  async function inspect(event, sha, mode) {
    need(event.repository.id === target.id && event.repository.full_name === target.name && oid(sha), 'Wrong repository');
    const wasCurrent = tip() === sha;
    need(wasCurrent || mode === 'guard', 'Revision is no longer current main');
    const row = commit(sha);
    const isPush = event.ref === branch && event.after === sha;
    if (isPush) need(event.deleted === false && event.forced === false && event.created === false &&
      oid(event.before), 'Force push, ref deletion or creation requires investigation');
    if (mode === 'guard') need(isPush, 'Expected a main push payload');
    let prs = merged(sha);
    // Never treat a single empty API response as sufficient proof.
    for (const delay of [3000,9000,18000]) {
      if (prs.length || !isPush) break;
      await sleep(delay);
      prs = merged(sha);
    }
    if (prs.length) {
      if (isPush) need(row.parents.length === 1 && row.parents[0].sha === event.before, 'Unexpected pre-push base');
      // Give a preceding push time to publish evidence when jobs start out of order.
      const previous = row.parents[0]?.sha;
      if (oid(previous) && previous !== target.anchor && !marker.test(commit(previous).commit.message)) {
        for (const delay of [3000,9000,18000,30000]) {
          const parents = checks(previous,'latest').filter(j => j.name === 'PCWPROPS Core / push guard');
          if (parents.length && parents.every(j => j.status === 'completed')) break;
          await sleep(delay);
        }
      }
      const number = verifyMerge(row, prs);
      const current = tip();
      if (current !== sha) {
        need(mode === 'guard' && isPush && oid(current), 'Main advanced during validation');
        const range = api('/compare/' + sha + '...' + current + '?per_page=1');
        need(range.status === 'ahead' && range.merge_base_commit.sha === sha,
          'Superseded revision is not a main ancestor');
        return 'Verified earlier merge #' + number + ' at ' + sha + ' without modifying main';
      }
      return 'Approved merge #' + number + ' at ' + sha;
    }
    need(wasCurrent && tip() === sha && mode === 'guard' && target.private && isPush, 'No verified main merge. Deployment blocked');
    const base = commit(event.before);
    trusted(base.sha);
    const ids = direct(base.sha, sha);
    need(Array.isArray(event.commits) && ids.length === event.commits.length &&
      ids.every((id,i) => event.commits[ids.length-1-i].id === id), 'Incomplete push evidence');
    const patch = patches(base.commit.tree.sha,row.commit.tree.sha);
    need(ids.every(id => merged(id).length === 0), 'PR appeared during audit');
    const restored = restore('main',base,row,patch);
    console.log('Restored tree ' + base.commit.tree.sha + ' at ' + restored.sha);
    const pr = corrective('main',restored,row,patch);
    return 'Restored ' + base.sha + ' at ' + restored.sha + '. Draft PR #' + pr.number + ' preserves ' + sha;
  }
  return {inspect, trusted, patches, write, create, restore, corrective, tip, commit};
}

// Exercise the actual GitHub signing, optimistic lock, tree restore and replay
// on a unique non-default branch. Never send test changes to main.
export function drill(p, api, sha, run) {
  need(/^\d+-\d+$/.test(run), 'Invalid drill identity');
  p.trusted(sha);
  need(p.tip() === sha, 'Drill requires current main');
  const name = 'pcwprops/drill-' + run;
  const before = p.commit(sha);
  const path = 'pcwprops-drill-' + run + '.txt';
  const owned = new Map();
  try {
    p.create(name,sha);
    owned.set(name,sha);
    const after = p.write(name,sha,'test(core): isolated fixture ' + run,
      {additions:[{path, contents:Buffer.from('Temporary Core recovery fixture ' + run + '\n').toString('base64')}]});
    owned.set(name,after.sha);
    const patch = p.patches(before.commit.tree.sha,after.commit.tree.sha);
    const restored = p.restore(name,before,after,patch);
    owned.set(name,restored.sha);
    need(p.tip() === sha, 'Main advanced during drill');
    if (target.private) {
      const pr = p.corrective(name,restored,after,patch,true);
      owned.set(pr.ref,pr.sha);
      const closed = api('/pulls/' + pr.number, {state:'closed'}, 'PATCH');
      need(closed.state === 'closed' && !closed.merged, 'Verify rehearsal closure');
      return 'Signed rollback and identical draft PR #' + pr.number + ' verified against isolated branch. Main unchanged.';
    }
    const replay = p.write(name,restored.sha,'test(core): replay fixture ' + run,patch.redo);
    owned.set(name,replay.sha);
    need(replay.commit.tree.sha === after.commit.tree.sha, 'Rehearsal replay differs');
    return 'Signed rollback and replay verified on isolated branch. Main unchanged. No live draft created.';
  } finally {
    for (const [ref, expected] of owned) {
      // Only branches freshly created by this run, never main or an existing ref.
      if (ref === name || /^pcwprops\/review-[a-f0-9]{40}$/.test(ref)) {
        need(p.tip(ref) === expected, 'Drill branch changed. Manual cleanup required.');
        api('/git/refs/heads/' + ref, undefined, 'DELETE');
      }
    }
  }
}

async function main(mode, env) {
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH,'utf8'));
  const sha = env.GITHUB_SHA;
  need(env.GITHUB_REPOSITORY === target.name && event.repository.id === target.id &&
    event.repository.private === target.private && event.repository.default_branch === 'main' &&
    oid(sha), 'Repository identity mismatch');
  const push = env.GITHUB_EVENT_NAME === 'push';
  const dispatch = env.GITHUB_EVENT_NAME === 'workflow_dispatch';
  need((mode === 'verify' && (((push || dispatch) && env.GITHUB_REF.startsWith('refs/tags/v')) ||
    ((push || dispatch) && env.GITHUB_REF === branch))) ||
    (mode === 'guard' && push && env.GITHUB_REF === branch && event.ref === branch) ||
    (mode === 'drill' && dispatch && env.GITHUB_REF === branch), 'Invalid guard invocation');
  const p = policy(github);
  const result = mode === 'drill' ? drill(p,github,sha,env.GITHUB_RUN_ID + '-' + env.GITHUB_RUN_ATTEMPT)
    : await p.inspect(event,sha,mode);
  console.log(result);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, '### PCWPROPS Core\n\n' + result + '\n');
  if (result.startsWith('Restored ')) {
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT,'incident=true\ndetail=' + result + '\n');
    console.log('::warning::' + result);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv[2],process.env).catch(error => {
    // Only controlled error text is logged. Do not echo payload or API response data.
    console.error('Core guard did not grant clearance:', error.message.slice(0,200).replace(/[\r\n]/g,' '));
    process.exitCode = 1;
  });
}
