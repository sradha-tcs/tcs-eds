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
    // list-item: the List Item of the List block (blocks/tcs-content/list); its fields
    // are the ones agreed in the List dialog workbook (29 cells), approved allowance
    'xwalk/max-cells': ['error', {
      '*': 4, section: 12, 'proxy-section': 12, 'columns-container': 17, 'list-item': 29,
    }],
  },
};
