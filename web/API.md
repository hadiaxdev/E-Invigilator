# What the dashboard expects from the Express backend

The code that makes these calls is `src/api/realApi.js`. `src/api/mockApi.js` shows the same
rules working on sample data. Alerts come from the AI service as described in `ai/API.md`.

## Rules for every address

- JSON in and out. Errors look like `{"error": "text"}`, and the text is shown to the user.
- Every address except the login needs the header `Authorization: Bearer <token>`.
  Status 401 means "log in again", 403 "not allowed", 404 "not found", 409 "does not fit",
  for example a roll number that already exists.
- Ids are text. MongoDB's `_id` is sent as `id`.
- Times are UTC text such as `2026-12-26T12:25:25.898Z`.
- Allow the dashboard's address with the `cors` package: `http://localhost:5173`.
- **The backend checks the role.** Hiding a button in React protects nothing.
  An invigilator gets only their own exams, and the students, entries and alerts of those exams.

## Login and accounts

| Call | Who | Body | Answer |
|---|---|---|---|
| `POST /api/auth/login` | everyone | `{email, password}` | `{token, user}`, or 401 |
| `GET /api/auth/me` | logged in | | `user` |
| `GET /api/users` | admin | | list of `user` |
| `POST /api/users` | admin | `{name, email, password}` | the new `user`, always with role `invigilator` |
| `PATCH /api/users/:id` | admin | `{active: false}` | `user`. An account that is off cannot log in or use an old token. |

```json
{ "id": "...", "name": "Demo Admin", "email": "admin@example.com", "role": "admin", "active": true }
```

`role` is `admin` or `invigilator`. Save passwords only as a bcrypt hash and never send them back.
The first admin is made by a small script on the server.

## Students

| Call | Who | Body | Answer |
|---|---|---|---|
| `GET /api/students` | both | | list of `student` |
| `POST /api/students` | admin | `{rollNo, name, section}` | `student` |
| `PUT /api/students/:id` | admin | `{rollNo, name, section}` | `student` |
| `DELETE /api/students/:id` | admin | | `{ok: true}`, or 409 when the student is on the list of an exam |
| `POST /api/students/:id/face` | admin | `{photos: ["base64 JPG"], consent: true}` | `{faceRegistered: true, photosUsed: 2, skipped: 0}` |

```json
{ "id": "...", "rollNo": "901", "name": "Student One", "section": "5E", "faceRegistered": true }
```

- `rollNo` is unique.
- For `/face`, send `photos` (1 to 10) to the AI service `POST /faces/embedding`, save the `embedding`
  with the student and do not save the photos. Here `skipped` is a number, the length of the AI's list.
  Refuse the call without `consent: true`. The photos are at most 800 pixels wide or high, so
  `express.json({ limit: "5mb" })` is enough for this address.
- Never send the `embedding` to the dashboard, only `faceRegistered`.

## Exams

| Call | Who | Body | Answer |
|---|---|---|---|
| `GET /api/exams` | both | | list of `exam`, newest start first |
| `POST /api/exams` | admin | see below | `exam` with status `scheduled` |
| `PUT /api/exams/:id` | admin | see below | `exam`, or 409 when it has already started |
| `DELETE /api/exams/:id` | admin | | `{ok: true}`, or 409 when it has already started |

Body:

```json
{
  "course": "Computer Networks", "title": "Midterm", "hall": "Hall A",
  "invigilatorId": "...",
  "startsAt": "2026-12-28T04:00:00.000Z", "endsAt": "2026-12-28T05:30:00.000Z",
  "students": [{ "studentId": "...", "seat": "seat_1" }]
}
```

The answer has the same fields plus `id`, `invigilatorName` and `status`.

- `status` is `scheduled`, `running` or `finished`. The mobile app starts and ends an exam;
  the dashboard only shows it. When an exam really starts, set `startsAt` to that time,
  because one chart counts minutes from it.
- `students` is the authorized list. `seat` is a seat name of the AI service (`seat_1`, ...) or
  empty text. No seat twice.

## Entry records

`GET /api/entries` with the filters `examId`, `studentId`, `from`, `to`. Newest first.
The mobile app creates them.

```json
{
  "id": "...", "examId": "...", "examName": "Computer Networks, Midterm",
  "studentId": "...", "studentName": "Student One",
  "result": "AUTHORIZED", "confidence": 0.66,
  "manualOverride": false, "allowed": true, "time": "2026-12-28T03:51:00.000Z"
}
```

- `result` is the answer of the AI service: `AUTHORIZED`, `NOT_ON_LIST` or `NO_FACE`.
- `allowed` is what really happened at the door. `manualOverride` is `true` when the invigilator decided.
- `studentId`, `studentName` and `confidence` can be `null`.

## Alerts

| Call | Who | Answer |
|---|---|---|
| `GET /api/alerts` | both | list of `alert` without `snapshot`, newest first |
| `GET /api/alerts/:alertId` | both | one `alert` with `snapshot` |
| `PATCH /api/alerts/:alertId` | both | body `{status, note}`, answers the changed `alert` |

Filters: `examId`, `studentId`, `type`, `status`, `from`, `to`. `from` is included, `to` is not.

```json
{
  "alertId": "...", "examId": "...", "examName": "Computer Networks, Midterm",
  "type": "phone_detected", "priority": "high", "seat": "seat_2",
  "studentId": "...", "studentName": "Student Two",
  "confidence": 0.44, "durationSec": 0, "time": "2026-12-28T04:25:25.898Z", "videoSec": null,
  "status": "new", "note": "", "reviewedAt": null,
  "snapshot": "data:image/jpeg;base64,..."
}
```

- `type` is `phone_detected` or `seat_left`. `status` is `new`, `ignored` or `follow_up`.
- When the AI service sends an alert, find the student with this `seat` in the exam's list and save the
  `studentId`. It is `null` for `hall` or an unknown seat.
- The AI service sends plain base64. Put `data:image/jpeg;base64,` in front for the dashboard.
  `snapshot` is `null` after the retention period.
- `PATCH` with status `new` moves an alert back to review and sets `reviewedAt` to `null`.

## Notifications

The dashboard calls `GET /api/alerts?status=new` every 5 seconds and shows a pop-up for each new alert
with priority `high`. The email from the proposal is sent by the backend.
