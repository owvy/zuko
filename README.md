# @owvy/zuko

Structured [zustand](https://github.com/pmndrs/zustand) stores for React: define **state**, **computed values** and **actions** in one typed chain, and get a Provider and hooks for free.

```bash
npm install @owvy/zuko zustand
```

Peer dependencies: `react` 18 or 19, `zustand` 5. Ships ESM and CJS with types.

## Quick start

**1. Define the store**: `counterStore.ts`

```tsx
import { zStore } from '@owvy/zuko';

export const CounterStore = zStore('counter')
  .state({ count: 0 })
  .computed((get) => ({
    get double() {
      return get().count * 2;
    },
  }))
  .actions((set) => ({
    increment: () => set((state) => ({ count: state.count + 1 })),
    reset: () => set({ count: 0 }),
  }));

export const [CounterProvider, useCounter, useCounterActions] = CounterStore.createContext();
```

**2. Use it in components**: `Counter.tsx`

```tsx
import { CounterProvider, CounterStore, useCounter, useCounterActions } from './counterStore';

export function Counter() {
  const count = useCounter((state) => state.count);
  const double = useCounter((state) => state.$computed.double);
  const { increment } = useCounterActions();

  return (
    <div>
      <span data-testid="count">{count}</span> × 2 = <span>{double}</span>
      <button onClick={increment}>Increment</button>
    </div>
  );
}

export function App() {
  const store = CounterStore.useCreateStore();

  return (
    <CounterProvider store={store}>
      <Counter />
    </CounterProvider>
  );
}
```

That's it. Everything is inferred: `useCounter` knows `count` and `$computed.double`, and `useCounterActions` knows `increment` and `reset`.

## Why

Plain zustand leaves the structure up to you: one object mixing state, derived values and actions, typed by hand, plus your own context, Provider and selector hook. zuko gives every store the same shape:

- **State**: the data, with defaults.
- **Computed**: values derived from state, read from `state.$computed`.
- **Actions**: functions that update state, read from `useActions()`.

<details>
<summary>The same counter in plain zustand</summary>

```tsx
import { createContext, useContext, useState, type ReactNode } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

type State = { count: number };
type Computed = { double: number };
type Actions = { increment: () => void; reset: () => void };
type Store = State & Computed & Actions;

const createCounterStore = (init: Partial<State> = {}) =>
  createStore<Store>((set, get) => ({
    count: 0,
    ...init,
    get double() {
      return get().count * 2;
    },
    increment: () => set((state) => ({ count: state.count + 1 })),
    reset: () => set({ count: 0 }),
  }));

const CounterContext = createContext<StoreApi<Store> | null>(null);

export const CounterProvider = ({ children }: { children: ReactNode }) => {
  const [store] = useState(() => createCounterStore());
  return <CounterContext.Provider value={store}>{children}</CounterContext.Provider>;
};

export const useCounter = <T,>(selector: (state: Store) => T) => {
  const store = useContext(CounterContext);
  if (!store) throw new Error('counter: Missing Provider');
  return useStore(store, useShallow(selector));
};
```

</details>

## Guide

### State

```tsx
// Inferred from the defaults
zStore('counter').state({ count: 0 });

// Explicit type, when defaults don't tell the whole story
zStore('counter').state<{ count: number | null }>({ count: null });
```

The builder order is enforced by the types: `.state()` first, then `.computed()` (optional), then `.actions()` (optional). Each call returns a new builder, so one base can be extended in several ways without them affecting each other.

The name (`'counter'`) shows up in error messages, for example `counter: Missing Provider`.

### Computed values

Define each computed value as a **getter** and read it from `state.$computed`:

```tsx
.computed((get) => ({
  get double() {
    return get().count * 2;
  },
  get quadruple(): number {
    return this.double * 2; // `this` reaches sibling computed values
  },
}))
```

- Values are computed lazily and cached until state changes. An array or object returned by a getter keeps its identity between updates, so it is safe to select.
- `get()` returns the state the value belongs to, so subscribers see correct previous values in `prev.$computed`.
- The function passed to `.computed()` runs on every state update. Keep it cheap and put the work inside the getters.

### Actions

```tsx
.actions((set, get, context) => ({
  increment: () => set((state) => ({ count: state.count + 1 })),
  add: (amount: number) => set({ count: get().count + amount }),
  clear: () => set({ count: 0 }, true), // replace the whole state
}))
```

- `set(partial)` merges into the state. `set(fullState, true)` replaces it. Computed values and actions are always kept.
- `get()` returns the current state, including `$computed`.
- `context` is the value passed when the store is created (see [Context](#context)).
- Actions are created once per store and never change, so `useActions()` never re-renders and the functions are safe in dependency arrays.

### Reading the store in components

`createContext()` returns a Provider and two hooks bound to it. Create it **once**, next to the store, and export the results. Each call creates a separate React context.

```tsx
export const [CounterProvider, useCounter, useCounterActions] = CounterStore.createContext();
```

| Hook                   | Returns                     | Re-renders when            |
| ---------------------- | --------------------------- | -------------------------- |
| `useCounter(selector)` | whatever `selector` returns | the selected value changes |
| `useCounterActions()`  | the actions object          | never                      |

`useCounter` compares the result shallowly, so selecting several values at once is fine:

```tsx
// ✅ Re-renders only when `count` or `name` change
const { count, name } = useCounter((state) => ({ count: state.count, name: state.name }));

// ❌ Re-renders on every change
const everything = useCounter((state) => state);
```

### Creating a store

| Use                                    | When                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `useCreateStore(options?)`             | A store per component instance (a form, a modal, a list row). Created on mount. |
| `createStore(initialState?, context?)` | Outside React: an app-wide store, tests, scripts. Returns `[store, actions]`.   |

Both return a regular zustand store (`getState`, `setState`, `subscribe`) that you pass to the Provider.

#### `useCreateStore` options

| Option         | Type                      | Behaviour                                                                                  |
| -------------- | ------------------------- | ------------------------------------------------------------------------------------------ |
| `initialState` | `Partial<State>`          | Overrides the defaults. Read once on mount, except for keys listed in `reactive`.          |
| `reactive`     | `(keyof State)[]`         | Keys of `initialState` that update the store whenever their value changes.                 |
| `context`      | your `Context` type       | Passed to `.actions()`. Read once on mount. Required if the store declares a context type. |
| `subscribe`    | `(effect, store) => void` | Registers side effects on state changes. See [Effects](#effects).                          |

#### Syncing props into the store

```tsx
function Comment({ isReply, text, id }: Props) {
  const store = CommentStore.useCreateStore({
    initialState: { isReply, text, id },
    reactive: ['isReply', 'text'], // `id` is only read on mount
  });

  return <CommentProvider store={store}>…</CommentProvider>;
}
```

A reactive key updates the store when **the prop changes**, not whenever the prop and the store differ. If an action changes `text`, the new value stays until the `text` prop itself changes. Updates land before paint, so children never show the old value.

#### Context

Context passes outside values, such as an id or an API client, to your actions:

```tsx
type Context = { userId: string };

const CommentStore = zStore('comment')
  .state<{ text: string }, Context>({ text: '' })
  .actions((set, get, context) => ({
    save: () => api.saveComment(context.userId, get().text),
  }));

CommentStore.useCreateStore({ context: { userId } });
```

- Context is read once, when the store is created. For values that change, use state with `reactive`.
- Declaring a context type also requires spelling out the state type (`.state<{ text: string }, Context>`), because TypeScript can't infer one type parameter and take the other from you.

#### Effects

```tsx
CounterStore.useCreateStore({
  subscribe: (effect) => {
    effect(
      (state) => state.$computed.double,
      (next, prev) => console.log(`double: ${prev} -> ${next}`),
    );
  },
});
```

The callback runs when the selected value changes (shallow compare). Callbacks always see the latest props, and the subscription is removed on unmount. `subscribe` itself runs on every render, so only register effects in it and do nothing else.

## Testing

Test store logic without React, using `createStore()`:

```tsx
import { CounterStore } from './counterStore';

it('increments', () => {
  const [store, actions] = CounterStore.createStore({ count: 10 });

  actions.increment();

  expect(store.getState().count).toBe(11);
  expect(store.getState().$computed.double).toBe(22);
});
```

Test components by wrapping them in the **same** Provider their hooks use:

```tsx
import { fireEvent, render, screen } from '@testing-library/react';

import { Counter } from './Counter';
import { CounterProvider, CounterStore } from './counterStore';

it('renders and increments', () => {
  const [store] = CounterStore.createStore({ count: 5 });

  render(
    <CounterProvider store={store}>
      <Counter />
    </CounterProvider>,
  );

  fireEvent.click(screen.getByText('Increment'));
  expect(screen.getByTestId('count')).toHaveTextContent('6');
});
```

## API reference

### `zStore(name)`

Starts a builder. The chain:

| Step                                    | Notes                                               |
| --------------------------------------- | --------------------------------------------------- |
| `.state<State, Context>(defaults)`      | Required, first. Both type parameters are optional. |
| `.computed((get) => ({ get x() {} }))`  | Optional. Read via `state.$computed.x`.             |
| `.actions((set, get, context) => ({}))` | Optional, last. Read via `useActions()`.            |

Then, at any step:

| Method                                  | Returns                            |
| --------------------------------------- | ---------------------------------- |
| `.createContext()`                      | `[Provider, useStore, useActions]` |
| `.useCreateStore(options?)`             | store                              |
| `.createStore(initialState?, context?)` | `[store, actions]`                 |

### Types

Exported for writing helpers around a store:

| Type                                              | Description                                             |
| ------------------------------------------------- | ------------------------------------------------------- |
| `StoreState<State, Computed>`                     | What selectors receive: state plus `$computed`.         |
| `ZStoreApi<State, Computed>`                      | The store returned by `createStore` / `useCreateStore`. |
| `SetState<State, Computed>`                       | The `set` function given to actions.                    |
| `UseCreateStoreOptions<State, Computed, Context>` | Options of `useCreateStore`.                            |
| `Selector<S, T>`, `Effect<State>`                 | Selector and effect function types.                     |

### Limitations

- zustand middleware (`devtools`, `persist`, `immer`) can't be applied to zuko stores yet.

## License

MIT

## Development

```bash
npm install
npm run lint       # eslint + prettier (shared @owvy configs)
npm run typecheck  # strict TypeScript, incl. isolatedDeclarations for src
npm test           # unit and type tests
npm run build      # build dist/
npm run test:dist  # check the built package loads (ESM and CJS)
```

Releases are automated: PR titles follow [Conventional Commits](https://www.conventionalcommits.org/), and merging the release PR opened by release-please publishes to npm. See [owvy/.github](https://github.com/owvy/.github).
