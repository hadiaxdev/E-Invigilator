# Addresses for the mobile app

The login, exams, entry list and alerts are the same as for the dashboard and are described in
`web/API.md`. The alerts of the AI service are described in `ai/API.md`. This file has only the rest:
what an invigilator does on the exam day.

Every address starts with `/api/exams/:examId`, needs `Authorization: Bearer <token>`, and works only for the
invigilator of this exam and for an admin. Errors look like `{"error": "text"}`.

| Call | Body | Answer |
|---|---|---|
| `POST /start` | | the `exam`, now `running`. `startsAt` is now and the planned length stays the same. |
| `POST /end` | | the `exam`, now `finished`, with `warning`: `null`, or a text when the camera could not be stopped |
| `POST /entries/check` | `{photo}` (base64 JPG) | the new `entry` |
| `PATCH /entries/:entryId` | `{allowed, studentId}` | the changed `entry`, with `manualOverride: true` |
| `POST /entries` | `{studentId, allowed}` | a new `entry` without a face check, for when the AI does not work |
| `POST /monitor/start` | `{source, emptySeconds, phoneNeeded}` | 202 and the status |
| `GET /monitor` | | the status: `state`, `error`, `seats`, ... |
| `GET /monitor/frame.jpg` | | the newest picture. Load it again every second. |
| `POST /monitor/stop` | | the status |

- Entries can be made before the start and during the exam, not after the end.
- Every face check makes one entry record, also `NOT_ON_LIST` and `NO_FACE`.
- `studentId` must be on the list of this exam. It can be left out in `PATCH` when the student is already known.
- `source` is `0` (webcam, default), a camera address such as `http://192.168.1.5:8080/video`, or a file such as
  `videos/video2.mp4` in the `ai` folder. `emptySeconds` (1 to 600) and `phoneNeeded` (1 to 10) can be left out.
- Start the exam before the monitoring. Camera problems appear in `GET /monitor`, a moment after the start.
- The AI service watches one hall at a time. A second exam gets 409.
- 503 means that the AI service is not running or has another key.

For a real phone, set `HOST=0.0.0.0` in `.env` and use the laptop's Wi-Fi address, for example `http://192.168.1.10:5000`.
