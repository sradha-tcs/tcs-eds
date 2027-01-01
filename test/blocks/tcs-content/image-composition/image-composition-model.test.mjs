/*
 * The Image Composition Additional properties tab (component-models.json, built by
 * npm run build:json). The block lists the shared fields one by one, so that Motion
 * Speed and Animation Trigger sit right after Animation type, as the requirements
 * sheet orders them; this test fails when the shared tab changes and the block's list
 * needs updating.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8'));
const shared = read('models/_additional-properties.json').fields;
const model = read('component-models.json').find((entry) => entry.id === 'image-composition');
const tabStart = model.fields.findIndex((field) => field.name === 'additional-properties');
const tab = model.fields.slice(tabStart);

describe('image-composition model: Additional properties tab', () => {
  it('has every shared field, unchanged', () => {
    shared.forEach((field) => {
      assert.deepEqual(tab.find((ours) => ours.name === field.name), field, field.name);
    });
  });

  it('follows the requirements sheet order, with the two motion fields after Animation type', () => {
    assert.deepEqual(tab.map((field) => field.name), [
      'additional-properties', 'classes_anchor', 'classes_hide-block', 'classes_animation',
      'classes_motionSpeed', 'classes_animationTrigger',
      'classes_paddingLeft', 'classes_paddingRight', 'classes_paddingTop', 'classes_paddingBottom',
      'classes_marginLeft', 'classes_marginRight', 'classes_marginTop', 'classes_marginBottom',
    ]);
  });

  it('shows Motion Speed and Animation Trigger only with an Animation type', () => {
    const condition = {
      and: [
        { '!!': [{ var: 'classes_animation' }] },
        { '!==': [{ var: 'classes_animation' }, 'animate-none'] },
      ],
    };
    ['classes_motionSpeed', 'classes_animationTrigger'].forEach((name) => {
      assert.deepEqual(tab.find((field) => field.name === name).condition, condition, name);
    });
  });
});
