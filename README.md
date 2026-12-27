# E-Invigilator

A camera-based assistant for handwritten exams.
Project for the course Advance Computer Programming.

One invigilator cannot watch every student all the time. E-Invigilator helps in two ways:

1. **At the door**, it checks the student's face against the students registered for the exam.
2. **In the hall**, it watches the seats through a camera and gives an alert when a phone is in view
   or a seat stays empty.

The system never decides that a student cheated. It only flags moments, and a teacher reviews them.

## Group members

| Member | Parts | Branch |
|---|---|---|
| Hadia Fayyaz | AI module, web dashboard | `Hadia` |
| Muhammad Saim | Backend, mobile app | `Saim` |

The branch `main` contains all four parts.

## Parts of the project

```
Web dashboard (web/)  ---+
                         +--->  Backend (server/) + MongoDB  <--->  AI service (ai/)  <---  camera
Mobile app (mobile/)  ---+
```

| Folder | What it does | Made with |
|---|---|---|
| [ai/](ai/README.md) | face check, phone detection, empty-seat detection | Python, OpenCV, face_recognition, YOLOv8 |
| [server/](server/README.md) | login, students, exams, entry records and alerts | Node.js, Express, MongoDB |
| [web/](web/README.md) | dashboard for the admin and the invigilators | React, Vite |
| [mobile/](mobile/README.md) | app for the invigilator and the admin | React Native, Expo |

## Main features

- Two roles: the admin manages students, exams and invigilators; an invigilator sees only their own exams.
- Face check at the door: authorized, not on the list, or no face found. The invigilator can also choose the student by hand.
- Live view of the hall with a seat map in the mobile app.
- Alerts with time, seat, confidence and a small picture. A phone alert also starts an alarm in the app.
- Every alert is reviewed by a person, who confirms or dismisses it.
- Entry records and charts: alerts per exam, by type and by time.

**Privacy:** students must agree before their face is registered. Only the face numbers (embeddings) are
saved, not the face photos. The picture of an alert is deleted after 30 days; this can be changed in the settings.

## How to run it (Windows PowerShell)

You need [Node.js](https://nodejs.org) 22.13 or newer (or 24.3 or newer), [Python](https://www.python.org),
[MongoDB Community Server](https://www.mongodb.com/try/download/community) and [Git](https://git-scm.com).
For the mobile app you also need **Expo Go** for SDK 58 on the phone.

Get the project:

```powershell
git clone https://github.com/hadiaxdev/E-Invigilator.git
cd E-Invigilator
```

Each part runs in its own PowerShell window. Start every window in the `E-Invigilator` folder,
and keep all four windows open.

**1. Backend**

```powershell
cd server
npm.cmd install
npm.cmd run setup
npm.cmd start
```

`setup` asks for an email, a name and a password. This is the admin login. It is needed only the first time.

**2. AI service**

```powershell
cd ai
python -m venv venv
.\venv\Scripts\python.exe -m pip install --no-deps -r requirements.txt
$env:BACKEND_URL = "http://127.0.0.1:5000"
$env:AI_API_KEY = (Select-String "^AI_API_KEY=(.+)$" ..\server\.env).Matches[0].Groups[1].Value
.\venv\Scripts\python.exe src\service.py
```

**3. Web dashboard**

```powershell
cd web
npm.cmd install
Set-Content .env "VITE_API_URL=http://localhost:5000" -Encoding ascii
npm.cmd run dev
```

The dashboard opens at http://localhost:5173. Log in with the admin account.

To see only the dashboard, without the other parts, leave out the `Set-Content` line.
It then shows made-up sample data. The sample login is in [web/README.md](web/README.md).

**4. Mobile app**

Write `HOST=0.0.0.0` in `server\.env` and restart the backend, so that the phone can reach it.
The phone and the laptop must be in the same Wi-Fi.

```powershell
cd mobile
npm.cmd install
npm.cmd start
```

Scan the QR code: on Android inside Expo Go, on an iPhone with the camera.

The exam videos and face data are private, so they are not in this repository. Use a camera or your own video.
The seat zones must be drawn once for each camera position, see [ai/README.md](ai/README.md).
If something does not work, look in the README of that part.

## Tests

| Part | Command, inside its folder |
|---|---|
| AI | `.\venv\Scripts\python.exe -m unittest discover tests` |
| Backend (MongoDB must be running) | `npm.cmd test` |
| Web dashboard | `npm.cmd test` |
| Mobile app | `npm.cmd test` |

## Results and limits of the AI

Measured on a laptop without a GPU, with three short videos of a simulated exam. Each video was played
five times like a live camera. All details are in [ai/RESULTS.md](ai/RESULTS.md).

| What happened in the video | Alert given |
|---|---|
| Nothing | no false alert in 5 of 5 runs |
| Student in seat 2 takes out a phone | 4 of 5 runs, about 12 to 14 seconds late |
| Student in seat 3 has a phone | 2 of 5 runs |
| Student leaves seat 3 | 5 of 5 runs |

The face check was tried only twice, and both answers were correct. This is not an accuracy figure.

- A small, hidden or quickly shown phone can be missed or found late.
- Three short videos in one room are too few for a general accuracy figure. The settings were also chosen on these videos.
- The laptop checks about 3 pictures per second.
- The face check does not notice a printed photo, so the invigilator must still look at the student.

This is an educational prototype. The final decision always stays with a person.
