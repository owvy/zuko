import { act, render, screen } from '@testing-library/react';

import { zStore } from './index';

describe(zStore.name, () => {
	it('should initialize state correctly', () => {
		const Store = zStore('test').state({ count: 0 });
		const [testStore] = Store.createStore();
		const [Provider, useStore] = Store.createContext();

		const TestComponent = () => {
			const count = useStore((state) => state.count);

			return <div>{count}</div>;
		};

		render(
			<Provider store={testStore}>
				<TestComponent />
			</Provider>,
		);

		expect(screen.getByText('0')).toBeInTheDocument();
	});

	it('should lazy initialize state correctly', () => {
		const Store = zStore('test').state({ count: 0 });
		const [testStore] = Store.createStore({ count: 12 });
		const [Provider, useStore] = Store.createContext();

		const TestComponent = () => {
			const count = useStore((state) => state.count);

			return <div>{count}</div>;
		};

		render(
			<Provider store={testStore}>
				<TestComponent />
			</Provider>,
		);

		expect(screen.getByText('12')).toBeInTheDocument();
	});

	it('should initialize actions correctly', () => {
		const Store = zStore('test')
			.state({ count: 0 })
			.actions((set) => ({
				increment: () => {
					set((state) => ({ count: state.count + 1 }));
				},
			}));

		const [testStore] = Store.createStore();
		const [Provider, useStore, useActions] = Store.createContext();

		const TestComponent = () => {
			const count = useStore((state) => state.count);
			const { increment } = useActions();

			return (
				<div>
					<button onClick={increment}>increment</button>
					<span>{count}</span>
				</div>
			);
		};
		render(
			<Provider store={testStore}>
				<TestComponent />
			</Provider>,
		);

		expect(screen.getByText('0')).toBeInTheDocument();

		act(() => screen.getByText('increment').click());

		expect(screen.getByText('1')).toBeInTheDocument();
	});

	it('should initialize computed values correctly', () => {
		const Store = zStore('test')
			.state({ count: 1 })
			.computed((get) => ({
				get doubleCount() {
					return get().count * 2;
				},
			}))
			.actions((set) => ({
				increment: () => {
					set((state) => ({ count: state.count + 1 }));
				},
			}));

		const [testStore] = Store.createStore();
		const [Provider, useStore, useActions] = Store.createContext();

		const TestComponent = () => {
			const doubleCount = useStore((state) => state.$computed.doubleCount);
			const { increment } = useActions();

			return (
				<div>
					<button onClick={increment}>increment</button>
					<span>{doubleCount}</span>
				</div>
			);
		};

		render(
			<Provider store={testStore}>
				<TestComponent />
			</Provider>,
		);

		expect(screen.getByText('2')).toBeInTheDocument();

		act(() => screen.getByText('increment').click());

		expect(screen.getByText('4')).toBeInTheDocument();
	});

	it('should not re-render component when computed value does not change', () => {
		const renderCount = vi.fn();

		const Store = zStore('test')
			.state({ count: 1, name: 'test' })
			.computed((get) => ({
				get doubleCount() {
					return get().count * 2;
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

		const [testStore] = Store.createStore();
		const [Provider, useStore, useActions] = Store.createContext();

		const TestComponent = () => {
			const doubleCount = useStore((state) => state.$computed.doubleCount);
			const { increment, setName } = useActions();

			renderCount();

			return (
				<div>
					<button onClick={increment}>increment</button>
					<button onClick={() => setName('new-name')}>new-name</button>
					<span>{doubleCount}</span>
				</div>
			);
		};

		render(
			<Provider store={testStore}>
				<TestComponent />
			</Provider>,
		);

		expect(screen.getByText('2')).toBeInTheDocument();
		expect(renderCount).toHaveBeenCalledTimes(1);

		act(() => screen.getByText('increment').click());

		expect(screen.getByText('4')).toBeInTheDocument();
		expect(renderCount).toHaveBeenCalledTimes(2);

		act(() => screen.getByText('increment').click());

		expect(screen.getByText('6')).toBeInTheDocument();
		expect(renderCount).toHaveBeenCalledTimes(3);

		act(() => screen.getByText('new-name').click());

		expect(screen.getByText('6')).toBeInTheDocument();
		expect(renderCount).toHaveBeenCalledTimes(3);
	});

	it("should throw error if missing 'store' prop in context", () => {
		const Store = zStore('test').state({ count: 0 });
		const [, useStore] = Store.createContext();

		vi.spyOn(console, 'error').mockImplementation(() => {});

		const TestComponent = () => {
			const count = useStore((state) => state.count);

			return <div>{count}</div>;
		};

		expect(() => render(<TestComponent />)).toThrow('test: Missing Provider');
	});

	describe('useCreateStore with options object', () => {
		it('should work without any options', () => {
			const Store = zStore('test').state({ count: 0 });
			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const count = useStore((state) => state.count);

				return <div>{count}</div>;
			};

			const TestComponent = () => {
				const store = Store.useCreateStore();

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			render(<TestComponent />);
			expect(screen.getByText('0')).toBeInTheDocument();
		});

		it('should work with empty options object', () => {
			const Store = zStore('test').state({ count: 0 });
			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const count = useStore((state) => state.count);

				return <div>{count}</div>;
			};

			const TestComponent = () => {
				const store = Store.useCreateStore({});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			render(<TestComponent />);
			expect(screen.getByText('0')).toBeInTheDocument();
		});

		it('should initialize with initialState option', () => {
			const Store = zStore('test').state({ count: 0 });
			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const count = useStore((state) => state.count);

				return <div>{count}</div>;
			};

			const TestComponent = () => {
				const store = Store.useCreateStore({ initialState: { count: 5 } });

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			render(<TestComponent />);
			expect(screen.getByText('5')).toBeInTheDocument();
		});

		it('should pass context option to actions', () => {
			type Context = { userId: string };
			const Store = zStore('test')
				.state<{ count: number }, Context>({ count: 0 })
				.actions((set, get, context) => ({
					incrementWithContext: () => {
						set({ count: get().count + (context.userId === 'user-123' ? 10 : 1) });
					},
				}));
			const [Provider, useStore, useActions] = Store.createContext();

			const Child = () => {
				const count = useStore((state) => state.count);
				const { incrementWithContext } = useActions();

				return <button onClick={incrementWithContext}>{count}</button>;
			};

			const TestComponent = () => {
				const store = Store.useCreateStore({ context: { userId: 'user-123' } });

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			render(<TestComponent />);
			act(() => screen.getByText('0').click());
			expect(screen.getByText('10')).toBeInTheDocument();
		});

		it('should pass context to createStore actions', () => {
			const Store = zStore('test')
				.state<{ count: number }, { step: number }>({ count: 0 })
				.actions((set, get, context) => ({
					increment: () => set({ count: get().count + context.step }),
				}));

			const [testStore, actions] = Store.createStore(undefined, { step: 3 });

			actions.increment();
			expect(testStore.getState().count).toBe(3);
		});

		it('should work with subscribe option', () => {
			const callback = vi.fn();
			const Store = zStore('test')
				.state({ count: 0 })
				.actions((set) => ({
					increment: () => set((state) => ({ count: state.count + 1 })),
				}));

			const [Provider, useStore, useActions] = Store.createContext();

			const Child = () => {
				const count = useStore((state) => state.count);
				const { increment } = useActions();

				return (
					<div>
						<button onClick={increment}>increment</button>
						<div>{count}</div>
					</div>
				);
			};

			const TestComponent = () => {
				const store = Store.useCreateStore({
					subscribe: (effect) => {
						effect(
							(state) => state.count,
							(newVal, oldVal) => callback(newVal, oldVal),
						);
					},
				});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			render(<TestComponent />);

			act(() => screen.getByText('increment').click());

			expect(callback).toHaveBeenCalledWith(1, 0);
		});
	});

	describe('useCreateStore reactive option', () => {
		it('should sync only specified reactive keys when props change', () => {
			const Store = zStore('test').state({ count: 0, name: '', staticId: '' });
			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const storeCount = useStore((state) => state.count);
				const storeName = useStore((state) => state.name);
				const storeStaticId = useStore((state) => state.staticId);

				return (
					<div>
						<div data-testid="count">{storeCount}</div>
						<div data-testid="name">{storeName}</div>
						<div data-testid="staticId">{storeStaticId}</div>
					</div>
				);
			};

			const TestComponent = ({ count, name, staticId }: { count: number; name: string; staticId: string }) => {
				const store = Store.useCreateStore({
					initialState: { count, name, staticId },
					reactive: ['count', 'name'],
				});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			const { rerender } = render(<TestComponent count={1} name="Alice" staticId="id-1" />);

			expect(screen.getByTestId('count')).toHaveTextContent('1');
			expect(screen.getByTestId('name')).toHaveTextContent('Alice');
			expect(screen.getByTestId('staticId')).toHaveTextContent('id-1');

			// Update reactive keys - should update
			rerender(<TestComponent count={2} name="Bob" staticId="id-2" />);

			expect(screen.getByTestId('count')).toHaveTextContent('2');
			expect(screen.getByTestId('name')).toHaveTextContent('Bob');
			expect(screen.getByTestId('staticId')).toHaveTextContent('id-1'); // Should NOT update
		});

		it('should not update when values are shallowly equal', () => {
			const Store = zStore('test').state({ items: [] as string[] });
			const [Provider, useStore] = Store.createContext();

			const items = ['a', 'b'];

			const Child = () => {
				const storeItems = useStore((state) => state.items);

				return <div data-testid="items">{storeItems.join(',')}</div>;
			};

			const TestComponent = ({ items }: { items: string[] }) => {
				const store = Store.useCreateStore({
					initialState: { items },
					reactive: ['items'],
				});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			const { rerender } = render(<TestComponent items={items} />);

			expect(screen.getByTestId('items')).toHaveTextContent('a,b');

			// Pass the same array reference - should not trigger update
			rerender(<TestComponent items={items} />);

			expect(screen.getByTestId('items')).toHaveTextContent('a,b');
		});

		it('should handle null/undefined initialState gracefully', () => {
			const Store = zStore('test').state({ count: 0 });
			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const count = useStore((state) => state.count);

				return <div>{count}</div>;
			};

			const TestComponent = () => {
				const store = Store.useCreateStore({
					initialState: null,
					reactive: ['count'],
				});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			render(<TestComponent />);
			expect(screen.getByText('0')).toBeInTheDocument();
		});

		it('should handle partial state updates', () => {
			const Store = zStore('test').state({ count: 0, name: '', age: 0 });
			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const storeCount = useStore((state) => state.count);
				const storeName = useStore((state) => state.name);

				return (
					<div>
						<div data-testid="count">{storeCount}</div>
						<div data-testid="name">{storeName || 'empty'}</div>
					</div>
				);
			};

			const TestComponent = ({ count }: { count: number }) => {
				const store = Store.useCreateStore({
					initialState: { count }, // Only count provided
					reactive: ['count'],
				});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			const { rerender } = render(<TestComponent count={5} />);

			expect(screen.getByTestId('count')).toHaveTextContent('5');
			expect(screen.getByTestId('name')).toHaveTextContent('empty');

			rerender(<TestComponent count={10} />);

			expect(screen.getByTestId('count')).toHaveTextContent('10');
			expect(screen.getByTestId('name')).toHaveTextContent('empty');
		});

		it('should trigger computed value recalculation after reactive update', () => {
			const Store = zStore('test')
				.state({ count: 0 })
				.computed((get) => ({
					get doubleCount() {
						return get().count * 2;
					},
				}));

			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const doubleCount = useStore((state) => state.$computed.doubleCount);

				return <div data-testid="doubleCount">{doubleCount}</div>;
			};

			const TestComponent = ({ count }: { count: number }) => {
				const store = Store.useCreateStore({
					initialState: { count },
					reactive: ['count'],
				});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			const { rerender } = render(<TestComponent count={5} />);

			expect(screen.getByTestId('doubleCount')).toHaveTextContent('10');

			rerender(<TestComponent count={8} />);

			expect(screen.getByTestId('doubleCount')).toHaveTextContent('16');
		});

		it('should batch all changes into single setState call', () => {
			const Store = zStore('test').state({ count: 0, name: '', age: 0 });
			const [Provider, useStore] = Store.createContext();
			let stateUpdateCount = 0;
			// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the store is captured from inside a component for spying
			let testStore: any;

			const Child = () => {
				const storeCount = useStore((state) => state.count);
				const storeName = useStore((state) => state.name);
				const storeAge = useStore((state) => state.age);

				return (
					<div>
						<div data-testid="count">{storeCount}</div>
						<div data-testid="name">{storeName}</div>
						<div data-testid="age">{storeAge}</div>
					</div>
				);
			};

			const TestComponent = ({ count, name, age }: { count: number; name: string; age: number }) => {
				const store = Store.useCreateStore({
					initialState: { count, name, age },
					reactive: ['count', 'name', 'age'],
				});

				// Spy on setState on first render only
				if (!testStore) {
					testStore = store;
					const originalSetState = store.setState.bind(store);
					store.setState = ((...args: Parameters<typeof originalSetState>) => {
						stateUpdateCount++;

						return originalSetState(...args);
					}) as typeof store.setState;
				}

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			const { rerender } = render(<TestComponent age={20} count={1} name="Alice" />);

			const initialCalls = stateUpdateCount;

			// Update all three reactive keys at once
			rerender(<TestComponent age={30} count={2} name="Bob" />);

			// Should only call setState once for all three changes (batched)
			expect(stateUpdateCount).toBe(initialCalls + 1);

			// Verify the values were updated correctly
			expect(screen.getByTestId('count')).toHaveTextContent('2');
			expect(screen.getByTestId('name')).toHaveTextContent('Bob');
			expect(screen.getByTestId('age')).toHaveTextContent('30');
		});

		it('should keep local updates when parent re-renders with unchanged reactive props', () => {
			const Store = zStore('test')
				.state({ count: 0, label: '' })
				.actions((set) => ({ increment: () => set((state) => ({ count: state.count + 1 })) }));
			const [Provider, useStore, useActions] = Store.createContext();

			const Child = () => {
				const count = useStore((state) => state.count);
				const { increment } = useActions();

				return (
					<button data-testid="count" onClick={increment}>
						{count}
					</button>
				);
			};

			const TestComponent = ({ count, label }: { count: number; label: string }) => {
				const store = Store.useCreateStore({ initialState: { count, label }, reactive: ['count'] });

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			const { rerender } = render(<TestComponent count={1} label="a" />);
			act(() => screen.getByTestId('count').click());
			expect(screen.getByTestId('count')).toHaveTextContent('2');

			// Unrelated prop change must not reset `count` back to the prop value.
			rerender(<TestComponent count={1} label="b" />);
			expect(screen.getByTestId('count')).toHaveTextContent('2');

			// A real change of the reactive prop still syncs.
			rerender(<TestComponent count={5} label="b" />);
			expect(screen.getByTestId('count')).toHaveTextContent('5');
		});

		it('should not sync when reactive array is not provided', () => {
			const Store = zStore('test').state({ count: 0 });
			const [Provider, useStore] = Store.createContext();

			const Child = () => {
				const storeCount = useStore((state) => state.count);

				return <div data-testid="count">{storeCount}</div>;
			};

			const TestComponent = ({ count }: { count: number }) => {
				const store = Store.useCreateStore({
					initialState: { count },
					// No reactive option provided
				});

				return (
					<Provider store={store}>
						<Child />
					</Provider>
				);
			};

			const { rerender } = render(<TestComponent count={5} />);

			expect(screen.getByTestId('count')).toHaveTextContent('5');

			// Update count prop - should NOT update store
			rerender(<TestComponent count={10} />);

			expect(screen.getByTestId('count')).toHaveTextContent('5'); // Should remain at initial value
		});
	});

	describe('automatic shallow comparison', () => {
		it('primitive selectors work correctly with useShallow (regression test)', () => {
			const Store = zStore('test')
				.state({ count: 0, name: 'test' })
				.actions((set) => ({
					increment: () => set((state) => ({ count: state.count + 1 })),
					setName: (name: string) => set({ name }),
				}));

			const [testStore, actions] = Store.createStore();
			const [Provider, useStore] = Store.createContext();

			const renderCount = vi.fn();
			const TestComponent = () => {
				const count = useStore((state) => state.count); // Primitive selector
				renderCount();

				return <div>{count}</div>;
			};

			render(
				<Provider store={testStore}>
					<TestComponent />
				</Provider>,
			);
			expect(renderCount).toHaveBeenCalledTimes(1);

			// Update name (unrelated state) - should NOT cause re-render
			act(() => actions.setName('new'));
			expect(renderCount).toHaveBeenCalledTimes(1);

			// Update count - SHOULD cause re-render
			act(() => actions.increment());
			expect(renderCount).toHaveBeenCalledTimes(2);
		});

		it('object selectors automatically prevent unnecessary re-renders', () => {
			const Store = zStore('test')
				.state({ count: 0, name: 'test', unrelated: 'foo' })
				.actions((set) => ({
					increment: () => set((state) => ({ count: state.count + 1 })),
					updateUnrelated: () => set({ unrelated: 'bar' }),
				}));

			const [testStore, actions] = Store.createStore();
			const [Provider, useStore] = Store.createContext();

			const renderCount = vi.fn();
			const TestComponent = () => {
				// Object selector - creates new object each time
				const { count, name } = useStore((state) => ({
					count: state.count,
					name: state.name,
				}));
				renderCount();

				return (
					<div>
						{count} {name}
					</div>
				);
			};

			render(
				<Provider store={testStore}>
					<TestComponent />
				</Provider>,
			);
			expect(renderCount).toHaveBeenCalledTimes(1);

			// Update unrelated state - should NOT cause re-render (shallow comparison)
			act(() => actions.updateUnrelated());
			expect(renderCount).toHaveBeenCalledTimes(1); // useShallow prevents re-render!

			// Update count - SHOULD cause re-render
			act(() => actions.increment());
			expect(renderCount).toHaveBeenCalledTimes(2);
		});

		it('array selectors automatically prevent unnecessary re-renders', () => {
			const Store = zStore('test')
				.state({ count: 0, name: 'test', unrelated: 'foo' })
				.actions((set) => ({
					increment: () => set((state) => ({ count: state.count + 1 })),
					updateUnrelated: () => set({ unrelated: 'bar' }),
				}));

			const [testStore, actions] = Store.createStore();
			const [Provider, useStore] = Store.createContext();

			const renderCount = vi.fn();
			const TestComponent = () => {
				// Array selector - creates new array each time
				const [count, name] = useStore((state) => [state.count, state.name]);
				renderCount();

				return (
					<div>
						{count} {name}
					</div>
				);
			};

			render(
				<Provider store={testStore}>
					<TestComponent />
				</Provider>,
			);
			expect(renderCount).toHaveBeenCalledTimes(1);

			// Update unrelated state - should NOT cause re-render (shallow comparison)
			act(() => actions.updateUnrelated());
			expect(renderCount).toHaveBeenCalledTimes(1); // useShallow prevents re-render!

			// Update count - SHOULD cause re-render
			act(() => actions.increment());
			expect(renderCount).toHaveBeenCalledTimes(2);
		});

		it('handles null and undefined correctly', () => {
			const Store = zStore('test')
				.state({ maybeNull: null as string | null, maybeUndefined: undefined as string | undefined })
				.actions((set) => ({
					setNull: () => set({ maybeNull: 'not-null' }),
					setUndefined: () => set({ maybeUndefined: 'defined' }),
				}));

			const [testStore, actions] = Store.createStore();
			const [Provider, useStore] = Store.createContext();

			const TestComponent = () => {
				const maybeNull = useStore((state) => state.maybeNull);
				const maybeUndefined = useStore((state) => state.maybeUndefined);

				return (
					<div>
						<div data-testid="null">{maybeNull ?? 'null'}</div>
						<div data-testid="undefined">{maybeUndefined ?? 'undefined'}</div>
					</div>
				);
			};

			render(
				<Provider store={testStore}>
					<TestComponent />
				</Provider>,
			);

			expect(screen.getByTestId('null')).toHaveTextContent('null');
			expect(screen.getByTestId('undefined')).toHaveTextContent('undefined');

			// Update null value
			act(() => actions.setNull());
			expect(screen.getByTestId('null')).toHaveTextContent('not-null');

			// Update undefined value
			act(() => actions.setUndefined());
			expect(screen.getByTestId('undefined')).toHaveTextContent('defined');
		});

		it('mixed scenarios - components with both primitive and object selectors', () => {
			const Store = zStore('test')
				.state({ count: 0, name: 'test', age: 25 })
				.actions((set) => ({
					increment: () => set((state) => ({ count: state.count + 1 })),
					setName: (name: string) => set({ name }),
					setAge: (age: number) => set({ age }),
				}));

			const [testStore, actions] = Store.createStore();
			const [Provider, useStore] = Store.createContext();

			const primitiveRenderCount = vi.fn();
			const objectRenderCount = vi.fn();

			const PrimitiveComponent = () => {
				const count = useStore((state) => state.count);
				primitiveRenderCount();

				return <div data-testid="primitive">{count}</div>;
			};

			const ObjectComponent = () => {
				const { name, age } = useStore((state) => ({
					name: state.name,
					age: state.age,
				}));
				objectRenderCount();

				return (
					<div data-testid="object">
						{name} {age}
					</div>
				);
			};

			render(
				<Provider store={testStore}>
					<PrimitiveComponent />
					<ObjectComponent />
				</Provider>,
			);

			expect(primitiveRenderCount).toHaveBeenCalledTimes(1);
			expect(objectRenderCount).toHaveBeenCalledTimes(1);

			// Update count - only primitive component should re-render
			act(() => actions.increment());
			expect(primitiveRenderCount).toHaveBeenCalledTimes(2);
			expect(objectRenderCount).toHaveBeenCalledTimes(1);

			// Update name - only object component should re-render
			act(() => actions.setName('updated'));
			expect(primitiveRenderCount).toHaveBeenCalledTimes(2);
			expect(objectRenderCount).toHaveBeenCalledTimes(2);

			// Update age - only object component should re-render
			act(() => actions.setAge(30));
			expect(primitiveRenderCount).toHaveBeenCalledTimes(2);
			expect(objectRenderCount).toHaveBeenCalledTimes(3);
		});
	});
});

describe('builder', () => {
	it('does not share config between branches of the same base', () => {
		const Base = zStore('base').state({ count: 0 });
		const A = Base.actions((set) => ({ a: () => set({ count: 1 }) }));
		const B = Base.actions((set) => ({ b: () => set({ count: 2 }) }));

		expect(Object.keys(A.createStore()[1])).toEqual(['a']);
		expect(Object.keys(B.createStore()[1])).toEqual(['b']);
	});
});

describe('computed', () => {
	const Store = zStore('computed')
		.state({ count: 1, items: ['a', 'b'] as string[] })
		.computed((get) => ({
			get double() {
				return get().count * 2;
			},
			get quadruple(): number {
				return this.double * 2;
			},
			get upper() {
				return get().items.map((item) => item.toUpperCase());
			},
		}))
		.actions((set) => ({
			increment: () => set((state) => ({ count: state.count + 1 })),
		}));

	it('reads sibling computed values via `this`', () => {
		const [store, actions] = Store.createStore();
		expect(store.getState().$computed.quadruple).toBe(4);
		actions.increment();
		expect(store.getState().$computed.quadruple).toBe(8);
	});

	it('caches values per state snapshot', () => {
		const [store, actions] = Store.createStore();
		const first = store.getState().$computed.upper;
		expect(store.getState().$computed.upper).toBe(first);

		actions.increment();
		expect(store.getState().$computed.upper).not.toBe(first);
		expect(store.getState().$computed.upper).toEqual(['A', 'B']);
	});

	it('keeps previous snapshot values for the previous state', () => {
		const [store, actions] = Store.createStore();
		const listener = vi.fn();
		store.subscribe((state, prev) => listener(state.$computed.double, prev.$computed.double));

		actions.increment();
		expect(listener).toHaveBeenCalledWith(4, 2);
	});

	it('updates when state changes through store.setState', () => {
		const [store] = Store.createStore();
		store.setState({ count: 10 });
		expect(store.getState().$computed.double).toBe(20);
	});
});

describe('setState', () => {
	const Store = zStore('set')
		.state({ count: 0, name: 'a' })
		.computed((get) => ({
			get double() {
				return get().count * 2;
			},
		}))
		.actions((set) => ({
			reset: () => set({ count: 0, name: 'reset' }, true),
			noop: () => set((state) => state),
		}));

	it('preserves actions and computed on replace', () => {
		const [store, actions] = Store.createStore({ count: 4 });
		actions.reset();

		const state = store.getState();
		expect(state.count).toBe(0);
		expect(state.$computed.double).toBe(0);
		// `useActions()` reads actions from state, so they must survive a replace.
		expect((store.getState() as Record<string, unknown>)['$actions']).toBe(actions);
	});

	it('does not notify when the updater returns the same state', () => {
		const [store, actions] = Store.createStore();
		const listener = vi.fn();
		store.subscribe(listener);

		actions.noop();
		expect(listener).not.toHaveBeenCalled();
	});
});

describe('subscribe option', () => {
	const Store = zStore('subscribe')
		.state({ count: 0, other: 0 })
		.computed((get) => ({
			get double() {
				return get().count * 2;
			},
		}))
		.actions((set) => ({
			increment: () => set((state) => ({ count: state.count + 1 })),
			bumpOther: () => set((state) => ({ other: state.other + 1 })),
		}));

	it('fires effects that select computed values', () => {
		const callback = vi.fn();
		const store: { current?: ReturnType<typeof Store.useCreateStore> } = {};

		const TestComponent = () => {
			store.current = Store.useCreateStore({ subscribe: (effect) => effect((s) => s.$computed.double, callback) });
			return null;
		};

		render(<TestComponent />);
		act(() => store.current!.setState({ count: 1 }));
		expect(callback).toHaveBeenCalledWith(2, 0);

		act(() => store.current!.setState({ other: 1 }));
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it('uses the latest subscribe callback without re-subscribing', () => {
		const seen: string[] = [];
		const stores: ReturnType<typeof Store.useCreateStore>[] = [];

		const TestComponent = ({ label }: { label: string }) => {
			const store = Store.useCreateStore({
				subscribe: (effect) =>
					effect(
						(s) => s.count,
						() => {
							seen.push(label);
						},
					),
			});
			stores.push(store);
			return null;
		};

		const { rerender } = render(<TestComponent label="first" />);
		const subscribeSpy = vi.spyOn(stores[0]!, 'subscribe');
		rerender(<TestComponent label="second" />);

		act(() => stores[0]!.setState({ count: 1 }));
		expect(seen).toEqual(['second']);
		expect(subscribeSpy).not.toHaveBeenCalled();
	});

	it('unsubscribes on unmount', () => {
		const callback = vi.fn();
		let store: ReturnType<typeof Store.useCreateStore> | undefined;

		const TestComponent = () => {
			store = Store.useCreateStore({ subscribe: (effect) => effect((s) => s.count, callback) });
			return null;
		};

		const { unmount } = render(<TestComponent />);
		unmount();
		store!.setState({ count: 1 });
		expect(callback).not.toHaveBeenCalled();
	});
});

describe('useCreateStore', () => {
	it('returns the same store across re-renders', () => {
		const Store = zStore('identity').state({ count: 0 });
		const stores: unknown[] = [];

		const TestComponent = ({ value }: { value: number }) => {
			stores.push(Store.useCreateStore({ initialState: { count: value } }));
			return null;
		};

		const { rerender } = render(<TestComponent value={1} />);
		rerender(<TestComponent value={2} />);
		expect(stores).toHaveLength(2);
		expect(stores[0]).toBe(stores[1]);
	});
});

describe('useActions', () => {
	it('does not re-render on state changes', () => {
		const Store = zStore('actions')
			.state({ count: 0 })
			.actions((set) => ({ increment: () => set((state) => ({ count: state.count + 1 })) }));
		const [testStore, actions] = Store.createStore();
		const [Provider, , useActions] = Store.createContext();
		const renderCount = vi.fn();

		const TestComponent = () => {
			const { increment } = useActions();
			renderCount();
			return <button onClick={increment}>increment</button>;
		};

		render(
			<Provider store={testStore}>
				<TestComponent />
			</Provider>,
		);

		act(() => screen.getByText('increment').click());
		act(() => actions.increment());
		expect(testStore.getState().count).toBe(2);
		expect(renderCount).toHaveBeenCalledTimes(1);
	});

	it('returns frozen actions', () => {
		const Store = zStore('frozen')
			.state({ count: 0 })
			.actions(() => ({ noop: () => {} }));
		const [, actions] = Store.createStore();
		expect(Object.isFrozen(actions)).toBe(true);
	});
});
