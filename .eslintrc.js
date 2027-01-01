module.exports = {
  root: true,
  extends: [
    'airbnb-base',
    'plugin:json/recommended',
    'plugin:xwalk/recommended',
  ],
  env: {
    browser: true,
  },
  parser: '@babel/eslint-parser',
  parserOptions: {
    allowImportExportEverywhere: true,
    sourceType: 'module',
    requireConfigFile: false,
  },
  rules: {
    'import/extensions': ['error', { js: 'always' }], // require js file extensions in imports
    'linebreak-style': ['error', 'unix'], // enforce unix linebreaks
    'no-param-reassign': [2, { props: false }], // allow modifying properties of param
    // section properties render as key/value section metadata rows, not block cells
    // (proxy-section: the TCS Proxy Section dialog, blocks/tcs-proxy/proxy-section;
    // columns-container: the Columns Container section, the Proxy Section fields + Layout)
    // AEM Forms models (blocks/tcs-content/form, the Adaptive Form and its field components)
    // are not block tables: a form is delivered as its own JSON, so their fields are not cells.
    // The limits are the forms models' field counts (as in adobe-rnd/aem-boilerplate-forms).
    'xwalk/max-cells': ['error', {
      '*': 4,
      section: 12,
      'proxy-section': 12,
      'columns-container': 17,
      form: 9,
      checkbox: 20,
      'checkbox-group': 21,
      'contact-card': 6,
      'date-input': 22,
      'date-range': 21,
      'drop-down': 22,
      email: 24, // + Autocomplete (site)
      'file-input': 21,
      'form-accordion': 12,
      'form-button': 11,
      'form-fragment': 17,
      'form-image': 7,
      'form-modal': 12,
      'form-reset-button': 8,
      'form-submit-button': 8,
      'multiline-input': 24,
      'number-input': 23,
      panel: 18,
      password: 21,
      'plain-text': 5,
      'radio-group': 21,
      range: 20,
      rating: 19,
      'saved-entries': 14,
      score: 21,
      'telephone-input': 22, // + Autocomplete (site)
      'text-input': 25, // + Autocomplete (site)
      tnc: 13,
      wizard: 12,
    }],
    // Off for the AEM Forms models, as in the forms boilerplate: Adobe's forms field
    // "hideTitle" (Basic tab) ends in a collapsing suffix but is a form property, not a cell.
    // The rule has no per-model option; it only checks component-models.json.
    'xwalk/no-orphan-collapsible-fields': 'off',
  },
};
