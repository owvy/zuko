# @owvy/zuko — Structured Zustand Stores

A utility that brings structure to your [Zustand](https://github.com/pmndrs/zustand) stores by clearly separating state, computed values, and actions.

## Comparison: With vs. Without zuko

<table>
<tr>
<th style="width:50%">With zuko</th>
<th style="width:50%">Without zuko (Pure Zustand)</th>
</tr>
<tr valign="top">
<td>

```tsx
import { zStore } from '@owvy/zuko';

const MyStore = zStore('my-store')
  .state({ count: 0 })
  .computed((get) => ({
    get doubleCount() {
      return get().count * 2;
    },
  }))
  .actions((set) => ({
    increment: () => set((state) => ({ count: state.count + 1 })),
  }));

const [Provider, useData, useActions] = MyStore.createContext();

const MyProvider = ({ children }: { children: ReactNode }) => {
  const store = MyStore.useCreateStore();
  return <Provider store={store}>{children}</Provider>;
};
```

</td>
<td>

```tsx
type State = { count: number };
type Computed = { doubleCount: number };
type Actions = { increment: () => void };
type Store = State & Computed & Actions;

const createMyStore = (init: Partial<State> = {}) =>
  createStore<Store>((set, get) => ({
    count: 0,
    ...init,
    get doubleCount() {
      return get().count * 2;
    },
    increment: () => set((state) => ({ count: state.count + 1 })),
  }));

const Context = React.createContext<StoreApi<Store> | null>(null);

const MyProvider = ({ children }: { children: ReactNode }) => {
  const store = React.useState(() => createMyStore())[0];
  return <Context.Provider value={store}>{children}</Context.Provider>;
};

const useMyStore = <T>(selector: (store: Store) => T) => {
  const store = useContext(Context);
  if (!store) throw new Error('Store not found');
  return useStore(store, selector);
};
```

</td>
</tr>
</table>

## 📦 Installation

The package is not published to npm. Install it from GitHub (it builds on install):

```bash
npm install github:owvy/zuko
```

Peer dependencies: `react` 18/19 and `zustand` 5.

## Why?

zuko provides a structured approach to Zustand stores by separating:

- **State**: Core values
- **Computed**: Derived values
- **Actions**: State update methods

This separation makes code more maintainable as your application grows.

## API Reference

### Creating a Store

```tsx
// Basic store
zStore('my-store').state({ count: 0 });

// With custom types
zStore('my-store').state<{ count: null | number }>({ count: 0 });

// With context
type Context = { multiplier: number };

zStore('my-store').state<{ count: number }, Context>({ count: 0 });
```

Call order is enforced by the types: `.state()` first, then optionally `.computed()`, then optionally `.actions()`.

### useCreateStore Options

`useCreateStore` accepts an options object:

```tsx
const store = Store.useCreateStore({
  initialState: { count: 5 },
  context: { userId: '123' },
  subscribe: (effect) => {
    effect(
      (state) => state.count,
      (newVal) => console.log('Count:', newVal),
    );
  },
});
```

All options are optional, except `context` when the store declares a context type:

```tsx
const store = Store.useCreateStore(); // Works too
```

#### Reactive State Sync

By default, `useCreateStore` initializes once and ignores subsequent `initialState` changes. Enable reactive sync for specific keys with the `reactive` option:

```tsx
function MyComponent({ isReply, count, staticId }: Props) {
  const store = Store.useCreateStore({
    initialState: { isReply, count, staticId },
    reactive: ['isReply', 'count'], // Only these sync on prop change
  });

  // Store syncs when isReply or count props change
  // staticId stays static after initialization
  return <Provider store={store}>...</Provider>;
}
```

A key syncs when its **prop value changes** (shallow compare against the previous render), not whenever it differs from the store. Local updates made by actions are kept until the prop itself changes. Syncing happens before paint, so children never show the stale value.

**Benefits:**

- No manual `useEffect` sync needed
- Explicit: specify which keys sync
- Type-safe: validated by TypeScript

#### Context

`context` is read once, when the store is created. Changing it later has no effect; put values that change into state (for example with `reactive`).

#### Subscribe

`subscribe` is re-run on every render to collect effects, so callbacks always see the latest props, while the store subscription itself is created once and removed on unmount. Keep `subscribe` free of side effects: only register effects in it. Effects can select computed values:

```tsx
Store.useCreateStore({
  subscribe: (effect) => {
    effect(
      (state) => state.$computed.doubleCount,
      (next, prev) => console.log(prev, '->', next),
    );
  },
});
```

### Computed Values

Computed values are accessed via `state.$computed` and automatically update when dependencies change.

```tsx
const Store = zStore('example')
  .state({ count: 0 })
  .computed((get) => ({
    get doubleCount() {
      return get().count * 2;
    },
  }));
```

> [!NOTE]
> Computed values must be defined as getters (using the `get` keyword).

How computed values behave:

- `get()` returns the state snapshot the value is computed for, so `prev.$computed` in a subscriber holds the previous values.
- Values are computed lazily and cached per state snapshot: an array or object returned by a getter keeps the same identity until state changes.
- Reference sibling computed values with `this`: `get quadruple(): number { return this.doubleCount * 2; }`.
- The computed function runs on every state update, so keep it cheap and pure. Put heavy work inside the getters.

### Actions

Actions are functions that modify state and are accessed via `useActions()`.

`set` merges by default. `set(fullState, true)` replaces the state; computed values and actions are always kept.

```tsx
const Store = zStore('example')
  .state({ count: 0 })
  .computed((get) => ({
    get doubleCount() {
      return get().count * 2;
    },
  }))
  .actions((set, get, context) => ({
    increment: () => set((state) => ({ count: state.count + 1 })),
  }));
```

### Using in Components

After creating your store, use it in components:

```tsx
// Create context hooks
const [Provider, useStore, useActions] = Store.createContext();

function Counter() {
  // Access state and computed values
  const count = useStore((state) => state.count);
  const doubleCount = useStore((state) => state.$computed.doubleCount);

  // Access actions
  const { increment } = useActions();

  return (
    <div>
      <p>Count: {count}</p>
      <p>Double Count: {doubleCount}</p>
      <button onClick={increment}>Increment</button>
    </div>
  );
}

// Provide the store to your component tree
function App() {
  const store = Store.useCreateStore();
  return (
    <Provider store={store}>
      <Counter />
    </Provider>
  );
}
```

### Store Methods

| Method                                  | Returns                            | Notes                                                              |
| --------------------------------------- | ---------------------------------- | ------------------------------------------------------------------ |
| `.state<State, Context>(defaults)`      | builder                            | Must come first. `Context` type is optional.                       |
| `.computed((get) => ({ get x() {} }))`  | builder                            | Read via `state.$computed.x`. Use getters.                         |
| `.actions((set, get, context) => ({}))` | builder                            | Read via `useActions()`. Must come last.                           |
| `.createContext()`                      | `[Provider, useStore, useActions]` | `<Provider store={store}>`. `useStore` compares shallowly.         |
| `.useCreateStore(options?)`             | store                              | Hook. Options: `initialState`, `context`, `reactive`, `subscribe`. |
| `.createStore(initialState?, context?)` | `[store, actions]`                 | Plain store, for tests or non-React code.                          |

Each builder call returns a new builder, so a base store can be safely extended in several ways.

## Best Practices

- **Select only what you need**: Pick specific properties your component uses instead of selecting the entire state. `useStore` uses shallow comparison to optimize object/array selectors, preventing unnecessary re-renders.

  ```tsx
  // ✅ Good - select only what's needed
  const { count, name } = useStore((state) => ({
    count: state.count,
    name: state.name,
  }));

  // ❌ Avoid - selecting entire state
  const data = useStore((state) => state);
  ```

- Create custom hooks with `useStore` for reusable selectors
- `useActions()` returns a static reference - no dependency array needed
- Keep related state, computed values, and actions together
- Encapsulate business logic in actions, keep components focused on presentation
  - Better separation of concerns
  - More testable logic
  - Easier maintenance

## Testing

Use `createStore()` to instantiate a store in tests:

```tsx
import { CounterStore } from './counterStore';

describe('Counter Store', () => {
  it('should increment count', () => {
    const [store, actions] = CounterStore.createStore();

    expect(store.getState().count).toBe(0);
    actions.increment();
    expect(store.getState().count).toBe(1);
    expect(store.getState().$computed.doubleCount).toBe(2);
  });

  it('should initialize with custom state', () => {
    const [store] = CounterStore.createStore({ count: 10 });
    expect(store.getState().count).toBe(10);
    expect(store.getState().$computed.doubleCount).toBe(20);
  });
});
```

### Testing React Components

Provide a test store instance to React components:

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { Counter } from './Counter';
// Use the same Provider the component's hooks are bound to: every
// `createContext()` call creates a separate React context.
import { CounterStore, Provider } from './counterStore';

it('should render and update when incremented', () => {
  const [store] = CounterStore.createStore();

  render(
    <Provider store={store}>
      <Counter />
    </Provider>,
  );

  expect(screen.getByTestId('count').textContent).toBe('0');
  fireEvent.click(screen.getByText('Increment'));
  expect(screen.getByTestId('count').textContent).toBe('1');
});
```
