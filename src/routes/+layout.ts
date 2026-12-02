import { browser } from "$app/environment";
import { accessToken } from "$lib/stores/authStore";
import { profileStore } from "$lib/stores/profileStore";
import { apiFetch } from "$lib/api-client";
import { loadCategories } from "$lib/stores/categories.svelte";
import { loadPartners } from "$lib/stores/partners.svelte";
import { base } from "$app/paths";

const PRERENDER = true;
export const prerender = true;
export const ssr = false;
export const trailingSlash = 'always';

// Routes that don't require authentication
const PUBLIC_PATHS = new Set([
    `${base}/login`,
    `${base}/signup`,
]);

function isPublicPath(pathname: string) {
    return PUBLIC_PATHS.has(pathname) || pathname.startsWith(`${base}/benefits/`);
}

export const load = async ({ url }: { url: URL }) => {
    // Skip during prerender (no window) and SSR
    if (!browser || typeof window === 'undefined') return {};

    const pathname = url.pathname;
    const isPublic = isPublicPath(pathname);

    // If we already have a valid access token + profile in memory, nothing to do
    if (accessToken.getToken() && accessToken.isAccessTokenValid() && profileStore.getProfile()) {
        if (isPublic) {
            loadCategories();
            loadPartners();
        }
        return {};
    }

    // Try to restore profile from localStorage for instant UI
    const storedProfile = accessToken.loadProfile();
    if (storedProfile) {
        profileStore.setProfile(storedProfile);
    }

    // If on protected route and no profile, redirect to login
    if (!storedProfile && !isPublic) {
        import("$app/navigation").then(({ goto }) => goto(`${base}/login`));
        return {};
    }

    // Load critical data for public pages
    if (isPublic) {
        loadCategories();
        loadPartners();
    }

    // Verify session with backend via proxy (cookie refresh_token_cecit está en dominio frontend)
    try {
        const res = await apiFetch("auth/refresh", { method: "POST" });
        if (!res.ok) {
            // Refresh failed: clear local state and redirect if on protected route
            accessToken.clear();
            profileStore.clear();
            accessToken.clearProfile();
            if (!isPublic) {
                import("$app/navigation").then(({ goto }) => goto(`${base}/login`));
            }
            return {};
        }
        const { access_token, profile, expires_at } = await res.json().catch(() => ({}));
        if (access_token) {
            // Access token is short-lived (typical JWT ~15min)
            const accessExpiresAt = Date.now() + 15 * 60 * 1000;
            accessToken.setToken(access_token, accessExpiresAt);
        }
        if (profile) {
            profileStore.setProfile(profile);
            accessToken.saveProfile(profile);
        }
    } catch {
        // Refresh failed: clear local state and redirect if on protected route
        accessToken.clear();
        profileStore.clear();
        accessToken.clearProfile();
        if (!isPublic) {
            import("$app/navigation").then(({ goto }) => goto(`${base}/login`));
        }
    }

    return {};
};
