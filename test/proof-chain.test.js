import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PROOF_CHAINS, PROOF_COPY, PROOF_STORY_ID, checkProofChain, proofStory } from '../public/js/proof-chain.js';

test('каждая связь использует существующую цитату истории на двух языках', () => {
  const story = JSON.parse(fs.readFileSync(new URL(`../content/${PROOF_STORY_ID}.json`, import.meta.url), 'utf8'));
  assert.equal(proofStory([story]), story);
  assert.equal(PROOF_CHAINS.length, 3);
  for (const chain of PROOF_CHAINS) {
    const segment = story.documents.flatMap((document) => document.segments).find((item) => item.id === chain.segmentId);
    assert.ok(segment, chain.segmentId);
    for (const lang of ['ru', 'kk']) {
      assert.ok(chain.claim[lang] && chain.conclusion[lang] && segment.text[lang]);
      assert.ok(PROOF_COPY[lang].title && PROOF_COPY[lang].quote);
    }
    assert.equal(checkProofChain({ claim: chain.id, quote: chain.segmentId, conclusion: chain.id }).complete, true);
  }
});

test('похожая цитата и чужой вывод не проходят проверку', () => {
  const [first, second] = PROOF_CHAINS;
  assert.deepEqual(checkProofChain({ claim: first.id, quote: second.segmentId, conclusion: first.id }), { quoteCorrect: false, conclusionCorrect: true, complete: false });
  assert.deepEqual(checkProofChain({ claim: first.id, quote: first.segmentId, conclusion: second.id }), { quoteCorrect: true, conclusionCorrect: false, complete: false });
});
