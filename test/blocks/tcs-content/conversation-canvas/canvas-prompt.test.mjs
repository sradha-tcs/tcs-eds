/*
 * Unit tests of the Conversation Canvas question check
 * (blocks/tcs-content/conversation-canvas/canvas-prompt.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PROMPT_LENGTH, isMeaningful, validatePrompt,
} from '../../../../blocks/tcs-content/conversation-canvas/canvas-prompt.js';

describe('isMeaningful', () => {
  it('accepts short questions with two different letters or digits', () => {
    ['AI', '5G', 'cloud services', 'What is TCS?'].forEach((text) => {
      assert.ok(isMeaningful(text), text);
    });
  });

  it('rejects a single letter, digits or signs only, and one repeated letter', () => {
    ['', 'A', '123', '?', '!!!', 'aaaa', 'AaAa'].forEach((text) => {
      assert.ok(!isMeaningful(text), text);
    });
  });

  it('accepts one character of an ideographic script (a whole word)', () => {
    ['云', 'クラウド', '클라우드'].forEach((text) => assert.ok(isMeaningful(text), text));
  });

  it('accepts letters of other scripts', () => {
    ['Über uns', 'Cloud über'].forEach((text) => assert.ok(isMeaningful(text), text));
  });
});

describe('validatePrompt', () => {
  it('gives empty for nothing or white space only', () => {
    assert.equal(validatePrompt(''), 'empty');
    assert.equal(validatePrompt('   '), 'empty');
    assert.equal(validatePrompt(undefined), 'empty');
  });

  it('gives too-long past the maximum length (after trimming)', () => {
    assert.equal(validatePrompt('ab'.repeat(MAX_PROMPT_LENGTH)), 'too-long');
    assert.equal(validatePrompt(` ${'ab'.repeat(MAX_PROMPT_LENGTH / 2)} `), '');
  });

  it('gives unclear for text without meaning', () => {
    assert.equal(validatePrompt('?'), 'unclear');
    assert.equal(validatePrompt('aaaa'), 'unclear');
  });

  it('gives an empty string for a question that can be sent', () => {
    assert.equal(validatePrompt('  How does TCS use AI?  '), '');
  });
});
