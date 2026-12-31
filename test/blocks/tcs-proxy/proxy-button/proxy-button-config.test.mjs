import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULTS, iconOf, isUnderlined, linkClasses, normalizeConfig, normalizeHref, opensInModal,
  settingOf,
} from '../../../../blocks/tcs-proxy/proxy-button/proxy-button-config.js';

const readJson = (path) => JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8'));
const ORIGIN = 'https://main--tcs-eds--sradha-tcs.aem.page';

describe('Proxy Button model', () => {
  it('matches the spreadsheet fields and options', () => {
    const model = readJson('blocks/tcs-proxy/proxy-button/proxy-button.model.json');
    assert.equal(model.definitions[0].id, 'proxy-button');
    // a key-value block: Adobe's button resource would drop every TCS field
    const { page } = model.definitions[0].plugins.xwalk;
    assert.equal(page.resourceType, 'core/franklin/components/block/v1/block');
    assert.equal(page.template.name, 'Proxy Button');
    assert.equal(page.template.model, 'proxy-button');
    assert.equal(page.template['key-value'], true);
    const { fields } = model.models.find((entry) => entry.id === 'proxy-button');
    assert.deepEqual(fields.filter((entry) => entry.name).map((entry) => entry.name), [
      'contentTab', 'link', 'linkLabel', 'linkTooltip', 'linkTarget', 'styleTab', 'linkView',
      'linkStyle', 'linkIcon', 'linkAlignment', 'textDecoration',
      'classes_motionSpeed', 'classes_animationTrigger',
    ]);
    const field = (name) => fields.find((entry) => entry.name === name);
    assert.equal(field('linkTarget').value, 'default');
    assert.deepEqual(field('linkTarget').options.map((option) => option.value), ['default', 'newWindow', 'modal']);
    assert.equal(field('linkView').value, 'button');
    assert.equal(field('linkStyle').value, 'primary');
    assert.equal(field('linkIcon').value, 'arrow-right');
    assert.equal(field('linkAlignment').value, 'left');
    assert.equal(field('textDecoration').value, 'none');
    // a standalone TCS block: own fields (Adobe's button property names), the sheet's help texts
    assert.ok(!JSON.stringify(model).includes('models/_button.json'), 'references Adobe\'s button file');
    assert.equal(field('link').component, 'aem-content');
    assert.equal(field('link').description, 'An AEM page, an asset or a URL.');
    assert.equal(field('linkLabel').label, 'Text');
    assert.equal(field('linkLabel').description, 'The label of the button (the accessible name of an icon button).');
    assert.equal(field('linkTooltip').label, 'Title');
    assert.equal(field('linkTooltip').description, 'Optional tooltip (most buttons need none).');
    // not linkText / linkTitle: AEM folds those into the link and drops them when the
    // link isn't a page, an asset or an https:// address (for example www.google.com)
    const collapsing = /(Text|Title|Type|Alt|MimeType)$/;
    assert.deepEqual(fields.filter((entry) => collapsing.test(entry.name || '')).map((entry) => entry.name), []);
    // tabs as in the spreadsheet: Content, Style, then Additional properties
    assert.deepEqual(fields.filter((entry) => entry.component === 'tab').map((entry) => entry.label), ['Content', 'Style']);
    assert.equal(fields[0].name, 'contentTab');
  });

  it('has the whole Additional properties tab, with Motion Speed and Animation Trigger after Animation type', () => {
    const model = readJson('blocks/tcs-proxy/proxy-button/proxy-button.model.json');
    const { fields } = model.models.find((entry) => entry.id === 'proxy-button');
    const shared = readJson('models/_additional-properties.json').fields.map((entry) => entry.name);
    const order = fields.map((entry) => entry.name || entry['...']?.split('/').pop());
    const start = order.indexOf('additional-properties');
    const expected = [...shared];
    expected.splice(shared.indexOf('classes_animation') + 1, 0, 'classes_motionSpeed', 'classes_animationTrigger');
    // fails when the shared tab gains a field Proxy Button doesn't reference yet
    assert.deepEqual(order.slice(start), expected);
    const field = (name) => fields.find((entry) => entry.name === name);
    const shownWithAnimation = { '!==': [{ var: 'classes_animation' }, 'animate-none'] };
    assert.deepEqual(field('classes_motionSpeed').options.map((option) => option.value), ['', 'motion-fast', 'motion-slow']);
    assert.equal(field('classes_motionSpeed').value, '');
    assert.deepEqual(field('classes_motionSpeed').condition, shownWithAnimation);
    assert.deepEqual(field('classes_animationTrigger').options.map((option) => option.value), ['', 'motion-on-load']);
    assert.equal(field('classes_animationTrigger').value, '');
    assert.deepEqual(field('classes_animationTrigger').condition, shownWithAnimation);
  });

  it('offers Proxy Button instead of CTA Button in governed containers', () => {
    const governance = readJson('blocks/tcs-proxy/shared/component-governance.json');
    ['section', 'columns-container'].forEach((id) => {
      assert.ok(governance.containers[id].components.includes('proxy-button'), id);
      assert.ok(!governance.containers[id].components.includes('cta-button'), id);
    });
  });
});

describe('Proxy Button settings', () => {
  it('normalizes defaults and spreadsheet options', () => {
    assert.deepEqual(normalizeConfig({}), { config: { ...DEFAULTS }, warnings: [] });
    assert.equal(normalizeConfig({ linkTarget: 'New Window' }).config.linkTarget, 'newWindow');
    assert.equal(normalizeConfig({ linkView: 'Icon' }).config.linkView, 'icon');
    assert.equal(normalizeConfig({ textDecoration: 'Underline' }).config.textDecoration, 'underline');
  });

  it('maps spreadsheet row names', () => {
    assert.equal(settingOf('linkLabel'), 'linkText');
    assert.equal(settingOf('linkTooltip'), 'linkTitle');
    assert.equal(settingOf('linkText'), 'linkText');
    assert.equal(settingOf('Button Type'), 'linkTarget');
    assert.equal(settingOf('linkType'), 'linkTarget');
    assert.equal(settingOf('linkTarget'), 'linkTarget');
    assert.equal(settingOf('Link View'), 'linkView');
    assert.equal(settingOf('Text Decoration'), 'textDecoration');
  });

  it('creates view classes and icons', () => {
    assert.deepEqual(linkClasses({ linkView: 'button', linkStyle: 'secondary' }), ['button', 'secondary']);
    assert.deepEqual(linkClasses({ linkView: 'icon', linkStyle: 'tertiary' }), ['button', 'tertiary', 'proxy-button-icon-only']);
    assert.deepEqual(linkClasses({ linkView: 'link', linkStyle: 'primary' }), ['proxy-button-link']);
    assert.equal(iconOf({ linkView: 'button', linkIcon: 'search' }), 'arrow-right');
    assert.equal(iconOf({ linkView: 'icon', linkIcon: 'search' }), 'search');
    assert.equal(iconOf({ linkView: 'link', linkIcon: 'search' }), 'chevron-right');
  });

  it('handles underline and modal options', () => {
    assert.equal(isUnderlined({ textDecoration: 'underline' }), true);
    assert.equal(isUnderlined({ textDecoration: 'none' }), false);
    assert.equal(opensInModal('/en/modal/contact', ORIGIN), true);
    assert.equal(opensInModal('https://www.example.com/', ORIGIN), false);
  });
});

describe('Proxy Button link address', () => {
  it('adds https:// to a web address typed without it', () => {
    assert.equal(normalizeHref('www.google.com'), 'https://www.google.com');
    assert.equal(normalizeHref(' google.com '), 'https://google.com');
    assert.equal(normalizeHref('www.tcs.com/en/about?x=1#top'), 'https://www.tcs.com/en/about?x=1#top');
    assert.equal(normalizeHref('sub.example.co.uk:8080/path'), 'https://sub.example.co.uk:8080/path');
  });

  it('keeps addresses with a scheme, paths of this site and file names', () => {
    assert.equal(normalizeHref('https://www.google.com'), 'https://www.google.com');
    assert.equal(normalizeHref('http://example.com'), 'http://example.com');
    assert.equal(normalizeHref('mailto:info@tcs.com'), 'mailto:info@tcs.com');
    assert.equal(normalizeHref('tel:+911234'), 'tel:+911234');
    assert.equal(normalizeHref('/content/tcs-eds/en/about.html'), '/content/tcs-eds/en/about.html');
    assert.equal(normalizeHref('#anchor-our-services'), '#anchor-our-services');
    assert.equal(normalizeHref('./about'), './about');
    assert.equal(normalizeHref('about.html'), 'about.html');
    assert.equal(normalizeHref('brochure.pdf'), 'brochure.pdf');
    assert.equal(normalizeHref('about'), 'about');
    assert.equal(normalizeHref(''), '');
    assert.equal(normalizeHref(undefined), '');
  });
});
