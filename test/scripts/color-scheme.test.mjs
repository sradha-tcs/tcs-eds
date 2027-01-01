/*
 * Unit tests of the page colour scheme logic (scripts/color-scheme.js).
 * Run: node --test test/
 * The rendered result (attribute on <html>, dark sections and blocks) is
 * checked on the preview.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_SCHEMES, COLOR_SCHEME_ATTRIBUTE, DARK_MODE_METADATA, DEFAULT_COLOR_SCHEME,
  applyColorScheme, getColorScheme, resolveColorScheme, toggleColorScheme,
} from '../../scripts/color-scheme.js';

/** Minimal stand-in for <html>: only the attribute methods the module uses */
function createRoot(initial) {
  const attributes = new Map(initial === undefined ? [] : [['data-color-scheme', initial]]);
  return {
    attributes,
    getAttribute: (name) => (attributes.has(name) ? attributes.get(name) : null),
    setAttribute: (name, value) => attributes.set(name, value),
  };
}

describe('contract', () => {
  it('Light is the default scheme', () => {
    assert.equal(DEFAULT_COLOR_SCHEME, 'light');
  });

  it('the supported schemes are light and dark only', () => {
    assert.deepEqual(Object.values(COLOR_SCHEMES), ['light', 'dark']);
  });

  it('reads the darkmode metadata and writes data-color-scheme (names used by the model and CSS)', () => {
    assert.equal(DARK_MODE_METADATA, 'darkmode');
    assert.equal(COLOR_SCHEME_ATTRIBUTE, 'data-color-scheme');
  });
});

describe('resolveColorScheme', () => {
  it('Dark Mode on ("true") is Dark', () => {
    assert.equal(resolveColorScheme('true'), 'dark');
  });

  it('tolerates case and surrounding spaces', () => {
    ['TRUE', 'True', ' true ', 'true\n'].forEach((value) => {
      assert.equal(resolveColorScheme(value), 'dark', `value: ${JSON.stringify(value)}`);
    });
  });

  it('Dark Mode off ("false") is Light', () => {
    assert.equal(resolveColorScheme('false'), 'light');
  });

  it('a page without the property (existing pages) is Light', () => {
    assert.equal(resolveColorScheme(''), 'light');
    assert.equal(resolveColorScheme(null), 'light');
    assert.equal(resolveColorScheme(undefined), 'light');
  });

  it('any unexpected value is Light', () => {
    ['dark', 'yes', 'on', '1', 'truex', 1, {}].forEach((value) => {
      assert.equal(resolveColorScheme(value), 'light', `value: ${JSON.stringify(value)}`);
    });
  });
});

describe('applyColorScheme', () => {
  it('sets the scheme on the given root element', () => {
    const root = createRoot();
    applyColorScheme('dark', root);
    assert.equal(root.attributes.get('data-color-scheme'), 'dark');
    applyColorScheme('light', root);
    assert.equal(root.attributes.get('data-color-scheme'), 'light');
  });
});

describe('getColorScheme', () => {
  it('reads the scheme the page is shown in', () => {
    assert.equal(getColorScheme(createRoot('dark')), 'dark');
    assert.equal(getColorScheme(createRoot('light')), 'light');
  });

  it('no attribute or an unexpected value is Light, as in the CSS', () => {
    [undefined, '', 'DARK', 'auto', 'true'].forEach((value) => {
      assert.equal(getColorScheme(createRoot(value)), 'light', `value: ${JSON.stringify(value)}`);
    });
  });
});

describe('toggleColorScheme (header switch)', () => {
  it('Light becomes Dark and Dark becomes Light', () => {
    const root = createRoot('light');
    assert.equal(toggleColorScheme(root), 'dark');
    assert.equal(root.attributes.get('data-color-scheme'), 'dark');
    assert.equal(toggleColorScheme(root), 'light');
    assert.equal(root.attributes.get('data-color-scheme'), 'light');
  });

  it('starts from Light when the attribute is missing', () => {
    const root = createRoot();
    assert.equal(toggleColorScheme(root), 'dark');
  });
});
