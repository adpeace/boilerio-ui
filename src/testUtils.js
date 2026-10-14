import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';

export function deferred() {
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
}

export async function settle(action = () => {}) {
    await act(async () => {
        action();
        // Drain the controlled promises, including Axios's interceptor chain.
        for (let i = 0; i < 20; i++) await Promise.resolve();
    });
}

export function createTestView() {
    const container = document.createElement('div');
    document.body.appendChild(container);
    return {
        container,
        render: element => settle(() => ReactDOM.render(element, container)),
        unmount: () => {
            act(() => { ReactDOM.unmountComponentAtNode(container); });
            container.remove();
        },
    };
}
