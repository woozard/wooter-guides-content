// Runs the shared regression cases against check.mjs, the publishing checks.
// The store runs the same cases against its own checks, so the two cannot drift apart unnoticed.
// Run: node --test "test/*.test.mjs"
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { feedProblems } from '../check.mjs';
import { cases } from '../fixtures/feedFixtures.mjs';

const accepts = (text) => {
    let feed;

    try {
        feed = JSON.parse(text);
    } catch {
        return false;
    }

    return feedProblems(feed, Buffer.byteLength(text)).length === 0;
};

for (const entry of cases) {
    test((entry.accept ? 'accepts ' : 'refuses ') + entry.name, () => {
        assert.equal(accepts(entry.text), entry.accept);
    });
}

test('case names are unique and both verdicts are covered', () => {
    assert.equal(new Set(cases.map((entry) => entry.name)).size, cases.length);
    assert.ok(cases.some((entry) => entry.accept));
    assert.ok(cases.some((entry) => !entry.accept));
});

// The store's test holds this value. When it changes here, copy the fixture file to apparel-next and update it there.
test('prints the SHA-256 of the fixture file', (t) => {
    const file = new URL('../fixtures/feedFixtures.mjs', import.meta.url);

    t.diagnostic('feedFixtures.mjs sha256 ' + createHash('sha256').update(readFileSync(file)).digest('hex'));
});
