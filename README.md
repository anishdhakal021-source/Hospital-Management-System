# Hospital Management System

A full-stack hospital management application with a Django REST Framework backend and a React (Vite) frontend. It centralises patients, doctors, appointments, clinical records, pharmacy, billing and payments behind role-based access.

## Features

- **Users & authentication** — JWT access/refresh tokens, registration and role-based access (`ADMIN`, `DOCTOR`, `RECEPTIONIST`, `PHARMACIST`, `ACCOUNTANT`, `PATIENT`).
- **Patients** — patient profiles, registration and patient-facing views.
- **Doctors** — doctor profiles, registration and management.
- **Departments** — department records and activation status.
- **Appointments** — scheduling and role-aware appointment creation.
- **Medical records** — diagnosis/notes, filtered by patient and doctor.
- **Prescriptions** — prescriptions and prescription items.
- **Medicines & dispensing** — medicines, batches and dispensing records.
- **Billing** — invoices and invoice items, with totals calculated by the backend.
- **Payments** — payments recorded against invoices; invoice status updates automatically. Patients can view their own bills and pay them from the patient portal.

## Technologies

| Layer | Stack |
| --- | --- |
| Backend | Python 3.12+, Django 6.1, Django REST Framework, SimpleJWT, django-cors-headers |
| Frontend | React 19, Vite 8, React Router, TanStack Query, Axios, Tailwind CSS, Lucide icons |
| Database | SQLite (default), managed by Django migrations |
| Tooling | ESLint, npm scripts |

## Project layout

```
Hospital-Management-System/
├── backend/          # Django project (config/) and apps/ modules
│   ├── requirements.txt
│   └── manage.py
└── Frontend/         # React + Vite application
    ├── package.json
    └── src/
```

## Backend setup

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

The API is then available at `http://localhost:8000/api/`.

Useful checks and tests:

```powershell
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
```

## Frontend setup

```powershell
cd Frontend
npm install
npm run dev
```

The app runs at `http://localhost:5173`. The frontend calls `http://localhost:8000/api` by default; override it with a `.env` file:

```
VITE_API_URL=http://localhost:8000/api
```

Other scripts: `npm run build`, `npm run preview`, `npm run lint`.

## Database and migrations

- The default database is `backend/db.sqlite3` and is created by `python manage.py migrate`.
- Migration files live in `backend/apps/<module>/migrations/`.
- After changing a model, run `python manage.py makemigrations` and then `python manage.py migrate`.
- The repository does not track `db.sqlite3`; create a local database during setup. If a demo database is supplied, treat it as sample data only and do not include real user information.

## Login and accounts

- Log in from `/login` with a username and password. Authentication uses JWT access tokens stored by the frontend.
- Patients can self-register from `/register` (calls `/api/patients/register/`).
- Create staff/admin accounts with `python manage.py createsuperuser`, then set the account's `role` from the Django admin (`/admin/`) or update it through the users API.
- Demo accounts: none are bundled. Create the accounts you need locally.

## Main API routes

| Prefix | Module |
| --- | --- |
| `/api/users/` | Users, `me/`, `login/`, `token/refresh/` |
| `/api/patients/` | Patients and `register/` |
| `/api/departments/` | Departments |
| `/api/doctors/` | Doctors |
| `/api/appointments/` | Appointments |
| `/api/medical-records/` | Medical records |
| `/api/prescriptions/` | Prescriptions and items |
| `/api/medicines/` | Medicines and batches |
| `/api/dispensing/` | Dispensing |
| `/api/billing/` | Invoices and invoice items |
| `/api/payments/` | Payments |

## Configuration

Development defaults are set for local use. Configure these environment variables before deploying:

| Variable | Purpose | Default |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | Secret key | development-only fallback |
| `DJANGO_DEBUG` | Debug mode | `True` |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hosts | `localhost,127.0.0.1` |
| `VITE_API_URL` | Backend API URL (frontend) | `http://localhost:8000/api` |

Use a real secret key, set `DJANGO_DEBUG=False`, configure `ALLOWED_HOSTS`, and use a production database before deployment. Do not commit `.env` files.

## Screenshots

Add application screenshots here (for example under `docs/screenshots/`) before final submission: login/dashboard, patient list, appointments, prescription, billing and the patient bill/payment screens.

## Packaging notes

When creating a submission ZIP, exclude generated dependencies and local data:

- `backend/.venv/`
- `Frontend/node_modules/`
- `Frontend/dist/`
- `backend/db.sqlite3` (unless demo data is intentionally included)
- `.env` files

Include `backend/requirements.txt` and `Frontend/package.json` so dependencies can be reinstalled cleanly.
