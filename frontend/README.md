# Haven — Rental Property Management

## Run locally

1. Start the FastAPI backend and PostgreSQL using the backend's existing setup.
2. From this directory, install frontend dependencies and configure the API proxy:

   ```powershell
   npm install
   Copy-Item .env.example .env
   ```

3. If FastAPI is not listening at `http://127.0.0.1:8000`, update `VITE_BACKEND_PROXY` in `.env`.
4. Start Vite:

   ```powershell
   npm run dev
   ```

The default `VITE_API_URL=/api` uses the Vite development proxy, which removes `/api` and forwards requests to FastAPI. For a deployed frontend, set `VITE_API_URL` to the API's public base URL and configure a same-origin reverse proxy or backend CORS policy. The existing FastAPI app does not configure CORS.

## Accounts and access

- Tenant accounts can be created through the registration page. Owners add the tenant profile using the account ID supplied by the tenant.
- Owner accounts are created by an Admin from User Management.
- There is no hardcoded default Admin account. To create the first Admin, run `.\venv\Scripts\python.exe create_admin.py` from the `backend` directory after configuring the backend environment and initializing its database roles. The command prompts for the account details and password, requires an explicit confirmation before inserting, and refuses to run if an Admin already exists. It does not create tables or roles.
- The frontend reads the role from `GET /auth/profile`; users are redirected to the matching dashboard.
- The access token stays in memory. The refresh token is kept in `sessionStorage` and sent to the backend's `/auth/refresh` and `/auth/logout` endpoints.
- The existing API expects access tokens as a `token` query parameter; the centralized Axios client supplies it for authenticated requests.

The app only displays records returned by backend APIs. Owner dashboards calculate summaries from Owner-scoped endpoints; Tenant views use the `/my` endpoints.
