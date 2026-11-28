<script lang="ts">
    import { accessToken } from "$lib/stores/authStore";
    import { profileStore } from "$lib/stores/profileStore";
    import { goto } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import { base } from "$app/paths";
    import { apiFetch } from "$lib/api-client";
    import { Eye, EyeOff } from "lucide-svelte";

    let email = $state("");
    let password = $state("");
    let showPassword = $state(false);
    let error = $state("");
    const passwdError = "Ingresa una contraseña";
    const emailError = "Ingresa un correo electrónico válido.";
    let loading: boolean = $state(false);
    let errorTimeout: ReturnType<typeof setTimeout> | undefined;

    async function login(e: Event) {
        e.preventDefault();
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!regex.test(email)) {
            error = emailError;
            toast.error(emailError);
            return;
        }
        if (!password) {
            error = passwdError;
            toast.error(passwdError);
            return;
        }
        error = "";

        try {
            loading = true;
            const response = await apiFetch("/auth/login", {
                method: "POST",
                body: JSON.stringify({ email: email, password: password }),
            });
            if (!response.ok)
                throw new Error(`Response status : ${response.status}`);
            const result = await response.json();
            if (result?.access_token) accessToken.setToken(result.access_token);

            const hasProfileFromLogin = result?.profile && result?.expires_at;
            if (hasProfileFromLogin) {
                profileStore.setProfile(result.profile);
                const expiresAt = new Date(result.expires_at).getTime();
                accessToken.saveAuth(result.profile, expiresAt);
            } else {
                try {
                    const refreshRes = await apiFetch("/auth/refresh", {
                        method: "POST",
                    });
                    if (refreshRes.ok) {
                        const { access_token, profile, expires_at } =
                            await refreshRes.json();
                        if (access_token) accessToken.setToken(access_token);
                        if (profile) {
                            profileStore.setProfile(profile);
                            const expiresAt = expires_at
                                ? new Date(expires_at).getTime()
                                : Date.now() + 7 * 24 * 60 * 60 * 1000;
                            accessToken.saveAuth(profile, expiresAt);
                        }
                    }
                } catch {
                    // Si falla, el layout lo manejará
                }
            }

            toast.success("Sesión iniciada correctamente");
            await goto("/");
        } catch (rerror) {
            error = "Credenciales Inválidas";
            toast.error("Credenciales Inválidas");
            console.log(rerror);
            if (errorTimeout) clearTimeout(errorTimeout);
            errorTimeout = setTimeout(() => {
                error = "";
            }, 3000);
        } finally {
            loading = false;
        }
    }
</script>

<svelte:head>
    <title>CeCIT Login</title>
</svelte:head>

<section class="login-page">
    <div class="login-card">
        <div class="left">
            <p class="title">¡Hola!</p>
            <p class="text">Bienvenido nuevamente.</p>
            <p class="text">Ingresa los datos para iniciar sesión</p>
            <p class="signup-text">
                ¿No tenés cuenta?
                <a href={`${base}/signup`} class="signup-link">Creá tu cuenta</a
                >
            </p>
        </div>
        <form onsubmit={login} class="right" novalidate>
            <input
                bind:value={email}
                oninput={() => (error = "")}
                type="email"
                placeholder="Tu correo electrónico..."
                class="login"
                class:loginerror={error === emailError}
                required
            />

            <div class="password-input-wrapper">
                <input
                    bind:value={password}
                    oninput={() => (error = "")}
                    type={showPassword ? "text" : "password"}
                    placeholder="Tu contraseña..."
                    class="login"
                    class:loginerror={error === passwdError}
                    required
                />
                <button
                    type="button"
                    class="password-toggle"
                    onclick={() => (showPassword = !showPassword)}
                    aria-label={showPassword
                        ? "Ocultar contraseña"
                        : "Mostrar contraseña"}
                >
                    {#if showPassword}
                        <EyeOff size={20} />
                    {:else}
                        <Eye size={20} />
                    {/if}
                </button>
            </div>

            {#if loading}
                <div class="loading-container" role="status">
                    <div class="spinner" aria-hidden="true"></div>
                    <p>Iniciando Sesión...</p>
                </div>
            {:else}
                <button type="submit">Iniciar Sesión</button>
            {/if}
        </form>
    </div>
</section>

<style>
    .loading-container {
        grid-column: 1 / -1;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 16px;
        color: #151535;
        font-size: 16px;
        font-weight: 600;
    }

    .spinner {
        width: 48px;
        height: 48px;
        border: 5px solid #e0e0e0;
        border-top-color: #151535;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }

    .login-page {
        min-height: 90vh;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .login-card {
        width: 60%;
        height: 50vh;

        background: white;

        padding: 1rem;
        height: 23rem;
        border-radius: 20px;
        border: solid 1px black;
        display: flex;
        flex-direction: row;
        box-shadow: 0 0 50px 5px rgba(0, 0, 0, 0.2);
    }

    .left,
    .right {
        display: flex;
        flex-direction: column;
        justify-content: start;
    }

    .left {
        padding-left: 2rem;
        padding-top: 1rem;
        padding-right: 2rem;
        flex-wrap: wrap;
        max-width: 50%;
        align-items: flex-start;
    }

    .right {
        align-items: start;
        justify-content: center;
        width: 40%;
        gap: 1rem;
    }

    .title {
        font-size: 3rem;
        font-weight: bold;
        margin-top: 0;
        margin-bottom: 0.7rem;
        padding: 0;
    }

    .text {
        font-size: 2rem;
        padding: 0;
        margin: 0;
    }

    .signup-text {
        margin: 1.2rem 0 0;
        padding: 0;
        font-size: 1.1rem;
        color: #333;
    }

    .signup-link {
        color: var(--primary-blue);
        font-weight: 700;
        text-decoration: underline;
        text-underline-offset: 3px;
    }

    .signup-link:hover {
        color: var(--primary-blue-light);
    }

    .login {
        width: 100%;
        padding: 1rem;

        border-radius: 12px;
        border: 1px solid black;
        font-size: 1rem;
    }

    .login:focus {
        border: 1px solid white;
    }

    button {
        width: 10rem;

        padding: 15px;

        border: none;
        border-radius: 12px;

        background: var(--primary-blue);
        color: white;

        font-size: 16px;
        border: 1px solid var(--primary-blue);
    }

    button:hover {
        cursor: pointer;
        background: var(--primary-blue-light);
        border: 1px solid var(--primary-blue-light);
    }

    .error-box {
        color: #b71c1c;
        font-weight: 500;
        font-size: 0.95rem;
        padding: 0.6rem 1rem;
        border-radius: 10px;
        background: #ffebee;
        border: 1px solid #ef9a9a;
        display: inline-block
        animation: shake 0.4s ease;
        max-width: 100%;
        word-break: break-word;
    }

    @keyframes shake {
        0%,
        100% {
            transform: translateX(0);
        }
        25% {
            transform: translateX(-4px);
        }
        50% {
            transform: translateX(4px);
        }
        75% {
            transform: translateX(-2px);
        }
    }

    .loginerror {
        color: #d32f2f;
        border: 1px solid #d32f2f;
    }

    .password-input-wrapper {
        position: relative;
        display: flex;
        align-items: center;
        width: 100%;
    }

    .password-input-wrapper input {
        width: 100%;
        padding-right: 45px;
    }

    .password-toggle {
        width: 36px;
        height: 36px;
        position: absolute;
        right: 12px;
        top: 50%;
        transform: translateY(-50%);

        display: flex;
        align-items: center;
        justify-content: center;

        background: transparent;
        border: none;
        padding: 4px;
        cursor: pointer;
        color: rgb(25 25 79 / 30%);
    }
    .password-toggle:hover {
        color: var(--primary-blue);
        background: #eef0f7;
    }
    .password-toggle:focus-visible {
        outline: none;
        box-shadow: 0 0 0 2px rgb(25 25 79 / 30%);
    }

    @media (max-width: 700px) {
        .login-card {
            width: 92%;
            height: auto;
            flex-direction: column;
            padding: 1.5rem;
        }

        .left,
        .right {
            max-width: 100%;
            width: 100%;
        }

        .left {
            padding: 0;
            margin-bottom: 1.5rem;
            align-items: center;
            text-align: center;
        }

        .right {
            align-items: stretch;
        }

        .title {
            font-size: 2.2rem;
        }

        .text {
            font-size: 1.4rem;
        }

        button {
            width: 100%;
        }
    }
</style>
