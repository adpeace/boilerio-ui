import React from 'react';
import { Simulate } from 'react-dom/test-utils';
import App from './App';
import { Overview } from './Overview';
import { createTestView, settle } from './testUtils';

vi.mock('axios', () => ({
    default: {create: () => ({get: async () => ({data: {picture: null}})})},
}));
vi.mock('./Overview', () => ({Overview: vi.fn(() => null)}));
let view;
beforeEach(() => {
    vi.clearAllMocks();
    Overview.mockImplementation(() => null);
    window.history.replaceState({}, '', '/#/');
    view = createTestView();
});
afterEach(() => view.unmount());

it('renders with a checked session and cleans up its root', async () => {
    await view.render(<App />);
    expect(view.container.textContent).toContain('Heating');
    expect(view.container.textContent).toContain('Logout');
});

it('refreshes on every focus and toolbar click using the same callback', async () => {
    await view.render(<App />);
    const props = () => Overview.mock.calls[Overview.mock.calls.length - 1][0];
    const initialReload = props().reload;
    expect(props().refresh).toBe(0);
    await settle(() => window.dispatchEvent(new Event('focus')));
    expect(props().refresh).toBe(1);
    await settle(() => window.dispatchEvent(new Event('focus')));
    expect(props().refresh).toBe(2);
    await settle(() => Simulate.click(view.container.querySelector('button[aria-label="Refresh heating data"]')));
    expect(props().refresh).toBe(3);
    expect(props().reload).toBe(initialReload);
});
