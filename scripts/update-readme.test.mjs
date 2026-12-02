import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streaks, activityLines, repoLines } from './update-readme.mjs';
import { replaceSection } from './build.mjs';

test('replaceSection swaps only the marked block and fails loudly without markers', () => {
  const md = 'a\n<!-- X:START -->\nold\n<!-- X:END -->\nb';
  assert.equal(replaceSection(md, 'X', 'new'), 'a\n<!-- X:START -->\nnew\n<!-- X:END -->\nb');
  assert.throws(() => replaceSection('nothing', 'X', 'y'), /missing the X markers/);
});

test('streaks ignore an empty today and find the longest run', () => {
  const days = [1, 1, 1, 0, 1, 1, 0].map((c, i) => ({ date: `d${i}`, contributionCount: c }));
  assert.deepEqual(streaks(days), { current: 2, longest: 3, active: 5 });
  assert.equal(streaks([...days, { contributionCount: 0 }]).current, 0);
});

test('activity skips the profile repo, private repos, branch creates and unknown event types', () => {
  const ev = (type, repo, payload = {}) => ({ type, repo: { name: repo }, payload, created_at: '2026-12-01T10:00:00Z' });
  const pub = new Set(['Agamsma/Agamsma', 'Agamsma/imperial-x']);
  const out = activityLines([ev('PushEvent', 'Agamsma/Agamsma'), ev('PushEvent', 'Agamsma/JARVIS'), ev('CreateEvent', 'Agamsma/imperial-x', { ref_type: 'branch', ref: 'main' }), ev('WatchEvent', 'Agamsma/imperial-x'), ev('PushEvent', 'Agamsma/imperial-x'), ev('PushEvent', 'Agamsma/imperial-x')], pub);
  assert.equal(out.split('\n').length, 1);
  assert.match(out, /Pushed to \[imperial-x\]/);
  assert.match(activityLines([], pub), /No public activity/);
});

test('repoLines drops forks, empty, 2021 and self repos', () => {
  const r = (name, extra = {}) => ({ name, full_name: `Agamsma/${name}`, html_url: '', size: 10, created_at: '2026-01-01', pushed_at: '2026-01-01', ...extra });
  const out = repoLines([r('keep'), r('Agamsma'), r('old', { created_at: '2021-04-01' }), r('empty', { size: 0 }), r('fork', { fork: true })]);
  assert.equal(out.split('\n').length, 1);
  assert.match(out, /\[keep\]/);
});
