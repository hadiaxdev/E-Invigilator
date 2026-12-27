# Backend

The Express and MongoDB server between the dashboard, the mobile app and the AI service.

```
Dashboard / mobile app  <-->  this backend + MongoDB  <-->  AI service  <-->  camera
```

## Start for the first time (Windows PowerShell)

1. Install [Node.js](https://nodejs.org) 22.12 or newer. Check with `node -v`.
2. Install [MongoDB Community Server](https://www.mongodb.com/try/download/community) (the `msi` package).
   Choose **Complete** and leave **Install MongoDB as a Service** switched on. Then it always runs in the background.
3. Install the libraries, then make the settings and the admin account:

```powershell
cd server
npm.cmd install
npm.cmd run setup
npm.cmd start
```

`setup` asks for an email, a name and a password. This is the first login for the dashboard.
Run `setup` again with the same email to set a new password.
Open http://localhost:5000/api/health. `{"ok":true}` means it runs. Stop with `Ctrl + C`.

The settings are in `.env`, explained in [.env.example](.env.example). Never upload `.env`.

## Connect the dashboard

In the `web` folder, copy `.env.example` to `.env`, write `VITE_API_URL=http://localhost:5000`,
and start `npm.cmd run dev` again.

## Connect the AI service

Both sides need the same key. In a new PowerShell window, in the `ai` folder:

```powershell
$env:BACKEND_URL = "http://127.0.0.1:5000"
$env:AI_API_KEY = "the AI_API_KEY from server\.env"
.\venv\Scripts\python.exe src\service.py
```

With a key, the test page of the AI service does not work. Use the dashboard instead.

## Folders

| Place | What is in it |
|---|---|
| `src/index.js`, `src/app.js` | start of the server, and which address goes to which file |
| `src/models/` | the five collections: users, students, exams, entries, alerts |
| `src/routes/` | one file per group of addresses |
| `src/lib/` | login and roles, checks of the data, connection to the AI, email |
| `scripts/setup.js` | makes `.env` and the admin account |
| `tests/` | `npm.cmd test`. Needs MongoDB and uses its own database `e_invigilator_test`. |

Addresses for the mobile app: [API.md](API.md). Notes for the viva, in Roman Urdu: [VIVA.md](VIVA.md).
