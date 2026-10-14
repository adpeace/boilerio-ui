import axios from 'axios';

export class ApiError extends Error {
    constructor(message: string, readonly status?: number) {
        super(message);
        this.name = 'ApiError';
    }
}

export function toApiError(error: unknown): ApiError {
    if (error instanceof ApiError) return error;
    if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message = status === 401 ? 'Please log in again.'
            : status === 400 ? 'Check the schedule time and temperature.'
            : status === undefined ? 'Unable to reach the server. Please try again.'
            : 'The server could not complete the request. Please try again.';
        return new ApiError(message, status);
    }
    return new ApiError('Something went wrong. Please try again.');
}

// Keep the API relative to the app's deployment directory, including subpaths.
export const apiClient = axios.create({
    baseURL: 'api/',
    headers: { 'X-Requested-With': 'axios' },
});

apiClient.interceptors.response.use(
    response => response,
    error => Promise.reject(toApiError(error)),
);
