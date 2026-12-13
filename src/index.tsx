import {
	createContext as createReactContext,
	type ReactNode,
	useContext,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';
import { createStore as createZustandStore, type StoreApi, useStore as useZustandStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { shallow } from 'zustand/shallow';

import type { ZStore, ZStoreInit } from './types';

export type * from './types';

/* eslint-disable @typescript-eslint/no-explicit-any -- internal state is untyped; public types live in ./types */
interface AnyState {
	$actions?: object | undefined;
	$computed?: object | undefined;
	[key: string]: unknown;
}
type AnyStore = StoreApi<AnyState>;
type AnyComputedFn = (get: () => AnyState) => object;
type AnyActionsFn = (set: AnyStore['setState'], get: () => AnyState, context: unknown) => object;
interface EffectEntry {
	selector: (state: AnyState) => unknown;
	callback: (next: any, prev: any) => void;
}

interface Config {
	state: object;
	computed?: AnyComputedFn;
	actions?: AnyActionsFn;
}

const EMPTY = Object.freeze({});

// useLayoutEffect warns during SSR; fall back to useEffect there.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Evaluate the computed definition against one state snapshot. Getters are lazy and cached,
 * so a value is computed at most once per snapshot and keeps a stable identity until state changes.
 */
function deriveComputed(computed: AnyComputedFn | undefined, state: AnyState): object {
	if (!computed) {
		return EMPTY;
	}

	const definition = computed(() => state);
	const result: Record<string, unknown> = {};

	const descriptors = Object.entries(Object.getOwnPropertyDescriptors(definition));
	for (const [key, descriptor] of descriptors) {
		// eslint-disable-next-line @typescript-eslint/unbound-method -- invoked below with .call(result), so `this` is bound
		const getter = descriptor.get;
		if (!getter) {
			Object.defineProperty(result, key, { enumerable: true, value: descriptor.value });
			continue;
		}

		let cached: { value: unknown } | undefined;
		Object.defineProperty(result, key, {
			enumerable: true,
			get: (): unknown => {
				cached ??= { value: getter.call(result) as unknown };
				return cached.value;
			},
		});
	}

	return Object.freeze(result);
}

function build(name: string, config: Config): ZStore<any, any, any, any> {
	interface Options {
		initialState?: AnyState | null;
		context?: unknown;
		reactive?: string[];
		subscribe?: (
			effect: (...entry: [EffectEntry['selector'], EffectEntry['callback']]) => void,
			store: AnyStore,
		) => void;
	}
	function createStore(initialState?: AnyState | null, context?: unknown) {
		const store = createZustandStore<AnyState>()((rawSet, get, api) => {
			// Every update (actions, store.setState, reactive sync) goes through here so `$computed`
			// is rebuilt for the new snapshot and `$actions`/`$computed` survive `replace`.
			const set: AnyStore['setState'] = (partial, replace) => {
				rawSet((prev) => {
					const patch = typeof partial === 'function' ? partial(prev) : partial;
					if (Object.is(patch, prev)) {
						return prev;
					}

					const next: AnyState = { ...(replace !== true && prev), ...patch, $actions: prev.$actions };
					next.$computed = deriveComputed(config.computed, next);
					return next;
				}, true);
			};
			api.setState = set;

			const state: AnyState = {
				...config.state,
				...initialState,
				$actions: Object.freeze(config.actions?.(set, get, context) ?? {}),
			};
			state.$computed = deriveComputed(config.computed, state);
			return state;
		});

		return [store, store.getState().$actions] as const;
	}

	function useCreateStore({ initialState, context, reactive, subscribe }: Options = {}) {
		const [store] = useState(() => createStore(initialState, context)[0]);

		// Sync `reactive` keys into the store when their *prop* value changes. Comparing against the
		// previous prop (not the store) keeps local updates from actions intact across re-renders.
		// Layout effect: children never paint the stale value.
		const previousRef = useRef(initialState);
		useIsomorphicLayoutEffect(() => {
			const before = previousRef.current;
			previousRef.current = initialState;
			if (!reactive || !initialState) {
				return;
			}

			const updates: AnyState = {};
			for (const key of reactive) {
				if (!shallow(initialState[key], before?.[key])) {
					updates[key] = initialState[key];
				}
			}
			if (Object.keys(updates).length > 0) {
				store.setState(updates);
			}
		});

		// Collect effects from the latest `subscribe` each render so callbacks never go stale,
		// while the store subscription itself is created once.
		const effectsRef = useRef<EffectEntry[]>([]);
		useIsomorphicLayoutEffect(() => {
			const collected: EffectEntry[] = [];
			subscribe?.((selector, callback) => {
				collected.push({ selector, callback });
			}, store);
			effectsRef.current = collected;
		});

		useEffect(
			() =>
				store.subscribe((state, prev) => {
					for (const { selector, callback } of effectsRef.current) {
						const next = selector(state);
						const before = selector(prev);
						if (!shallow(next, before)) {
							callback(next, before);
						}
					}
				}),
			[store],
		);

		return store;
	}

	function createContext() {
		const Context = createReactContext<AnyStore | null>(null);

		function useStoreApi() {
			const store = useContext(Context);
			if (!store) {
				throw new Error(`${name}: Missing Provider`);
			}
			return store;
		}

		const Provider = ({ store, children }: { store: AnyStore; children?: ReactNode }) => (
			<Context.Provider value={store}>{children}</Context.Provider>
		);
		// useShallow: primitives compare by ===, objects/arrays shallowly (avoids re-renders and v5 render loops).
		const useStore = <T,>(selector: (state: AnyState) => T): T => useZustandStore(useStoreApi(), useShallow(selector));
		// Actions are frozen at creation, so no subscription needed.
		const useActions = () => useStoreApi().getState().$actions;

		return [Provider, useStore, useActions] as const;
	}

	// eslint-disable-next-line @typescript-eslint/consistent-type-assertions, @typescript-eslint/no-unsafe-type-assertion -- the one place untyped internals are exposed through the typed public API in ./types
	return {
		computed: (computed: AnyComputedFn) => build(name, { ...config, computed }),
		actions: (actions: AnyActionsFn) => build(name, { ...config, actions }),
		createStore,
		useCreateStore,
		createContext,
	} as ZStore<any, any, any, any>;
}
/* eslint-enable @typescript-eslint/no-explicit-any -- end of untyped internals */

/** Start a structured zustand store: `zStore(name).state(...).computed(...).actions(...)`. */
export const zStore = (name: string): ZStoreInit => ({
	state: (state) => build(name, { state }),
});
