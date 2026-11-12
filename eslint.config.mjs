import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	{ ignores: ['dist', 'coverage'] },
	js.configs.recommended,
	...tseslint.configs.recommended,
	{
		files: ['src/**/*.{ts,tsx}'],
		extends: [reactHooks.configs.flat.recommended],
	},
	{
		// Tests count renders by mutating module-level counters on purpose.
		files: ['src/**/*.test.{ts,tsx}'],
		rules: { 'react-hooks/immutability': 'off' },
	},
	{
		files: ['scripts/**', '*.{js,mjs,cjs,ts}'],
		languageOptions: { globals: globals.node },
	},
	{
		files: ['**/*.cjs'],
		rules: { '@typescript-eslint/no-require-imports': 'off' },
	},
);
