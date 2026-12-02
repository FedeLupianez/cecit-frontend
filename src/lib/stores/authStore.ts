import { get, writable } from "svelte/store";
import { browser } from "$app/environment";
import type { Profile } from "$lib/stores/profileStore";

const PROFILE_KEY = "cecit_auth";

function createAuthStore() {
    const { subscribe, set } = writable<string | null>(null);
    let accessTokenExpiresAt = 0;

    return {
        subscribe,
        setToken: (token: string, expiresAt?: number) => {
            if (expiresAt) accessTokenExpiresAt = expiresAt;
            set(token);
        },
        clear: () => {
            accessTokenExpiresAt = 0;
            set(null);
        },
        getToken: () => get({ subscribe }),
        getAccessTokenExpiresAt: () => accessTokenExpiresAt,
        isAccessTokenValid: () => accessTokenExpiresAt > Date.now(),
        // localStorage helpers - SOLO profile para UI instantánea al recargar
        saveProfile: (profile: Profile) => {
            if (!browser) return;
            localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
        },
        loadProfile: (): Profile | null => {
            if (!browser) return null;
            try {
                const raw = localStorage.getItem(PROFILE_KEY);
                return raw ? JSON.parse(raw) : null;
            } catch {
                return null;
            }
        },
        clearProfile: () => {
            if (!browser) return;
            localStorage.removeItem(PROFILE_KEY);
        }
    }
}

export const accessToken = createAuthStore();
