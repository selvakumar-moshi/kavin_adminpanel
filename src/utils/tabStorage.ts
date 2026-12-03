import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

// The open tab of each page is kept in sessionStorage under `activeTab:<route path>:<scope>`, so a page that reloads
// or re-mounts (after a create / update, a refresh) opens on the tab the user was on. Moving to another route drops the
// old route's tabs, and logging out drops them all.
const TAB_KEY_PREFIX = 'activeTab:';

const storageKey = (path: string, scope: string) => `${TAB_KEY_PREFIX}${path}:${scope}`;

const readStoredTab = (path: string, scope: string): string | null => {
    try {
        return sessionStorage.getItem(storageKey(path, scope));
    } catch {
        return null;
    }
};

const writeStoredTab = (path: string, scope: string, value: string) => {
    try {
        sessionStorage.setItem(storageKey(path, scope), value);
    } catch {
        // storage unavailable (private mode / quota): the tab just isn't remembered
    }
};

const removeKeys = (shouldRemove: (key: string) => boolean) => {
    try {
        const keys: string[] = [];
        for (let i = 0; i < sessionStorage.length; i += 1) {
            const key = sessionStorage.key(i);
            if (key && key.startsWith(TAB_KEY_PREFIX) && shouldRemove(key)) keys.push(key);
        }
        keys.forEach((key) => sessionStorage.removeItem(key));
    } catch {
        // nothing to clear
    }
};

/** Drops the stored tabs of every route except `path` (called when the route changes). */
export const clearTabsExcept = (path: string) => {
    const keep = `${TAB_KEY_PREFIX}${path}:`;
    removeKeys((key) => !key.startsWith(keep));
};

/** Drops every stored tab (called on logout / when the session ends). */
export const clearAllTabs = () => removeKeys(() => true);

/**
 * `useState` for a page's active tab that is remembered per route in sessionStorage.
 * - `scope` tells apart several tab sets on one page ('tab', 'mainTab' ...).
 * - A stored value is only used while it is one of `validKeys` (when given), so a renamed tab can't leave the page blank.
 * - `ignoreStored` starts from `initial` regardless (e.g. a page opened with an explicit tab in its navigation state).
 */
export const usePersistedTab = (
    scope: string,
    initial: string,
    validKeys?: string[],
    ignoreStored = false
): [string, (tab: string) => void] => {
    const { pathname } = useLocation();

    const [tab, setTabState] = useState(() => {
        if (ignoreStored) return initial;
        const stored = readStoredTab(pathname, scope);
        return stored && (!validKeys || validKeys.includes(stored)) ? stored : initial;
    });

    // Keep the open tab stored (also covers a tab opened from navigation state)
    useEffect(() => {
        writeStoredTab(pathname, scope, tab);
    }, [pathname, scope, tab]);

    const setTab = useCallback((next: string) => setTabState(next), []);
    return [tab, setTab];
};
