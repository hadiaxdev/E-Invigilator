# Mobile app

The app for the invigilator and the admin, made with React Native and Expo.

- **Invigilator:** own exams, face check at the door, live hall with a seat map, alerts. Four tabs at the bottom.
- **Admin:** all of this for every exam, and also students with face photos, invigilators, planning exams,
  all alerts and entry records with filters, and charts. The same work as in the dashboard.

The laptop with the backend, the database and the AI must be on, and in the same Wi-Fi as the phone.

```
This app  <-->  backend (server/)  <-->  AI service (ai/)  <-->  camera in the hall
```

## Start (Windows PowerShell)

You need [Node.js](https://nodejs.org) 22.13 or newer (or 24.3 or newer), and the app **Expo Go** on the phone
for **SDK 58**. The phone and the laptop must be in the same Wi-Fi.

1. The backend must be open for the phone. In `server\.env` write `HOST=0.0.0.0`, then start it with `npm.cmd start`.
   When Windows asks about the firewall, allow **private networks**.
2. Start the app:

```powershell
cd mobile
npm.cmd install
npm.cmd start
```

3. Scan the QR code: on Android inside Expo Go, on an iPhone with the camera.
4. Log in with the admin account, or with an invigilator account that the admin has made.

The app finds the backend by itself: the laptop that sends the app, port 5000. If that is wrong,
type another address on the login screen.

**Without a phone:** press `w` after `npm.cmd start`. The app opens in the browser with the laptop camera.
For this, `server\.env` needs `WEB_ORIGIN=http://localhost:5173,http://localhost:8081`.

## If something does not work

| Problem | What to do |
|---|---|
| "No answer from the server" | Open `http://<laptop address>:5000/api/health` in the phone's browser. No answer there: check `HOST`, the firewall and the Wi-Fi. Some university networks block it, then use a mobile hotspot. |
| Expo Go says the project is incompatible | Expo Go has another SDK version. Install Expo Go for SDK 58 from https://expo.dev/go |
| "The AI service cannot be reached" | Start `ai\src\service.py` with the key, see `server/README.md`. Until then choose the students by hand. |
| No alarm | The app must be open on the screen. It gets no alerts while it is closed. |

## Folders

| Place | What is in it |
|---|---|
| `src/app/` | one file per screen. The file name is the address of the screen. |
| `src/app/admin/` | the screens that only an admin can open |
| `src/components/Overview.jsx`, `SideBar.jsx` | the first screen and the menu of the admin |
| `src/components/TabBar.jsx` | the four tabs of the invigilator |
| `src/components/SeatMap.jsx` | all seats at a glance |
| `src/components/ui.jsx` | buttons, cards and dialogs |
| `src/components/theme.js` | colours and fonts, the same as in the dashboard |
| `assets/fonts/` | the three fonts, with their open licence |
| `src/lib/api.js` | the only file that talks to the backend |
| `src/lib/session.jsx` | login, server address, consent |
| `src/lib/alertWatch.jsx` | new alerts: alarm, vibration, message at the top |
| `src/lib/photo.js` | photos for the face check and for registering a face; deletes them from the phone |
| `src/lib/plan.js`, `src/lib/stats.js` | days and times of an exam, numbers for the charts |
| `tests/` | `npm.cmd test` |

Notes for the viva, in Roman Urdu: [VIVA.md](VIVA.md).
