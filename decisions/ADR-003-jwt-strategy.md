# ADR-003: JWT Authentication Strategy — Access + Refresh Token Pair

**Date:** 2026-05-31  
**Status:** Accepted

## Decision
Use a **short-lived access token (15 min)** stored in Zustand memory + a **long-lived refresh token (7 days)** stored in an `httpOnly` cookie.

## Context
This is a medical billing application handling sensitive inventory and financial data. Proper token security matters.

## Alternatives Considered
- **Single long-lived JWT in localStorage**: Simple but XSS-vulnerable — any injected script can steal the token. Sessions last until expiry with no revocation path.
- **Session-based auth (express-session + cookie)**: Stateful server sessions require Redis or DB session store; adds infrastructure complexity for a single-admin app.

## Rationale
The chosen approach:
- **Access token**: Short-lived (15 min), passed as `Authorization: Bearer <token>` header. Stored in Zustand memory only — not accessible to XSS scripts. Lost on page refresh (by design).
- **Refresh token**: Long-lived (7 days), stored in `httpOnly; Secure; SameSite=Strict` cookie. JavaScript cannot read it. Stored hashed in the `users.refresh_token` DB column for server-side revocation.
- **Silent refresh**: The Axios interceptor in `api.js` catches 401 responses, calls `POST /api/auth/refresh` (which reads the cookie automatically), stores the new access token in Zustand, and retries the original request. The user never sees a login prompt mid-session.
- **Logout**: Clears the refresh cookie server-side + nulls `users.refresh_token` in DB.

## Implementation Notes
```
POST /api/auth/login    → returns { accessToken, user } + sets refresh cookie
POST /api/auth/refresh  → reads cookie → returns { accessToken }
POST /api/auth/logout   → clears cookie + nulls DB refresh_token
```
Axios interceptor in `frontend/src/services/api.js`:
1. Attach `Authorization: Bearer <accessToken>` from `useAuthStore`
2. On 401 → call `/refresh` → update `authStore.accessToken` → retry original request
3. On refresh failure → call `authStore.clearAuth()` → redirect to `/login`

## Consequences
- `cookie-parser` middleware required in Express
- `sameSite: 'strict'` cookie prevents CSRF on same-origin requests
- `credentials: true` required on both CORS config (backend) and Axios config (frontend)
