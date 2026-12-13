// Resolves the package through its own `exports` map (import condition) and checks the build loads.
import { zStore } from '@owvy/zuko';

const [store, actions] = zStore('smoke')
	.state({ count: 1 })
	.actions((set, get) => ({ increment: () => set({ count: get().count + 1 }) }))
	.createStore();
actions.increment();
if (store.getState().count !== 2) {
	throw new Error('esm build: unexpected state');
}
console.log('esm ok');
