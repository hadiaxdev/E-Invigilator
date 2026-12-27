# AI service: how the backend uses it

The React and Expo apps never call this service. They call the Express backend, and only the
backend calls the AI service. This keeps logins and permissions in one place.

```
React / Expo  <-->  Express + MongoDB  <-->  AI service  <-->  camera
```

The system only flags moments. The apps must never say that a student cheated.

## Start

`python src/service.py` from the `ai` folder, then open http://127.0.0.1:8000 for a test page.

| Environment variable | Default | Meaning |
|---|---|---|
| `BACKEND_URL` | empty | Express address, for example `http://127.0.0.1:5000`. Empty: alerts are not sent. |
| `AI_API_KEY` | empty | Shared secret. If set, both sides send it in the `X-API-Key` header. The test page works only without it. |
| `AI_HOST`, `AI_PORT` | `127.0.0.1`, `8000` | Another host than this laptop is allowed only with `AI_API_KEY`. |

All requests with a body are JSON (`Content-Type: application/json`, 15 MB limit).
Errors look like `{"error": "text"}` with status 400, 401, 404, 409, 413, 415, 422 or 503.

## 1. Alerts: AI service to Express

**Express must offer `POST /api/alerts`.** The service sends one request per alert:

```json
{
  "alertId": "90487cc0-f666-4800-b29d-9f33755b5c38",
  "examId": "the examId from /monitor/start",
  "type": "phone_detected",
  "priority": "high",
  "seat": "seat_2",
  "confidence": 0.44,
  "durationSec": 0.0,
  "time": "2026-12-26T12:25:25.898Z",
  "videoSec": null,
  "snapshot": "base64 text of a small JPG"
}
```

| Field | Values |
|---|---|
| `type` | `phone_detected` or `seat_left` |
| `priority` | `high` for a phone, `soft` for an empty seat |
| `seat` | a seat name such as `seat_2`, or `hall` when the phone is outside all seats |
| `confidence` | 0 to 1. Always 1 for `seat_left`, because that is a time rule and not a guess of the model |
| `durationSec` | how long the seat was empty; 0 for a phone |
| `videoSec` | second in the video when a video file is used, otherwise `null` |

- Answer with 200 or 201 when the alert is saved.
- The same alert can arrive twice, so make `alertId` unique and answer 200 if it already exists.
- 400, 409, 413 or 422 means "never send this one again". After any other error the service tries
  again every 5 seconds. Unsent alerts are lost when the service is closed.
- A request is usually below 50 KB. `express.json()` allows 100 KB, so use `express.json({ limit: "1mb" })`.
- The backend adds its own fields, for example `status`: `new`, `ignored` or `follow_up`.
- The backend deletes the snapshot after the retention period. The service never saves it on the disk.

## 2. Monitoring: Express to AI service

`POST /monitor/start` answers 202. One exam at a time, otherwise 409.

```json
{ "examId": "...", "source": 0 }
```

| Field | Meaning |
|---|---|
| `examId` | needed, text |
| `source` | `0` = webcam, `"http://192.168.1.5:8080/video"` = phone camera, `"videos/video2.mp4"` = video file |
| `zones` | `{"seat_1": [x1, y1, x2, y2]}` in camera pixels. Without it, `zones.json` is used. Zones fit only the camera position and picture size they were drawn for. |
| `emptySeconds` | seat alert after this time, default 20 (3 for video files shorter than 30 seconds) |
| `phoneNeeded` | phone sightings needed in 10 checked frames, 1 to 10, default 3. One less when the laptop checks only a few frames per second. |
| `realtime` | video files only. `true` (default): plays like a live camera, frames are skipped if the laptop is slow. `false`: every frame is checked, slower. Use `false` for the numbers in the report. |

`POST /monitor/stop` with body `{}` stops it.

`GET /monitor/status`:

```json
{
  "state": "running", "examId": "...", "error": null, "fps": 3.8, "alertCount": 2,
  "seats": [{ "seat": "seat_1", "occupied": true, "emptySec": 0.0 }]
}
```

`state` is `idle`, `starting`, `running`, `finished` or `error`. Problems with the camera show up
here after the start, so check the status after `/monitor/start`.

| Address | Answer |
|---|---|
| `GET /monitor/frame.jpg` | the newest picture with boxes, 404 when nothing is running. Easiest for Expo: load it again every second. |
| `GET /monitor/stream` | the same as a moving picture (MJPEG), works in an HTML `<img>` |
| `GET /alerts?after=0` | the last 200 alerts, without snapshots. `no` counts up; send the last `no` as `after`. Only for testing. |
| `GET /alerts/{alertId}/snapshot.jpg` | the snapshot of one of these alerts |
| `GET /health` | `{"ok": true, ...}` |

## 3. Faces: Express to AI service

**Registering a student:** `POST /faces/embedding` with 1 to 10 photos of the same student (base64 JPG or PNG):

```json
{ "photos": ["...", "..."] }
```

Answer: `{"embedding": [128 numbers], "photosUsed": 2, "skipped": []}`. Save the embedding with the
student and do not save the photos. `skipped` lists photos without exactly one face. Status 422
means that no photo could be used.

**Entry check:** `POST /faces/verify` with one photo and the authorized students of this exam:

```json
{ "photo": "...", "students": [{ "studentId": "263", "embedding": [128 numbers] }] }
```

Answer: `{"result": "AUTHORIZED", "studentId": "263", "confidence": 0.66, "distance": 0.342}`

| `result` | Show in the app |
|---|---|
| `AUTHORIZED` | authorized, with the name of the student |
| `NOT_ON_LIST` | not on the list, with a manual override for the invigilator |
| `NO_FACE` | face not detected, try again |

The service does not save photos or embeddings. A printed photo of a student can also pass this
check, so the invigilator still looks at the person.
