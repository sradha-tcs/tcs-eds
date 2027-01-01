import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../../../', import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));

describe('history timeline authoring', () => {
  it('registers the timeline and its milestones in their intended containers', () => {
    const definitions = readJson('component-definition.json');
    const filters = readJson('component-filters.json');
    const content = definitions.groups.find((group) => group.id === 'tcs-content');
    const timeline = content.components.find((component) => component.id === 'history-timeline');
    const item = content.components.find((component) => component.id === 'history-timeline-item');
    assert.ok(item);
    // the timeline is a block; a Milestone is an item of it (a row), as Adobe's container blocks
    assert.equal(timeline.plugins.xwalk.page.resourceType, 'core/franklin/components/block/v1/block');
    assert.equal(item.plugins.xwalk.page.resourceType, 'core/franklin/components/block/v1/block/item');
    assert.equal(timeline.plugins.xwalk.page.template.filter, 'history-timeline');
    assert.equal(timeline.plugins.xwalk.page.template['key-value'], true);
    assert.deepEqual(filters.find((filter) => filter.id === 'history-timeline').components, [
      'history-timeline-item',
    ]);
    ['section', 'columns-container'].forEach((id) => {
      assert.ok(filters.find((filter) => filter.id === id).components.includes('history-timeline'));
    });
  });

  it('uses the approved field names and collapsible milestone fields', () => {
    const models = readJson('component-models.json');
    const parent = models.find((model) => model.id === 'history-timeline');
    const item = models.find((model) => model.id === 'history-timeline-item');
    const field = (model, name) => model.fields.find((entry) => entry.name === name);
    assert.ok(field(parent, 'closingMessage'));
    assert.equal(field(parent, 'hideClosing').value, false);
    assert.ok(field(parent, 'classes_animation'));
    assert.equal(field(item, 'titleType').value, 'h3');
    assert.deepEqual(field(item, 'titleType').options.map((option) => option.value), [
      'h2', 'h3', 'h4', 'h5', 'h6',
    ]);
    assert.ok(field(item, 'imageAlt'));
  });
});
