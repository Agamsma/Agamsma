import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { esc, wrap, typingTimeline, buildAll } from './build.mjs';

test('esc escapes XML specials', () => {
  assert.equal(esc('a & <b> "c"'), 'a &amp; &lt;b&gt; &quot;c&quot;');
});

test('wrap keeps lines under the limit and drops no words', () => {
  const text = 'Campus event hub for Karnavati University. Passes live on the phone and still scan.';
  const lines = wrap(text, 30);
  assert.ok(lines.every((l) => l.length <= 30));
  assert.equal(lines.join(' '), text);
});

test('typing timeline is strictly increasing and returns to zero', () => {
  const { total, events } = typingTimeline(['abc', 'de'], { cw: 10 });
  for (let i = 1; i < events.length; i++) assert.ok(events[i][0] > events[i - 1][0]);
  assert.ok(events.at(-1)[0] < total);
  assert.equal(events.at(-1)[1], 0);
});

test('every generated SVG is small and has no raw ampersands', () => {
  for (const f of buildAll()) {
    const s = readFileSync(`assets/${f}`, 'utf8');
    assert.match(s, /^<svg[\s\S]*<\/svg>$/);
    assert.doesNotMatch(s, /&(?!amp;|lt;|gt;|quot;)/, f);
    assert.ok(statSync(`assets/${f}`).size < 60_000, f);
  }
});
