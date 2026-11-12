import { defineConfig } from 'tsup';

export default defineConfig({
	format: ['esm', 'cjs'],
	dts: true,
	target: 'es2020',
	sourcemap: true,
	clean: true,
	entry: ['src/index.tsx'],
	external: ['react', 'zustand'],
});
