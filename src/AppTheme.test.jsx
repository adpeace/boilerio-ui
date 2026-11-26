import React from 'react';
import { Simulate } from 'react-dom/test-utils';
import { useTheme } from '@material-ui/core/styles';
import AppTheme from './AppTheme';
import ZoneCard from './ZoneCard';
import { createTestView, settle } from './testUtils';

vi.mock('axios', () => ({default: {create: () => ({post: vi.fn(), delete: vi.fn()})}}));

const originalMatchMedia = window.matchMedia;
const props = {
    zoneId: 1, name: 'Living room', temp: 18.6, target: 19,
    boilerState: 'On', targetOverride: null, reload: () => {},
};
let view, dark, listeners;
function ThemeProbe() {
    const theme = useTheme();
    return <output data-testid="theme">{theme.palette.type}</output>;
}
const input = selector => view.container.querySelector(selector);
const button = text => [...view.container.querySelectorAll('button')].find(b => b.textContent === text);
const setDark = value => settle(() => {
    dark = value;
    [...listeners].forEach(listener => listener());
});

beforeEach(() => {
    dark = false;
    listeners = new Set();
    const media = {
        get matches() { return dark; },
        addListener: listener => listeners.add(listener),
        removeListener: listener => listeners.delete(listener),
    };
    window.matchMedia = vi.fn(() => media);
    view = createTestView();
});
afterEach(() => {
    view.unmount();
    if (originalMatchMedia === undefined) delete window.matchMedia;
    else window.matchMedia = originalMatchMedia;
});

it.each([false, true])('uses the system appearance on initial render (dark: %s)', async preference => {
    dark = preference;
    await view.render(<AppTheme><ThemeProbe /></AppTheme>);
    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    expect(input('output').textContent).toBe(preference ? 'dark' : 'light');
    expect(getComputedStyle(document.body).backgroundColor).toBe(preference ? 'rgb(24, 24, 24)' : 'rgb(250, 250, 250)');
});

it('follows live system changes without losing the expanded form, draft or focus', async () => {
    await view.render(<AppTheme><ThemeProbe /><ZoneCard {...props} /></AppTheme>);
    await settle(() => Simulate.click(button('Override')));
    await settle(() => {
        Simulate.change(input('#override-temperature-1'), {target: {value: '19.5'}});
        Simulate.change(input('#override-duration-1'), {target: {value: '2'}});
        Simulate.change(input('#override-unit-1'), {target: {value: 'days'}});
    });
    const field = input('#override-duration-1');
    field.focus();
    await setDark(true);
    expect(input('output').textContent).toBe('dark');
    expect(input('#override-duration-1')).toBe(field);
    expect(document.activeElement).toBe(field);
    expect(input('#override-temperature-1').value).toBe('19.5');
    expect(field.value).toBe('2');
    expect(input('#override-unit-1').value).toBe('days');
    expect(button('Cancel')).toBeDefined();
    await setDark(false);
    expect(input('output').textContent).toBe('light');
    expect(input('#override-unit-1').value).toBe('days');
});

it.each([
    ['On', 'Heating on', 'blackflame.png', 'colourflame.svg'],
    ['PWM', 'Maintaining temperature', 'greyflame.png', 'greyflame.png'],
    ['Off', 'Heating off', 'noflame.png', 'noflame.png'],
])('keeps the %s indicator identifiable and readable in both themes', async (state, alt, lightSrc, darkSrc) => {
    await view.render(<AppTheme><ZoneCard {...props} boilerState={state} /></AppTheme>);
    const flame = input(`img[alt="${alt}"]`);
    expect(flame.getAttribute('src')).toBe(lightSrc);
    const current = input('h4').parentElement;
    const target = view.container.querySelectorAll('h4')[1].parentElement;
    const lightCurrentColor = getComputedStyle(current).color;
    await setDark(true);
    expect(flame.getAttribute('src')).toBe(darkSrc);
    expect(getComputedStyle(current).color).not.toBe(lightCurrentColor);
    expect(getComputedStyle(current).color).not.toBe(getComputedStyle(target).color);
    if (state !== 'On') expect(getComputedStyle(flame).filter).toBe('brightness(1.35)');
});

it('cleans up the system preference listener when unmounted', async () => {
    await view.render(<AppTheme><ThemeProbe /></AppTheme>);
    expect(listeners.size).toBe(1);
    await view.render(null);
    expect(listeners.size).toBe(0);
});

it('falls back to light mode when the browser cannot report a preference', async () => {
    delete window.matchMedia;
    await view.render(<AppTheme><ThemeProbe /></AppTheme>);
    expect(input('output').textContent).toBe('light');
});
