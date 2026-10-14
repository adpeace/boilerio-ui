import { useCallback, useEffect, useRef, useState } from 'react';
import { addScheduleEntry, deleteScheduleEntry, getZoneSchedule } from '../api/boilerio';
import { ApiError, toApiError } from '../api/client';
import type { ScheduleEntry, ScheduleEntryKey } from '../api/types';

interface Options {
    onChanged?: () => void | Promise<void>;
    /** Explicit toolbar/focus refreshes, independent of mutation notifications. */
    refreshVersion?: number;
}

interface State {
    zoneId: number;
    entries: ScheduleEntry[];
    hasLoaded: boolean;
    isFetching: boolean;
    isSaving: boolean;
    loadError: ApiError | null;
    saveError: ApiError | null;
}

interface Scope {
    zoneId: number;
    active: boolean;
    requestId: number;
    saving: boolean;
    readController?: AbortController;
    writeController?: AbortController;
}

export type MutationResult =
    | { status: 'saved' }
    | { status: 'failed'; error: ApiError }
    | { status: 'ignored' };

const initialState = (zoneId: number): State => ({
    zoneId, entries: [], hasLoaded: false, isFetching: true, isSaving: false,
    loadError: null, saveError: null,
});

export function useZoneSchedule(zoneId: number, { onChanged, refreshVersion = 0 }: Options = {}) {
    const [state, setState] = useState(() => initialState(zoneId));
    const scopeRef = useRef<Scope | null>(null);

    const load = useCallback(async (scope: Scope, afterSave = false): Promise<void> => {
        if (!scope.active) return;
        scope.readController?.abort();
        const controller = new AbortController();
        scope.readController = controller;
        const requestId = ++scope.requestId;
        const isCurrent = () => scope.active && requestId === scope.requestId;
        setState(previous => ({ ...previous, isFetching: true, loadError: null }));
        try {
            const entries = await getZoneSchedule(scope.zoneId, controller.signal);
            if (isCurrent()) {
                setState(previous => ({ ...previous, entries, hasLoaded: true, isFetching: false }));
            }
        } catch (error) {
            if (isCurrent()) {
                const failure = toApiError(error);
                setState(previous => ({
                    ...previous, isFetching: false,
                    loadError: afterSave
                        ? new ApiError(`Saved, but couldn't refresh the schedule. ${failure.message}`, failure.status)
                        : failure,
                }));
            }
        }
    }, []);

    useEffect(() => {
        const scope: Scope = { zoneId, active: true, requestId: 0, saving: false };
        scopeRef.current = scope;
        setState(initialState(zoneId));
        return () => {
            scope.active = false;
            scope.readController?.abort();
            scope.writeController?.abort();
        };
    }, [zoneId]);

    useEffect(() => {
        if (scopeRef.current) void load(scopeRef.current);
    }, [zoneId, refreshVersion, load]);

    const refresh = useCallback(async () => {
        if (scopeRef.current) await load(scopeRef.current);
    }, [load]);

    const mutate = useCallback(async (
        operation: (zone: number, signal: AbortSignal) => Promise<void>,
    ): Promise<MutationResult> => {
        const scope = scopeRef.current;
        // The ref also guards two clicks arriving before the disabled state renders.
        if (!scope?.active || scope.saving) return { status: 'ignored' };
        scope.saving = true;
        scope.readController?.abort();
        scope.requestId += 1;
        scope.writeController = new AbortController();
        setState(previous => ({ ...previous, isSaving: true, isFetching: false, saveError: null }));
        try {
            try {
                await operation(scope.zoneId, scope.writeController.signal);
            } catch (error) {
                if (!scope.active) return { status: 'ignored' };
                const failure = toApiError(error);
                setState(previous => ({ ...previous, saveError: failure }));
                return { status: 'failed', error: failure };
            }
            if (!scope.active) return { status: 'ignored' };
            // A failed read after a committed write must not be reported as a failed save.
            await load(scope, true);
            if (!scope.active) return { status: 'ignored' };
            try {
                await onChanged?.();
            } catch {
                if (scope.active) {
                    setState(previous => ({
                        ...previous, loadError: new ApiError("Saved, but couldn't refresh the dashboard."),
                    }));
                }
            }
            return scope.active ? { status: 'saved' } : { status: 'ignored' };
        } finally {
            scope.saving = false;
            if (scope.active) setState(previous => ({ ...previous, isSaving: false }));
        }
    }, [load, onChanged]);

    const addEntry = useCallback((entry: ScheduleEntry) =>
        mutate((zone, signal) => addScheduleEntry(zone, entry, signal)), [mutate]);
    const deleteEntry = useCallback((entry: ScheduleEntryKey) =>
        mutate((zone, signal) => deleteScheduleEntry(zone, entry, signal)), [mutate]);

    // Do not expose the previous zone's entries in the render before effects run.
    const visible = state.zoneId === zoneId ? state : initialState(zoneId);
    return {
        entries: visible.entries,
        isLoading: !visible.hasLoaded && visible.isFetching,
        isRefreshing: visible.hasLoaded && visible.isFetching,
        isSaving: visible.isSaving,
        loadError: visible.loadError,
        saveError: visible.saveError,
        refresh, addEntry, deleteEntry,
    };
}
