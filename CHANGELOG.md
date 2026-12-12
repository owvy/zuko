# Changelog

## 0.1.0

Initial release, published to npm as `@owvy/zuko`.

- Builder API: `zStore(name).state(...).computed(...).actions(...)`, with call order enforced by the types.
- `createStore()` for plain stores and `useCreateStore()` for one store per component instance.
- `createContext()` returns `[Provider, useStore, useActions]`. `useStore` compares shallowly; `useActions` does not subscribe to updates.
- Computed values are lazy, cached per state snapshot and correct in subscribers' `prev` state.
- `set(state, true)` replaces state without dropping computed values or actions.
- `useCreateStore` options: `initialState`, `context` (required when a context type is declared), `reactive` and `subscribe`.
- Builders are immutable: extending a base builder never leaks config between branches.
- zustand 5 and React 18/19.
