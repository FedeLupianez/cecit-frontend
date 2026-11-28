import { browser } from "$app/environment";
import { accessToken } from "$lib/stores/authStore";
import { profileStore } from "$lib/stores/profileStore";
import { apiFetch } from "$lib/api-client";
import { loadCategories } from "$lib/stores/categories.svelte";
import { loadPartners } from "$lib/stores/partners.svelte";
import { base } from "$app/paths";
import { redirect } from "@sveltejs/kit";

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

    // If we already have token + profile in memory, nothing to do
    if (accessToken.getToken() && profileStore.getProfile()) {
        if (isPublic) {
            loadCategories();
            loadPartners();
        }
        return {};
    }

    // Try to restore from localStorage first (instant UI)
    const stored = accessToken.loadAuth();
    if (!stored && !isPublic) {
        import("$app/navigation").then(({ goto }) => goto(`${base}/login`));
        return {}
    }
    if (accessToken.isAuthValid(stored)) {
        // Restore profile immediately for instant authenticated UI
        profileStore.setProfile(stored!.profile);

        // Load critical data for public pages
        if (isPublic) {
            loadCategories();
            loadPartners();
        }

        // Verify session with backend and get fresh token (await to ensure token is ready for page load)
        try {
            const res = await apiFetch("/auth/refresh", { method: "POST" });
            if (!res.ok) { import("$app/navigation").then(({ goto }) => goto(`${base}/login`)); }
            ;
            const { access_token, profile, expires_at } = await res.json().catch(() => ({}));
            if (access_token) accessToken.setToken(access_token);
            if (profile) {
                profileStore.setProfile(profile);
                const expiresAt = expires_at ? new Date(expires_at).getTime() : Date.now() + 7 * 24 * 60 * 60 * 1000;
                accessToken.saveAuth(profile, expiresAt);
            }
        } catch {
            // Refresh failed: clear local state and redirect if on protected route
            accessToken.clear();
            profileStore.clear();
            accessToken.clearAuth();
            if (!isPublic) {
                import("$app/navigation").then(({ goto }) => goto(`${base}/login`));
            }
        }

        return {};
    } else if (!isPublic) {
        // Invalid/no auth on protected route -> redirect
        import("$app/navigation").then(({ goto }) => goto(`${base}/login`));
    }
    return {};
};
