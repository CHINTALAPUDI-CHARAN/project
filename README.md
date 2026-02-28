# Track Core

Internal resource management website with three access levels: **Admin**, **IT Staff**, and **Employee**.

## Quick start

### Backend

```bash
cd backend
npm install
npm run init-db
npm start
```

Runs at `http://localhost:5000`. Default admin: `admin@trackcore.com` / `admin123`.

### Frontend

```bash
cd frontend
npm install
npm start
```

Runs at `http://localhost:3000`. Set `REACT_APP_API_URL=http://localhost:5000/api` if the API is elsewhere.

### Sample data (multiple assets, users, allocations)

From the `backend/` folder:

```bash
npm run seed
```

This adds:

- **Users:** `it@trackcore.com` / `it123` (IT Staff), `charan@trackcore.com` / `emp123` (Employee), `employee2@trackcore.com` / `emp123` (Employee)
- **Assets:** e.g. LAP-001, LAP-002, MON-001, PHN-001, HD-001 (laptops, monitor, phone, storage)
- **Allocations:** LAP-001 and PHN-001 assigned to Charan; LAP-002 to Jane
- **One sample ticket** (Charan, LAP-001, open)

You can then log in as Admin, IT Staff, or Employee and see data in dashboards, Assets, Allocations, Tickets, etc.

### Where is the database?

- **File:** `backend/trackcore.db` (SQLite).
- **Path from project root:** `trackcore/backend/trackcore.db`
- To print the full path: from `backend/` run `npm run db-path`.

**How to view the database:**

1. **DB Browser for SQLite** (free): [https://sqlitebrowser.org/](https://sqlitebrowser.org/) — install, then File → Open → select `backend/trackcore.db`.
2. **VS Code / Cursor:** Install the “SQLite Viewer” or “SQLite” extension, then open `backend/trackcore.db`.
3. **Command line:** e.g. `sqlite3 backend/trackcore.db` then `.tables` to list tables, `SELECT * FROM users;` etc.

## Roles

- **Employee**: Dashboard, My Assets, Raise Ticket, Ticket Status, Profile.
- **IT Staff**: Dashboard, Manage Assets, Assign Assets, Tickets, Maintenance, Reports, Profile.
- **Admin**: Dashboard, Users, Assets, Allocations, Tickets, Reports, Activity Logs, Settings.

## Tech

- **Backend**: Node.js, Express, SQLite, JWT, bcrypt.
- **Frontend**: React 19, React Router, fetch API.

## Troubleshooting

**"Failed to compile" / "ebpackOptionsApply is not defined"** when running `npm start` in `frontend/`

[Console Ninja](https://github.com/wallabyjs/console-ninja?tab=readme-ov-file#how-does-it-work) **patches your locally installed node modules** (e.g. webpack inside `react-scripts`). That can leave broken patches even after you disable the extension or run from an external terminal. Do this in order:

1. **Remove Console Ninja’s patches**  
   - In Cursor: `Ctrl+Shift+P` → run **"Console Ninja: Pause"**.  
   - That removes all patches from node modules ([see their docs](https://github.com/wallabyjs/console-ninja?tab=readme-ov-file#how-does-it-work)).

2. **Clear the frontend build cache**  
   From the `frontend/` folder run:
   ```bash
   npm run clear-cache
   ```
   Or manually: `rmdir /s /q node_modules\.cache` (cmd) or `Remove-Item -Recurse -Force node_modules\.cache` (PowerShell).

3. **Start again**  
   ```bash
   npm start
   ```

If it still fails, **disable the extension** for this workspace (Extensions → Console Ninja → Disable (Workspace)), then repeat steps 2 and 3.

**"Nuclear" clean (when the error persists like a ghost):**  
Console Ninja (or another tool) can leave corrupted hooks or cached build state in `node_modules` and npm’s cache. A full reset often fixes `WebpackOptionsApply is not defined`:

1. **From the `frontend/` folder**, remove deps and lockfile:
   ```bash
   npm run clean-deps
   ```
   Or manually:
   ```bash
   rmdir /s /q node_modules
   del package-lock.json
   ```

2. **Clear npm cache and reinstall:**
   ```bash
   npm cache clean --force
   npm install
   ```

3. **Restart Cursor** (so no extension background process is still attached), then:
   ```bash
   npm start
   ```

Your `package.json` scripts are clean (`"start": "react-scripts start"` with no console-ninja or other prefix). If the error still appears after this, try opening the project in a different folder or after a full Cursor restart.
