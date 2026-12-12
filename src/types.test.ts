import type { StoreApi } from 'zustand';

import { zStore } from './index';

// Compile-time checks: `npm run lint:tsc` fails if these types regress.
describe('types', () => {
	it('infers state, computed and actions through the builder', () => {
		const Store = zStore('types')
			.state({ count: 0 })
			.computed((get) => ({
				get double() {
					return get().count * 2;
				},
			}))
			.actions((set, get) => ({
				increment: () => set({ count: get().count + 1 }),
				label: (prefix: string) => `${prefix}${get().$computed.double}`,
			}));

		const [store, actions] = Store.createStore({ count: 1 });

		expectTypeOf(store.getState().count).toEqualTypeOf<number>();
		expectTypeOf(store.getState().$computed.double).toEqualTypeOf<number>();
		expectTypeOf(actions.increment).toEqualTypeOf<() => void>();
		expectTypeOf(actions.label).parameters.toEqualTypeOf<[prefix: string]>();

		const [, useStore, useActions] = Store.createContext();
		expectTypeOf(useStore<number>).returns.toEqualTypeOf<number>();
		expectTypeOf(useActions).returns.toEqualTypeOf<typeof actions>();
	});

	it('enforces builder order', () => {
		const base = zStore('order').state({ count: 0 });
		const withActions = base.actions(() => ({}));

		// @ts-expect-error - `.state()` is only available on `zStore(name)`
		void base.state;
		// @ts-expect-error - `.computed()` must come before `.actions()`
		void withActions.computed;
		// @ts-expect-error - `.actions()` can only be defined once
		void withActions.actions;
		// @ts-expect-error - builder must start with `.state()`
		void zStore('no-state').createStore;

		expectTypeOf(base).not.toHaveProperty('state');
		expectTypeOf(base).toHaveProperty('computed');
		expectTypeOf(withActions).not.toHaveProperty('computed');
		expectTypeOf(withActions).not.toHaveProperty('actions');
		expectTypeOf(zStore('no-state')).not.toHaveProperty('createStore');
	});

	it('rejects unknown keys and wrong value types', () => {
		const [store] = zStore('strict').state({ count: 0 }).createStore();

		// @ts-expect-error - wrong value type
		store.setState({ count: 'one' });
		// @ts-expect-error - replace requires the full state
		store.setState({}, true);
		// Never called: hooks can't run outside a component.
		const useInvalid = () => {
			const Strict = zStore('strict').state({ count: 0 });
			// @ts-expect-error - `reactive` keys must exist on state
			Strict.useCreateStore({ reactive: ['missing'] });
		};
		void useInvalid;

		expectTypeOf(store).not.toEqualTypeOf<StoreApi<unknown>>();
	});

	it('requires context when a context type is declared', () => {
		const Store = zStore('ctx')
			.state<{ count: number }, { step: number }>({ count: 0 })
			.actions((set, get, context) => {
				expectTypeOf(context).toEqualTypeOf<{ step: number }>();
				return { increment: () => set({ count: get().count + context.step }) };
			});

		Store.createStore(null, { step: 1 });
		// @ts-expect-error - context is required
		Store.createStore();
		// @ts-expect-error - context is required
		Store.createStore(null, { wrong: true });

		const NoContext = zStore('no-ctx')
			.state({ count: 0 })
			.actions((_set, _get, context) => {
				expectTypeOf(context).toEqualTypeOf<unknown>();
				return {};
			});
		NoContext.createStore();
	});
});
