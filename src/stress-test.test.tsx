import { act, render, screen } from '@testing-library/react';

import { zStore } from './index';

const renderCounter = {
	ComponentWithName: 0,
	ComponentWithDoubleCount: 0,
	ComponentWithCount: 0,
	ComponentWithSecretName: 0,
	NameCounter: 0,
};

const reactiveRenderCounter = {
	ReactiveChild: 0,
	NonReactiveChild: 0,
	MultiReactiveChild: 0,
};

const resetReactiveRenderCounter = () => {
	reactiveRenderCounter.ReactiveChild = 0;
	reactiveRenderCounter.NonReactiveChild = 0;
	reactiveRenderCounter.MultiReactiveChild = 0;
};

const resetRenderCounter = () => {
	renderCounter.ComponentWithName = 0;
	renderCounter.ComponentWithDoubleCount = 0;
	renderCounter.ComponentWithCount = 0;
	renderCounter.NameCounter = 0;
	renderCounter.ComponentWithSecretName = 0;
};

const Store = zStore('stress-test')
	.state({ count: 1, name: 'test', secret: 'super' })
	.computed((get) => ({
		get doubleCount() {
			return get().count * 2;
		},
		get secretName() {
			return `${get().secret}-${get().name}`;
		},
	}))
	.actions((set) => ({
		increment: () => {
			set((state) => ({ count: state.count + 1 }));
		},
		setName: (name: string) => {
			set({ name });
		},
	}));

const [Provider, useStore, useActions] = Store.createContext();

const useName = () => useStore((state) => state.name);
const useDoubleCount = () => useStore((state) => state.$computed.doubleCount);
const useCount = () => useStore((state) => state.count);
const useSecretName = () => useStore((state) => state.$computed.secretName);

const ComponentWithName = () => {
	const name = useName();
	const secretValue = useStore((state) => state.secret);
	renderCounter.ComponentWithName++;

	return (
		<span data-testid="name">
			{name} / {secretValue}
		</span>
	);
};

const ComponentWithSecretName = () => {
	const secretName = useSecretName();
	renderCounter.ComponentWithSecretName++;

	return <span data-testid="secret">{secretName}</span>;
};

const ComponentWithDoubleCount = () => {
	const doubleCount = useDoubleCount();
	renderCounter.ComponentWithDoubleCount++;

	return <span data-testid="double">{doubleCount}</span>;
};

const ComponentWithCount = () => {
	renderCounter.ComponentWithCount++;
	const count = useCount();

	return <span data-testid="count">{count}</span>;
};

const ComponentAction = () => {
	const { increment, setName } = useActions();

	return (
		<div>
			<button onClick={increment}>increment</button>
			<button
				onClick={() => {
					setName(`new-name:${renderCounter.NameCounter++}`);
				}}
			>
				new name
			</button>
		</div>
	);
};

const renderApp = () => {
	const [store] = Store.createStore();
	render(
		<Provider store={store}>
			<ComponentAction />
			<ComponentWithName />
			<ComponentWithDoubleCount />
			<ComponentWithCount />
			<ComponentWithSecretName />
		</Provider>,
	);
};

beforeEach(() => {
	resetRenderCounter();
	resetReactiveRenderCounter();
});

describe('stress-test', () => {
	it('should only rerender the count components', () => {
		const renderTimes = 50;
		renderApp();

		for (let i = 0; i < renderTimes; i++) {
			act(() => screen.getByText('increment').click());
		}

		expect(renderCounter).toStrictEqual({
			ComponentWithName: 1,
			ComponentWithDoubleCount: 51,
			ComponentWithCount: 51,
			ComponentWithSecretName: 1,
			NameCounter: 0,
		});

		expect(screen.getByTestId('count').textContent).toBe('51');
		expect(screen.getByTestId('double').textContent).toBe('102');
		expect(screen.getByTestId('name').textContent).toBe('test / super');
	});

	it('should only rerender the name components', () => {
		const renderTimes = 50;
		renderApp();

		for (let i = 0; i < renderTimes; i++) {
			act(() => screen.getByText('new name').click());
		}

		expect(renderCounter).toStrictEqual({
			ComponentWithDoubleCount: 1,
			ComponentWithCount: 1,
			ComponentWithSecretName: 51,
			ComponentWithName: 51,
			NameCounter: 50,
		});

		expect(screen.getByTestId('count').textContent).toBe('1');
		expect(screen.getByTestId('double').textContent).toBe('2');
		expect(screen.getByTestId('name').textContent).toBe('new-name:49 / super');
	});
});

describe('stress-test: reactive option performance', () => {
	it('should only re-render when reactive props change', () => {
		const renderTimes = 10;

		const ReactiveStore = zStore('reactive-stress')
			.state({ count: 0, name: '', age: 0, staticId: '' })
			.computed((get) => ({
				get doubleCount() {
					return get().count * 2;
				},
			}));

		const [ReactiveProvider, useReactiveStore] = ReactiveStore.createContext();

		const ReactiveChild = () => {
			reactiveRenderCounter.ReactiveChild++;
			const count = useReactiveStore((state) => state.count);
			const name = useReactiveStore((state) => state.name);
			const age = useReactiveStore((state) => state.age);
			const doubleCount = useReactiveStore((state) => state.$computed.doubleCount);

			return (
				<div>
					<div data-testid="count">{count}</div>
					<div data-testid="name">{name}</div>
					<div data-testid="age">{age}</div>
					<div data-testid="double">{doubleCount}</div>
				</div>
			);
		};

		const Parent = ({ count, name, age, staticId }: { count: number; name: string; age: number; staticId: string }) => {
			const store = ReactiveStore.useCreateStore({
				initialState: { count, name, age, staticId },
				reactive: ['count', 'name'], // Only count and name are reactive
			});

			return (
				<ReactiveProvider store={store}>
					<ReactiveChild />
				</ReactiveProvider>
			);
		};

		const { rerender } = render(<Parent age={20} count={0} name="Alice" staticId="id-1" />);

		// Update reactive props multiple times
		for (let i = 1; i <= renderTimes; i++) {
			act(() => {
				rerender(<Parent age={20} count={i} name={`Name-${i}`} staticId="id-1" />);
			});
		}

		// Initial render + per update: one render from the parent re-render, one from the store sync.
		expect(reactiveRenderCounter.ReactiveChild).toBe(1 + renderTimes * 2);

		// Verify final values - reactive props updated
		expect(screen.getByTestId('count').textContent).toBe(String(renderTimes));
		expect(screen.getByTestId('name').textContent).toBe(`Name-${renderTimes}`);
		expect(screen.getByTestId('age').textContent).toBe('20'); // Not reactive, stays initial
		expect(screen.getByTestId('double').textContent).toBe(String(renderTimes * 2)); // Computed from count
	});

	it('should NOT re-render child when only non-reactive props change', () => {
		const renderTimes = 10;

		const ReactiveStore = zStore('reactive-stress-2').state({
			count: 0,
			name: '',
			age: 0,
			staticId: '',
		});

		const [ReactiveProvider, useReactiveStore] = ReactiveStore.createContext();

		const NonReactiveChild = () => {
			reactiveRenderCounter.NonReactiveChild++;
			const count = useReactiveStore((state) => state.count);
			const age = useReactiveStore((state) => state.age);
			const staticId = useReactiveStore((state) => state.staticId);

			return (
				<div>
					<div data-testid="count">{count}</div>
					<div data-testid="age">{age}</div>
					<div data-testid="staticId">{staticId}</div>
				</div>
			);
		};

		const Parent = ({ count, name, age, staticId }: { count: number; name: string; age: number; staticId: string }) => {
			const store = ReactiveStore.useCreateStore({
				initialState: { count, name, age, staticId },
				reactive: ['count'], // Only count is reactive
			});

			return (
				<ReactiveProvider store={store}>
					<NonReactiveChild />
				</ReactiveProvider>
			);
		};

		const { rerender } = render(<Parent age={20} count={0} name="Alice" staticId="id-1" />);

		expect(screen.getByTestId('age').textContent).toBe('20');
		expect(screen.getByTestId('staticId').textContent).toBe('id-1');

		const initialRenderCount = reactiveRenderCounter.NonReactiveChild;

		// Update NON-reactive props multiple times (age, staticId, name)
		for (let i = 1; i <= renderTimes; i++) {
			act(() => {
				rerender(<Parent age={20 + i} count={0} name={`Name-${i}`} staticId={`id-${i}`} />);
			});
		}

		// Only the parent re-render reaches the child; no store update happens, so no extra render.
		expect(reactiveRenderCounter.NonReactiveChild).toBe(initialRenderCount + renderTimes);

		// Values should remain at initial state (not reactive)
		expect(screen.getByTestId('count').textContent).toBe('0');
		expect(screen.getByTestId('age').textContent).toBe('20'); // Still initial value!
		expect(screen.getByTestId('staticId').textContent).toBe('id-1'); // Still initial value!

		// Now update the reactive prop (count)
		act(() => {
			rerender(<Parent age={999} count={1} name="Name-999" staticId="id-999" />);
		});

		expect(screen.getByTestId('count').textContent).toBe('1'); // Updated via reactive
		expect(screen.getByTestId('age').textContent).toBe('20'); // Still initial (not reactive)
		expect(screen.getByTestId('staticId').textContent).toBe('id-1'); // Still initial (not reactive)
	});

	it('should handle multiple reactive props efficiently', () => {
		const renderTimes = 10;

		const ReactiveStore = zStore('reactive-stress-3').state({ count: 0, name: '', value: 0 });

		const [ReactiveProvider, useReactiveStore] = ReactiveStore.createContext();

		const MultiReactiveChild = () => {
			reactiveRenderCounter.MultiReactiveChild++;
			const count = useReactiveStore((state) => state.count);
			const name = useReactiveStore((state) => state.name);
			const value = useReactiveStore((state) => state.value);

			return (
				<div>
					<div data-testid="count">{count}</div>
					<div data-testid="name">{name}</div>
					<div data-testid="value">{value}</div>
				</div>
			);
		};

		const Parent = ({ count, name, value }: { count: number; name: string; value: number }) => {
			const store = ReactiveStore.useCreateStore({
				initialState: { count, name, value },
				reactive: ['count', 'name', 'value'],
			});

			return (
				<ReactiveProvider store={store}>
					<MultiReactiveChild />
				</ReactiveProvider>
			);
		};

		const { rerender } = render(<Parent count={0} name="Alice" value={0} />);

		// Update all three reactive props at once, multiple times
		for (let i = 1; i <= renderTimes; i++) {
			act(() => {
				rerender(<Parent count={i} name={`Name-${i}`} value={i * 10} />);
			});
		}

		// All three keys are batched into one store update per prop change.
		expect(reactiveRenderCounter.MultiReactiveChild).toBe(1 + renderTimes * 2);

		// Verify final values - all should be updated
		expect(screen.getByTestId('count').textContent).toBe(String(renderTimes));
		expect(screen.getByTestId('name').textContent).toBe(`Name-${renderTimes}`);
		expect(screen.getByTestId('value').textContent).toBe(String(renderTimes * 10));
	});
});
