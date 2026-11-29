# Writr User Flow: Auth to Reaching the App

Verified against `writr/src/main.tsx`, `writr/src/lib/store.ts`, `writr/src/components/login-form.tsx`, and `writr/src/pages/setup.tsx`.

## 1. Auth & Onboarding Flow

```mermaid
flowchart TD
    Boot(["App Launch: /"]) --> CheckToken{"access_token in settings.json<br/>valid (exp > now + 60s)?"}

    CheckToken -- "Yes" --> CheckSetup
    CheckToken -- "No" --> TryRefresh{"refresh_token in Stronghold<br/>-> refreshAuthSession() ok?"}

    TryRefresh -- "Yes" --> CheckSetup
    TryRefresh -- "No" --> Login["/login (AuthLayout)"]

    Login -->|"New user"| Signup["/signup"]
    Login -->|"Reset"| Forgot["/forgot-password"]
    Signup -->|"Verify / Login"| Login

    Login -- "POST /api/auth/login<br/>Save access_token, refresh_token, user_profile" --> CheckSetup{"setup_completed == true<br/>in settings.json?"}

    CheckSetup -- "Yes" --> RequireAuth["requireAuthLoader<br/>Pre-hydrate queryKeys.auth.user()"]
    RequireAuth --> App(["/workspace (App Reached)"])

    CheckSetup -- "No" --> Setup0["/setup: Step 0 Welcome"]
    Setup0 --> Setup1["Step 1: Check Ollama<br/>GET 127.0.0.1:11434/api/tags"]
    Setup1 --> Setup2["Step 2: Pull nomic-embed-text<br/>POST /api/pull"]
    Setup2 --> Setup3["Step 3: Choose AI Mode<br/>Local Ollama OR BYOK Key"]
    Setup3 --> Setup4["Step 4: Ready -> Save setup_config,<br/>BYOK key to Stronghold, setup_completed = true"]
    Setup4 --> App
```

## 2. Step-by-Step Summary

| Stage | Route / Guard | What Happens | Stored State |
|---|---|---|---|
| **1. Boot Gate** | `/` (`rootLoader`) | Checks `access_token` expiry locally (0 ms, offline-safe). If expired, tries `refreshAuthSession()`. | `settings.json` (`access_token`), `vault.hold` (`refresh_token`) |
| **2. Auth Screens** | `/login`, `/signup`, `/forgot-password` (`redirectIfAuthLoader`) | Unauthenticated users sign in via `/api/auth/login` (already signed-in users auto-redirect to `/setup` or `/workspace`). | Saves `access_token`, `refresh_token`, `user_profile` |
| **3. Onboarding** | `/setup` (`requireAuthLoader`) | First-time users complete the 5-step wizard: Ollama check, `nomic-embed-text` pull, Local vs BYOK choice, and save. | `settings.json` (`setup_completed`, `setup_config`), `vault.hold` (`byok_<provider>`) |
| **4. Entering App** | `/workspace` (`requireAuthLoader`) | Verifies session, pre-hydrates cached `user_profile` into TanStack Query, and renders `DashboardLayout` + `WorkspacePage`. | Cached profile in memory + `settings.json` |
