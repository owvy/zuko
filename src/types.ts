import type { ReactElement, ReactNode } from 'react';
import type { StoreApi } from 'zustand';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- `any[]` params are needed so every function type is assignable
type AnyFn = (...args: any[]) => unknown;

type Expand<T> = T extends object ? { [K in keyof T]: T[K] } : T;

/** `true` when no context type was declared via `.state<State, Context>()`. */
type NoContext<Context> = unknown extends Context ? true : false;

export type Selector<S, T> = (state: S) => T;

/** Store state as seen by selectors: your state plus `$computed`. */
export type StoreState<State, Computed> = Expand<State & { $computed: Computed }>;

/**
 * Updates state. Merges `partial` by default; with `replace: true` the state is replaced
 * (`$computed` and actions are always preserved).
 */
export interface SetState<State, Computed> {
	(partial: Partial<State> | ((state: StoreState<State, Computed>) => Partial<State>), replace?: false): void;
	(state: State | ((state: StoreState<State, Computed>) => State), replace: true): void;
}

/** Store API returned by `createStore` / `useCreateStore`. */
export type ZStoreApi<State, Computed> = Omit<StoreApi<StoreState<State, Computed>>, 'setState'> & {
	setState: SetState<State, Computed>;
};

/**
 * Builds computed values. Define each value as a getter; `get()` returns the state snapshot
 * the value is computed for, and `this` gives access to sibling computed values.
 * Values are computed lazily and cached per state snapshot.
 */
export type ComputedFn<State> = (get: () => State) => object;

/** Builds actions. `context` is whatever was passed to `createStore` / `useCreateStore`. */
export type ActionsFn<State, Computed, Context> = (
	set: SetState<State, Computed>,
	get: () => StoreState<State, Computed>,
	context: NoContext<Context> extends true ? Context | undefined : Context,
) => Record<string, AnyFn>;

/** Registers a side effect that runs when `selector`'s result changes (shallow compare). */
export type Effect<State> = <T>(selector: Selector<State, T>, callback: (next: T, prev: T) => void) => void;

export type UseCreateStoreOptions<State, Computed, Context> = {
	/** Initial values. Read once on mount unless the key is listed in `reactive`. */
	initialState?: Partial<State> | null | undefined;
	/** Keys of `initialState` that sync into the store whenever their value changes. */
	reactive?: (keyof State)[] | undefined;
	/**
	 * Register effects on state changes, e.g. `effect((s) => s.count, (next, prev) => ...)`.
	 * Re-collected on every render so callbacks always see the latest props; keep it free of side effects.
	 */
	subscribe?: ((effect: Effect<StoreState<State, Computed>>, store: ZStoreApi<State, Computed>) => void) | undefined;
} & (NoContext<Context> extends true
	? {
			/** Passed as third argument to the actions function. Read once on mount. */
			context?: Context | undefined;
		}
	: {
			/** Passed as third argument to the actions function. Read once on mount. */
			context: Context;
		});

/** Methods available at every step of the builder. */
export interface ZStoreBase<State, Computed, Actions, Context> {
	/** Create a plain store (outside React, e.g. tests). Returns `[store, actions]`. */
	createStore: (
		...args: NoContext<Context> extends true
			? [initialState?: Partial<State> | null | undefined, context?: Context | undefined]
			: [initialState: Partial<State> | null | undefined, context: Context]
	) => readonly [ZStoreApi<State, Computed>, Actions];

	/** Hook: create a store once per component instance. */
	useCreateStore: (
		...args: NoContext<Context> extends true
			? [options?: UseCreateStoreOptions<State, Computed, Context>]
			: [options: UseCreateStoreOptions<State, Computed, Context>]
	) => ZStoreApi<State, Computed>;

	/** Returns `[Provider, useStore, useActions]` bound to a React context. */
	createContext: () => readonly [
		Provider: (props: { store: ZStoreApi<State, Computed>; children?: ReactNode }) => ReactElement,
		useStore: <T>(selector: Selector<StoreState<State, Computed>, T>) => T,
		useActions: () => Actions,
	];
}

/** Builder after `.computed()`: only `.actions()` may follow. */
export type ZStoreWithComputed<State, Computed, Actions, Context> = ZStoreBase<State, Computed, Actions, Context> & {
	/** Define actions, read via `useActions()` or the second item of `createStore()`. */
	actions: <F extends ActionsFn<State, Computed, Context>>(
		fn: F,
	) => ZStoreBase<State, Computed, ReturnType<F>, Context>;
};

/** Builder after `.state()`. */
export type ZStore<State, Computed, Actions, Context> = ZStoreWithComputed<State, Computed, Actions, Context> & {
	/** Define derived values, read via `state.$computed`. */
	computed: <F extends ComputedFn<State>>(fn: F) => ZStoreWithComputed<State, ReturnType<F>, Actions, Context>;
};

/** Builder returned by `zStore(name)`: `.state()` comes first. */
export interface ZStoreInit {
	/** Define state shape and defaults. Second type param is the context type. */
	state: <S extends object, C = unknown>(state: S) => ZStore<S, object, object, C>;
}
