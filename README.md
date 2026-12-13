# Taskflow

Taskflow is a responsive to-do list web app. Its React/Vite frontend uses a Django REST API for accounts, sessions, lists, and tasks. Lists and tasks are stored in the server-side database and are private to the account that created them.

## Features

- Create an account, sign in, and sign out using server-side sessions.
- Create, rename, and delete lists.
- Add, edit, complete/reopen, filter, and delete tasks.
- Live list/task counts, with completed tasks shown differently.
- Per-user ownership checks, CSRF protection, and Django password hashing.
- About and Contact pages; Contact opens an email draft to `taskflow@gmail.com`.

## Technology

- Frontend: React, Vite, JavaScript, and Font Awesome icons.
- Backend: Python, Django, Django REST Framework.
- Databases: local SQLite or PostgreSQL/Supabase via `DATABASE_URL`.

When `DATABASE_URL` is configured for Supabase, Django stores registered user
records in that PostgreSQL database. Passwords are stored as Django password
hashes, never as plaintext. Sign-in verifies the submitted password against
the stored hash.

## Run locally on Windows

You need Python and Node.js LTS installed. **Keep the backend and frontend running in two separate terminals.** Open a terminal in the repository folder `Taskflow`.

### 1. Start the Django backend

```powershell
cd backend
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

The backend API runs at `http://127.0.0.1:8000`.

### 2. Start the React frontend

In a second terminal, from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, normally **http://127.0.0.1:5173/**. The Vite server proxies `/api` requests to Django, so both servers need to stay running. `python manage.py runserver` alone starts the API, not the website.

### If Windows says `npm` is not recognized

Node.js may have been installed after the current VS Code terminal opened. Close that terminal, open a new one (or restart VS Code), then check:

```powershell
node --version
npm --version
```

If either command is still missing, install the Node.js LTS release from [nodejs.org](https://nodejs.org/en/download), then restart VS Code. Alternatively, in a new terminal invoke npm by its default Windows install path:

```powershell
& "C:\Program Files\nodejs\npm.cmd" install
& "C:\Program Files\nodejs\npm.cmd" run dev
```

Run those commands after `cd frontend`. If Node.js was installed in a different location, use that install's `npm.cmd` path.

### VS Code tasks

This repository includes background tasks for both servers. In VS Code, use **Terminal → Run Task…**, then start **Taskflow Django backend** and **Taskflow Vite frontend**. Open `http://127.0.0.1:5173/` once Vite reports that it is ready.

## Sign in and try the app

On the landing page choose **Create account**, submit your name, email, and password, and the app will sign you in and open your dashboard. Or choose **Sign in** if you already registered. From the dashboard, create a list, open it, then add and complete tasks. The selected Django database stores the account and app data: SQLite at `backend/db.sqlite3` or the configured Supabase project.

## Environment configuration

Copy `backend/.env.example` to `backend/.env` for local configuration. The
backend chooses a database with `DJANGO_DATABASE`. Select one of these values
in `backend/.env`:

- `DJANGO_DATABASE=supabase`: require `DATABASE_URL` and connect Django to
  Supabase. Use this mode to sign in locally with accounts already saved there.
- `DJANGO_DATABASE=sqlite`: force local SQLite, even if a Supabase URL is set.
- `DJANGO_DATABASE=auto` (default): use Supabase when `DATABASE_URL` is set;
  otherwise use `backend/db.sqlite3`.

Set `DJANGO_DATABASE` in the ignored `backend/.env` file and restart Django
after switching. `frontend/.env` is not needed: the frontend continues to call
the local Django API through `/api`, and Django selects the database. SQLite
and Supabase are alternative database targets for a backend run; SQLite does
not automatically copy or synchronize Supabase accounts. Never commit `.env`
files or database credentials.

## API routes

- `GET /api/auth/csrf/`, `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/logout/`, `GET /api/auth/me/`
- `GET|POST /api/lists/`, `GET|PATCH|DELETE /api/lists/{id}/`
- `GET|POST /api/lists/{id}/items/`, `PATCH|DELETE /api/items/{id}/`

Protected API operations use Django session cookies and CSRF tokens. List and task queries are scoped to the signed-in user; inaccessible records return 404.

## Tests

From `backend`, run:

```powershell
python manage.py test
```

The API tests cover auth and session behavior, CSRF protection, ownership isolation, task updates, and task counts.

## Deploy frontend and backend together on Vercel

The root `vercel.json` configures two Vercel Services in one project. It sends
`/api/*` requests to Django and all other requests to the Vite frontend. The
frontend uses relative `/api` URLs, so browser requests, session cookies, and
CSRF tokens stay on the same HTTPS origin. Vercel Services are currently in
beta; confirm that the feature is available for your Vercel account.

1. Create a Supabase project and copy its PostgreSQL connection-pooler URI
   (Session mode is the safer choice for Django). Keep its password private.
2. Import the repository root into Vercel so it reads the root `vercel.json`.
   Do not set `frontend` or `backend` as the Vercel project root.
3. Add these Vercel environment variables for Preview and Production:
   - `DATABASE_URL`: Supabase PostgreSQL pooler URI, including
     `?sslmode=require`.
   - `DJANGO_SECRET_KEY`: a new, long, random Django secret (not the local
     development value).
   - `DJANGO_DEBUG`: `false`.
   - `DJANGO_ALLOWED_HOSTS`: `.vercel.app` and your custom domain hostnames,
     comma-separated, without a scheme.
   - `CSRF_TRUSTED_ORIGINS`: your deployed HTTPS origins, comma-separated,
     including scheme, for example `https://your-app.vercel.app`.
4. Apply migrations against the Supabase database before accepting traffic.
   With the same production variables available in a trusted local shell,
   run `python manage.py migrate` from `backend`. Never commit the connection
   URI or production secrets.
5. Deploy from the Vercel project and check the deployment logs, then verify
   registration, sign-in, list/task creation, and sign-out on the deployed
   domain.

Production settings reject missing PostgreSQL configuration and SQLite when
`DEBUG=false`, rather than deploying with an ephemeral database. The database
must be reachable and its migrations must be applied before the app is
production-ready. Supabase/Vercel project credentials and deployment state
cannot be provisioned by this repository.