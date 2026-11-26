import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode, isPreview }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const testing = mode === 'test';

    if (!testing && !isPreview && !env.VITE_GOOGLE_CLIENT_ID) {
        throw new Error('Set VITE_GOOGLE_CLIENT_ID in .env.local (see .env.example).');
    }

    // The backend's full API base URL. Deliberately not prefixed with VITE_,
    // so it is never included in browser code.
    const apiUrl = env.BOILERIO_DEV_API_URL;
    if (command === 'serve' && !testing && !isPreview && !apiUrl) {
        throw new Error('Set BOILERIO_DEV_API_URL in .env.development.local before starting the development server.');
    }

    return {
        // Relative asset paths, so the app can be served from any directory.
        base: './',
        plugins: [react()],
        build: { outDir: 'build' },
        // Also used by `vite preview`.
        server: {
            port: 3000,
            proxy: apiUrl ? {
                '/api': {
                    target: apiUrl,
                    changeOrigin: true,
                    rewrite: path => path.replace(/^\/api/, ''),
                },
            } : undefined,
        },
        test: {
            environment: 'jsdom',
            globals: true,
            // Reset mocks between tests, as Create React App's Jest setup did.
            mockReset: true,
        },
    };
});
