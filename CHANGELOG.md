# Changelog

## [0.2.0](https://github.com/owvy/zuko/compare/zuko-v0.1.0...zuko-v0.2.0) (2026-12-13)


### Features

* initial zuko release ([bc1cd00](https://github.com/owvy/zuko/commit/bc1cd00d54f902f07f569fa8cb08808761d5ced8))


### Bug Fixes

* strict types and shared owvy tooling ([#2](https://github.com/owvy/zuko/issues/2)) ([532ec71](https://github.com/owvy/zuko/commit/532ec71154204b6ddbb3cd1d87a71e8d4e0c0cda))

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
