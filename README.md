# LifeLink — Smart Blood Donation and Intelligent Donor Matching System

A full-stack ICT Expo 5.0 software engineering project based on the supplied project proposal (TICT3153, registration 2022/ICTS/112).

LifeLink coordinates blood requests and potential donors in Sri Lanka. It supports verified users, blood-bank staff and administrators. All data provided by the seed command is fictional. This is an educational prototype, not a medical device, blood-bank clinical system or emergency service.

## Live web app

[Open LifeLink](https://lifelink-ict-112.web.app/) or select **Try a demo account** for a sample dashboard. The hosted app uses Firebase Authentication and Firestore. See [WEB.md](WEB.md) for deployment details. The local demo uses a separate Flask backend and SQLite database.

## 1. Quick start (Windows, easiest)

1. Clone or download the repository and open the project folder.
2. Install Python 3.10 or later from https://www.python.org/downloads/ (tick **Add Python to PATH**).
3. Double-click **start_demo.bat**. It creates a Python virtual environment, installs backend packages and prepares a separate local SQLite demonstration database with fictional data. Leave the console open.
4. Open **http://127.0.0.1:5000** in your browser.
5. Select **Try a demo account**, then choose a role. No database server or Node.js is required for this quick-start path because the compiled React frontend is also included.

Internet is needed to install packages initially. OpenStreetMap tiles and optional web fonts require internet; the donor list remains usable without them.

Demo accounts (all have password **LifeLinkDemo123!**):

| Role | Email |
|---|---|
| Administrator | admin@lifelink.test |
| Hospital / blood-bank staff | staff@lifelink.test |
| Authorized requester | requester@lifelink.test |
| Blood donor | donor@lifelink.test |

Do not use these credentials or sample accounts in a real deployment. They work only after a demo seed. Additional fictional email addresses are in backend/seed.py.

On macOS/Linux: in a terminal run `bash start_demo.sh` from the LifeLink folder.

## 2. Required stack and project folders

- React 18 + Vite, HTML, CSS, JavaScript, Lucide icons
- Flask REST-style JSON API, Python, SQLAlchemy ORM
- MySQL via PyMySQL (SQLite for local demo)
- Leaflet + OpenStreetMap
- In-app notifications, stored in the database

```
LifeLink/
  README.md
  start_demo.bat / start_demo.sh
  backend/
    app.py                  # API, role permissions, application and CLI
    models.py               # SQLAlchemy tables and relationships
    matching.py             # district coordinates and transparent rankings
    seed.py                 # fictional demo data
    requirements.txt
    .env.example
    tests/test_workflow.py   # automated workflow tests
  frontend/
    src/main.jsx            # React interface and page components
    src/api.js              # API client and CSRF handling
    src/styles.css          # responsive interface styling
    index.html
    package.json / package-lock.json
    vite.config.js
    dist/                   # compiled frontend, served by Flask
  database/
    create_database.sql
    schema.sql              # MySQL DDL equivalent to ORM models
  docs/
    PROJECT_GUIDE.md        # architecture, matching, API, test plan
```

## 3. Set up the MySQL database (proposal stack)

Requirements: Python 3.10+, MySQL 8.x, MySQL Workbench or another SQL client. Node.js 20+ is needed for editing/rebuilding frontend source (not for running the included dist).

**Windows commands** — open VS Code with the extracted LifeLink folder.

1. In MySQL Workbench, connect to your local server as an administrator and execute database/create_database.sql (database creation). Uncomment and edit the CREATE USER and GRANT examples with a strong private password. Alternatively, manually create the database named lifelink and a user with permissions on it. Avoid using a root account for the app.
2. In the LifeLink root terminal:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
```

3. Edit backend/.env. Set DATABASE_URL to your actual database credentials; URL-encode special characters within the password. For example:

```dotenv
DATABASE_URL=mysql+pymysql://lifelink:YOUR_URL_ENCODED_PASSWORD@127.0.0.1:3306/lifelink?charset=utf8mb4
SECRET_KEY=YOUR_RANDOM_SECRET
SESSION_COOKIE_SECURE=false
DEMO_MODE=true
```

Generate a random secret with `python -c "import secrets; print(secrets.token_hex(32))"`. Do not commit the .env file. DEMO_MODE only controls display of demo login shortcuts.

4. Initialize and seed **an empty demonstration database only**:

```powershell
cd backend
..\.venv\Scripts\python.exe -m flask --app app init-db
..\.venv\Scripts\python.exe -m flask --app app seed-demo
..\.venv\Scripts\python.exe -m flask --app app run --host=127.0.0.1 --port=5000
```

Open http://127.0.0.1:5000. The ORM creates the MySQL tables; schema.sql is included for inspection or a fresh manual import. Do not import schema.sql repeatedly because its named index statements are intended for one-time setup. Use init-db for normal startup. The scripts do not overwrite existing user records.

For a blank database without demo users: set DEMO_MODE=false, initialize with init-db, then run `..\.venv\Scripts\python.exe -m flask --app app create-staff` and follow prompts to create admin/staff accounts. Public registration supports donor and requester roles only. Staff accounts may only be created using the trusted CLI.

Mac/Linux: use `python3 -m venv .venv`, `.venv/bin/python`, and `cp backend/.env.example backend/.env`; from backend use `../.venv/bin/python`.

## 4. Development mode

Use two terminals, keeping the Flask API running on port 5000.

```powershell
# Terminal 1, LifeLink/backend
..\.venv\Scripts\python.exe -m flask --app app run --port=5000
```

```powershell
# Terminal 2, LifeLink/frontend
npm ci
npm run dev
```

Open the URL Vite prints (usually http://127.0.0.1:5173). Vite proxies /api to Flask. After frontend edits, run `npm run build` in frontend to regenerate dist for the single-server version.

To use SQLite manually, leave DATABASE_URL empty; the default is backend/lifelink.db. Run init-db then seed-demo on the empty database. Set DEMO_MODE=true in .env to show demo shortcuts. The quick-start scripts intentionally use a different isolated database in backend/instance/lifelink-demo.db.

## 5. Demonstrate the system

1. Sign in as requester. Submit a new blood request, then see its pending state.
2. Sign out and sign in as staff. Review the request and approve it. The new status is open.
3. View potential matches. The system ranks verified, available donors with the same recorded blood group, preference for the same district, and willingness to attend screening. Invite a matching donor.
4. Sign in as that donor. Read the notification; go to Invitations and accept or decline.
5. Sign back in as staff. Once the fictional hospital donation is confirmed, use Invitations → Record donation, select the date and check confirmation. Mark the request fulfilled from Blood requests when appropriate.
6. Sign in as admin and view User management. Verify a pending demo donor/requester account. Search the donor directory by blood group or district, including the map.
7. In the donor account, change availability in My profile; unavailable donors are excluded from matching. Donation history shows only staff-recorded completed donations.

### New users

Register as a donor or requester; a new account is unverified. Staff or admin can verify accounts through User management. Verified requesters can submit requests; staff approve each requester-submitted request. Verification is administrative only, not a medical determination.

## 6. Tests

From backend with dependencies installed:

```powershell
..\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Tests use a clean temporary in-memory SQLite database and do not mutate your data. They cover registration restrictions, account verification, role permissions, matching, privacy, invitation and donation flow, notifications, and request status.

## 7. Limitations / responsible use

- This is a student prototype, tested with SQLite; MySQL schema and connection support are provided, but a live MySQL service was not available in the build environment.
- Matches are not clinical compatibility or eligibility advice. There are no clinical rules, transport, transfusion, or donor clearance. All actual donations must follow qualified hospital/blood-bank procedures.
- District centres, not actual home addresses, are plotted on the map.
- In-app notifications are implemented; email and SMS delivery are not implemented in this version.
- No real patient information is needed. Do not put names, medical records or clinical details in notes. The application uses password hashing, server-side authorization, CSRF checks and session cookies, but requires further security/privacy review before real deployment: HTTPS, stable private secret, rate limiting, password resets, audit logs, backups, retention rules, independent server-side security testing and verification procedures.
- Flask's built-in server is a local development server. Use a production WSGI server and HTTPS reverse proxy for any deployment. Disable demo logins and use a new empty database with private staff credentials.
- No email identity verification or automated donor medical screening is implemented. Staff verification is manual.
