/*
 * Unit tests of the Panel Block configuration
 * (blocks/tcs-content/panel-block/panel-block-config.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ORIENTATION, DEFAULT_VARIANT,
  initialIndex, isActive, nextTabIndex, normalizePanelId, resolveConfig, uniqueId,
} from '../../../../blocks/tcs-content/panel-block/panel-block-config.js';

describe('resolveConfig', () => {
  it('reads Label, Panel Type and Orientation by position', () => {
    assert.deepEqual(resolveConfig(['Our services', 'accordion', 'vertical']), {
      label: 'Our services', variant: 'accordion', orientation: 'vertical',
    });
  });

  it('reads the earlier stored value "accordian" as accordion', () => {
    assert.equal(resolveConfig(['', 'accordian', 'horizontal']).variant, 'accordion');
    assert.equal(resolveConfig(['Accordian']).variant, 'accordion');
  });

  it('ignores names of built-in object properties', () => {
    const config = resolveConfig(['Label', 'constructor', 'toString']);
    assert.equal(config.variant, 'tabs');
    assert.equal(config.orientation, 'horizontal');
  });

  it('keeps an empty Label', () => {
    assert.deepEqual(resolveConfig(['', 'tabs', 'horizontal']), {
      label: '', variant: 'tabs', orientation: 'horizontal',
    });
  });

  it('defaults to Tabs, Horizontal and no label', () => {
    assert.deepEqual(resolveConfig(), {
      label: '', variant: DEFAULT_VARIANT, orientation: DEFAULT_ORIENTATION,
    });
    assert.equal(DEFAULT_VARIANT, 'tabs');
    assert.equal(DEFAULT_ORIENTATION, 'horizontal');
  });

  it('falls back to the defaults for unknown values', () => {
    const config = resolveConfig(['Label', 'carousel', 'diagonal']);
    assert.equal(config.variant, 'tabs');
    assert.equal(config.orientation, 'horizontal');
  });

  it('is case-insensitive and trims', () => {
    const config = resolveConfig([' Label ', ' Accordion ', 'VERTICAL ']);
    assert.deepEqual(config, { label: 'Label', variant: 'accordion', orientation: 'vertical' });
  });

  it('recognises values when rows are missing', () => {
    assert.deepEqual(resolveConfig(['accordion']), { label: '', variant: 'accordion', orientation: 'horizontal' });
    assert.deepEqual(resolveConfig(['Alpha']), { label: 'Alpha', variant: 'tabs', orientation: 'horizontal' });
    assert.deepEqual(resolveConfig(['Alpha', 'vertical']), { label: 'Alpha', variant: 'tabs', orientation: 'vertical' });
  });
});

describe('isActive', () => {
  it('is true only for "true"', () => {
    assert.equal(isActive('true'), true);
    assert.equal(isActive(' TRUE '), true);
    assert.equal(isActive('false'), false);
    assert.equal(isActive(''), false);
    assert.equal(isActive(undefined), false);
    assert.equal(isActive('yes'), false);
  });
});

describe('normalizePanelId', () => {
  it('accepts the field rule, with or without #', () => {
    assert.equal(normalizePanelId('overview'), 'overview');
    assert.equal(normalizePanelId('#q3'), 'q3');
    assert.equal(normalizePanelId(' 2026-results '), '2026-results');
  });

  it('rejects empty and invalid values', () => {
    assert.equal(normalizePanelId(''), '');
    assert.equal(normalizePanelId(undefined), '');
    assert.equal(normalizePanelId('#'), '');
    assert.equal(normalizePanelId('Our Services'), '');
    assert.equal(normalizePanelId('-start'), '');
    assert.equal(normalizePanelId('a"><script>'), '');
  });
});

describe('uniqueId', () => {
  it('keeps a free ID', () => {
    assert.equal(uniqueId('overview', () => false), 'overview');
  });

  it('adds the first free suffix', () => {
    const taken = new Set(['overview', 'overview-2']);
    assert.equal(uniqueId('overview', (id) => taken.has(id)), 'overview-3');
  });
});

describe('initialIndex', () => {
  const items = [
    { id: 'a', active: false },
    { id: 'b', active: true },
    { id: 'c', active: true },
  ];

  it('prefers the item named by the URL hash', () => {
    assert.equal(initialIndex(items, 'c'), 2);
  });

  it('else the first active item', () => {
    assert.equal(initialIndex(items), 1);
    assert.equal(initialIndex(items, 'unknown'), 1);
  });

  it('else the first item, and -1 without items', () => {
    assert.equal(initialIndex([{ id: 'a', active: false }, { id: 'b', active: false }]), 0);
    assert.equal(initialIndex([]), -1);
  });
});

describe('nextTabIndex', () => {
  it('horizontal: Left/Right wrap, Up/Down ignored', () => {
    assert.equal(nextTabIndex('ArrowRight', 0, 4, 'horizontal'), 1);
    assert.equal(nextTabIndex('ArrowRight', 3, 4, 'horizontal'), 0);
    assert.equal(nextTabIndex('ArrowLeft', 0, 4, 'horizontal'), 3);
    assert.equal(nextTabIndex('ArrowDown', 0, 4, 'horizontal'), -1);
  });

  it('vertical: Up/Down wrap, Left/Right ignored', () => {
    assert.equal(nextTabIndex('ArrowDown', 2, 3, 'vertical'), 0);
    assert.equal(nextTabIndex('ArrowUp', 0, 3, 'vertical'), 2);
    assert.equal(nextTabIndex('ArrowRight', 0, 3, 'vertical'), -1);
  });

  it('Home and End, other keys and no tabs', () => {
    assert.equal(nextTabIndex('Home', 2, 4, 'horizontal'), 0);
    assert.equal(nextTabIndex('End', 0, 4, 'vertical'), 3);
    assert.equal(nextTabIndex('Enter', 0, 4, 'horizontal'), -1);
    assert.equal(nextTabIndex('ArrowRight', 0, 0, 'horizontal'), -1);
  });
});
