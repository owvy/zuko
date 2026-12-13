// Resolves the package through its own `exports` map (CommonJS condition) and checks the build loads.
const { zStore } = require('@owvy/zuko');

const [store, actions] = zStore('smoke')
	.state({ count: 1 })
	.actions((set, get) => ({ increment: () => set({ count: get().count + 1 }) }))
	.createStore();
actions.increment();
if (store.getState().count !== 2) {
	throw new Error('cjs build: unexpected state');
}
console.log('cjs ok');
