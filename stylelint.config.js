/** Raw colors are only allowed in src/styles/tokens.css — use the variables everywhere else. */
export default {
  extends: ['stylelint-config-standard'],
  rules: {
    'color-no-hex': true,
    'color-named': 'never',
    'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch'],
    // Vite resolves plain string imports, including `layer(...)`.
    'import-notation': 'string',
    // Blank lines group related tokens.
    'custom-property-empty-line-before': null,
    // Font family names keep their real casing.
    'value-keyword-case': ['lower', { ignoreProperties: ['/^--font-/'] }],
  },
  overrides: [
    {
      files: ['src/styles/tokens.css'],
      rules: { 'color-no-hex': null, 'color-named': null, 'function-disallowed-list': null },
    },
    {
      // CSS Modules are referenced from JS as styles.camelCase.
      files: ['**/*.module.css'],
      rules: {
        'selector-class-pattern': [
          '^[a-z][a-zA-Z0-9]*$',
          { message: (s) => `Use camelCase for CSS Module classes ("${s}")` },
        ],
      },
    },
  ],
};
