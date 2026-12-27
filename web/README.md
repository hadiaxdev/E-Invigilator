# Web dashboard

The dashboard for the admin and the invigilators, made with React and Vite.
It runs on made-up sample data until the Express backend is ready.

## Start (Windows PowerShell)

Needs [Node.js](https://nodejs.org) 22.12 or newer. Check with `node -v`.

```powershell
cd web
npm.cmd install
npm.cmd run dev
```

The browser opens http://localhost:5173. Stop with `Ctrl + C`.
`npm.cmd` instead of `npm` avoids the PowerShell "running scripts is disabled" error.

| Sample account | Password |
|---|---|
| `admin@example.com` | `demo1234` |
| `invigilator@example.com` | `demo1234` |

These accounts exist only in the sample data. "Reset sample data" at the top starts again from the beginning.

## Folders

| Place | What is in it |
|---|---|
| `src/api/` | the only code that gets data: `realApi.js` (Express) and `mockApi.js` (sample data) |
| `src/pages/` | one file per screen |
| `src/components/` | pieces that several screens share |
| `src/lib/` | login state, notifications, chart counting, dates |
| `src/fonts/` | the fonts, so that nothing is loaded from the internet |
| `tests/` | tests of the counting: `npm.cmd test` |

## Switch to the real backend

1. The backend offers the addresses in [API.md](API.md).
2. Copy `.env.example` to `.env` and set `VITE_API_URL=http://localhost:5000`.
3. Start `npm.cmd run dev` again. The sample accounts and the sample strip are gone.

Nothing else has to change. Never put a password or key in `.env` here: everything that
starts with `VITE_` is visible in the browser.

Notes for the viva: [VIVA.md](VIVA.md)
