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
    // table-col-5..9: Table rows of 5 to 9 columns, one cell per column as the block
    // description sheet (S.No. 18) specifies; each is allowed exactly its column count
    'xwalk/max-cells': ['error', {
      '*': 4,
      section: 12,
      'proxy-section': 12,
      'columns-container': 17,
      'table-col-5': 5,
      'table-col-6': 6,
      'table-col-7': 7,
      'table-col-8': 8,
      'table-col-9': 9,
    }],
  },
};
