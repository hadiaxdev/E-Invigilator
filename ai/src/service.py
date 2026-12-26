"""E-Invigilator AI service: the web backend talks to the AI through this program.

Run from the ai folder:  python src/service.py      then open http://127.0.0.1:8000
The addresses and the alert format are described in API.md.

Live frames stay in memory. The service saves no photo, video or snapshot on the disk.
"""
import asyncio
import base64
import binascii
import hmac
import json
import os
import sys
import threading
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
import requests
import uvicorn
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.responses import FileResponse, JSONResponse, Response, StreamingResponse
from starlette.routing import Route

from rules import DETECT, EMPTY_SECONDS, PHONE_NEEDED, SHORT_CLIP_EMPTY, SHORT_CLIP_SECONDS, AlertRules, split_boxes

# ---------------- Settings (can be changed with environment variables) ----------------
HOST = os.environ.get("AI_HOST", "127.0.0.1")        # 127.0.0.1 = only this laptop
PORT = int(os.environ.get("AI_PORT", "8000"))
API_KEY = os.environ.get("AI_API_KEY", "")           # shared secret between the backend and this service
BACKEND_URL = os.environ.get("BACKEND_URL", "")      # e.g. http://127.0.0.1:5000  (empty = alerts are not sent)

ROOT = Path(__file__).resolve().parent.parent        # the ai folder
FACE_THRESHOLD = 0.45      # face distance limit, same as entry_checkup.py
MAX_BODY = 15 * 1024 * 1024
MAX_PHOTO_SIDE = 1000      # large phone photos are shrunk so matching is fast
VIEW_W = 640               # width of the live picture
RECONNECT_SECONDS = 30     # keep trying this long when a live camera drops


# ================================================================ camera
class Camera:
    """Reads the camera in its own thread and keeps only the newest frame, so a slow
    detector never falls behind. A video file can be played like a live camera (realtime)
    or frame by frame (every frame is checked, slower)."""

    def __init__(self, source, realtime=True):
        self.source = source
        self.is_file = isinstance(source, str) and not source.lower().startswith(("http", "rtsp"))
        self.every_frame = self.is_file and not realtime
        self.cap = self._open()
        if not self.cap.isOpened():
            raise RuntimeError(f"Could not open the camera or video: {source}")
        fps = self.cap.get(cv2.CAP_PROP_FPS)
        self.fps = fps if fps and 1 <= fps <= 120 else 30.0
        self.length = self.cap.get(cv2.CAP_PROP_FRAME_COUNT) / self.fps if self.is_file else 0
        self.ended = False
        self.error = None
        self._n = 0
        self._latest = None
        self._cond = threading.Condition()
        self._stop = threading.Event()
        self._thread = None
        if not self.every_frame:
            self._thread = threading.Thread(target=self._grab, daemon=True)
            self._thread.start()

    def _open(self):
        if isinstance(self.source, int):
            return cv2.VideoCapture(self.source, cv2.CAP_MSMF if sys.platform == "win32" else cv2.CAP_ANY)
        path = self.source
        if self.is_file and not os.path.isabs(path):
            path = str(ROOT / path)
        return cv2.VideoCapture(path)

    def _grab(self):
        try:
            started, lost_since = time.monotonic(), None
            while not self._stop.is_set():
                ok, frame = self.cap.read()
                if ok:
                    lost_since = None
                    self._n += 1
                    if self.is_file:                              # play at normal speed
                        now = self._n / self.fps
                        if self._stop.wait(max(0, started + now - time.monotonic())):
                            break
                    else:
                        now = time.monotonic()
                    with self._cond:
                        self._latest = (frame, now)
                        self._cond.notify_all()
                    continue
                if self.is_file:
                    break
                lost_since = lost_since or time.monotonic()       # live camera dropped: try again
                if time.monotonic() - lost_since > RECONNECT_SECONDS:
                    self.error = "The camera connection was lost"
                    break
                self.cap.release()
                if self._stop.wait(2):
                    break
                self.cap = self._open()
        except Exception as err:
            self.error = f"Camera error: {err}"
        finally:
            with self._cond:
                self.ended = True
                self._cond.notify_all()

    def read(self):
        """Return (frame, time in seconds), or None when there is nothing more to read."""
        if self.every_frame:
            ok, frame = self.cap.read()
            if not ok:
                return None
            self._n += 1
            return frame, self._n / self.fps
        with self._cond:
            while self._latest is None and not self.ended and not self._stop.is_set():
                self._cond.wait(0.5)
            item, self._latest = self._latest, None
            return item

    def interrupt(self):
        self._stop.set()

    def close(self):
        self._stop.set()
        if self._thread:
            self._thread.join(5)
        self.cap.release()


# ================================================================ alerts -> backend
class AlertSender:
    """Sends alerts to the backend, in order. If the backend is down it keeps trying."""

    def __init__(self):
        self.waiting = deque(maxlen=500)
        self._wake = threading.Event()
        if BACKEND_URL:
            threading.Thread(target=self._run, daemon=True).start()

    def add(self, alert):
        if BACKEND_URL:
            self.waiting.append(alert)
            self._wake.set()

    def _run(self):
        url = BACKEND_URL.rstrip("/") + "/api/alerts"
        while True:
            self._wake.wait()
            self._wake.clear()
            while self.waiting:
                alert = self.waiting[0]
                try:
                    r = requests.post(url, json=alert, headers={"X-API-Key": API_KEY}, timeout=10)
                    done = r.ok
                    if not done:
                        print(f"Backend answered {r.status_code} for alert {alert['alertId']}")
                        # 400, 409, 413, 422 = this alert will never be accepted, so do not block the next ones
                        done = r.status_code in (400, 409, 413, 422)
                except requests.RequestException as err:
                    print("Backend not reachable, trying again:", type(err).__name__)
                    done = False
                if done:
                    if self.waiting and self.waiting[0] is alert:
                        self.waiting.popleft()
                else:
                    time.sleep(5)


# ================================================================ monitoring
class Monitor:
    """One exam hall: camera -> detector -> rules -> alerts."""

    def __init__(self, sender):
        self.sender = sender
        self.lock = threading.Lock()
        self.model = None
        self.thread = None
        self.stopping = threading.Event()
        self.camera = None
        self.alerts = deque(maxlen=200)          # newest last; each one is (alert, jpeg)
        self.alert_no = 0
        self.jpeg = None
        self.jpeg_no = 0
        self.status = {"state": "idle", "examId": None, "error": None, "fps": 0, "alertCount": 0, "seats": []}

    def busy(self):
        return self.thread is not None and self.thread.is_alive()

    def start(self, job):
        with self.lock:
            if self.busy():
                raise HTTPException(409, "Monitoring is already running. Stop it first.")
            self.stopping.clear()
            self.jpeg = None
            self.status = {"state": "starting", "examId": job["examId"], "error": None, "fps": 0,
                           "alertCount": 0, "seats": []}
            self.thread = threading.Thread(target=self._run, args=(job,), daemon=True)
            self.thread.start()

    def stop(self):
        self.stopping.set()
        camera, thread = self.camera, self.thread
        if camera:
            camera.interrupt()
        if thread:
            thread.join(20)
            if thread.is_alive():
                raise HTTPException(503, "Monitoring is still stopping. Try again in a few seconds.")

    def _run(self, job):
        camera, state, error = None, "finished", None
        try:
            if self.model is None:
                from ultralytics import YOLO                 # slow import, only when it is needed
                self.model = YOLO(str(ROOT / "yolov8n.pt"))
            camera = self.camera = Camera(job["source"], job["realtime"])
            empty = job["emptySeconds"]
            if empty is None:
                short = 0 < camera.length < SHORT_CLIP_SECONDS
                empty = SHORT_CLIP_EMPTY if short else EMPTY_SECONDS
            rules = AlertRules(job["zones"], empty_seconds=empty, phone_needed=job["phoneNeeded"])
            times = deque(maxlen=20)
            while not self.stopping.is_set():
                item = camera.read()
                if item is None:
                    error = camera.error
                    break
                frame, now = item
                persons, phones = split_boxes(self.model(frame, **DETECT, verbose=False)[0].boxes)
                for a in rules.update(persons, phones, now):
                    self._alert(job["examId"], a, frame, now if camera.is_file else None)
                self._publish(frame, rules, persons, phones)
                times.append(time.monotonic())
                fps = (len(times) - 1) / (times[-1] - times[0]) if len(times) > 1 and times[-1] > times[0] else 0
                self.status = {**self.status, "state": "running", "fps": round(fps, 1), "seats": [
                    {"seat": s, "occupied": v["occupied"], "emptySec": round(v["empty_sec"], 1)}
                    for s, v in rules.seats.items()]}
        except Exception as err:
            error = str(err) or type(err).__name__
        finally:
            if camera:
                camera.close()
            self.camera = None
            if error:
                state = "error"
                print("Monitoring stopped:", error)
            self.jpeg = None
            self.status = {**self.status, "state": state, "error": error, "fps": 0}

    def _alert(self, exam_id, a, frame, video_sec):
        small = cv2.resize(frame, (320, int(frame.shape[0] * 320 / frame.shape[1])))
        jpeg = cv2.imencode(".jpg", small)[1].tobytes()
        self.alert_no += 1
        alert = {
            "alertId": str(uuid.uuid4()),
            "examId": exam_id,
            "type": a["type"],
            "priority": "high" if a["type"] == "phone_detected" else "soft",
            "seat": a["seat"],
            "confidence": round(a["confidence"], 2),
            "durationSec": round(a["duration"], 1),
            "time": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            "videoSec": None if video_sec is None else round(video_sec, 1),
        }
        self.alerts.append(({"no": self.alert_no, **alert}, jpeg))
        self.status = {**self.status, "alertCount": self.status["alertCount"] + 1}
        self.sender.add({**alert, "snapshot": base64.b64encode(jpeg).decode()})
        print(f"ALERT: {alert['type']} {alert['seat']} confidence={alert['confidence']}"
              + ("" if video_sec is None else f" video_sec={video_sec:.1f}"))

    def _publish(self, frame, rules, persons, phones):
        """Draw the boxes on a small copy: this is the live picture for the apps."""
        s = VIEW_W / frame.shape[1]
        img = cv2.resize(frame, (VIEW_W, int(frame.shape[0] * s)))

        def draw(box, color, text, width):
            x1, y1, x2, y2 = [int(v * s) for v in box]
            cv2.rectangle(img, (x1, y1), (x2, y2), color, width)
            cv2.putText(img, text, (x1 + 4, max(16, y1 + 18)), cv2.FONT_HERSHEY_SIMPLEX, 0.55, color, 2, cv2.LINE_AA)

        for box, _ in persons:
            draw(box, (200, 200, 200), "", 1)
        for seat, zone in rules.zones.items():
            st = rules.seats[seat]
            draw(zone, (0, 180, 0) if st["occupied"] else (0, 0, 220),
                 seat if st["occupied"] else f"{seat} EMPTY {st['empty_sec']:.0f}s", 2)
        for box, conf in phones:
            draw(box, (0, 0, 255), f"PHONE {conf:.0%}", 3)
        self.jpeg = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 75])[1].tobytes()
        self.jpeg_no += 1


# ================================================================ faces
face_lock = threading.Lock()       # the face library is used by one request at a time


def face_library():
    try:
        import face_recognition
        return face_recognition
    except (Exception, SystemExit) as err:                    # it calls quit() when its models are missing
        raise HTTPException(503, f"The face library could not be loaded: {err}")


def read_photo(text):
    """base64 text -> RGB picture. A phone photo is turned upright by OpenCV (EXIF)."""
    if not isinstance(text, str) or not text:
        raise HTTPException(400, "A photo is missing. Send it as base64 text.")
    if text.startswith("data:"):
        text = text.partition(",")[2]
    try:
        raw = np.frombuffer(base64.b64decode(text, validate=True), np.uint8)
        img = cv2.imdecode(raw, cv2.IMREAD_COLOR) if raw.size else None
    except (binascii.Error, ValueError, cv2.error):
        img = None
    if img is None:
        raise HTTPException(400, "The photo could not be read. Use base64 of a JPG or PNG.")
    scale = MAX_PHOTO_SIDE / max(img.shape[:2])
    if scale < 1:
        img = cv2.resize(img, (0, 0), fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    return cv2.cvtColor(img, cv2.COLOR_BGR2RGB)


def make_embedding(photos):
    """Photos of ONE student -> one average embedding (same method as enroll.py)."""
    if not isinstance(photos, list) or not 1 <= len(photos) <= 10:
        raise HTTPException(400, "'photos' must be a list of 1 to 10 photos")
    pictures = [read_photo(text) for text in photos]
    fr, vectors, skipped = face_library(), [], []
    for i, img in enumerate(pictures, start=1):
        with face_lock:
            found = fr.face_encodings(img)
        if len(found) == 1:
            vectors.append(found[0])
        else:
            skipped.append({"photo": i, "facesFound": len(found)})
    if not vectors:
        raise HTTPException(422, "No photo has exactly one clear face")
    return {"embedding": np.mean(vectors, axis=0).tolist(), "photosUsed": len(vectors), "skipped": skipped}


def verify_face(photo, students):
    """Compare the largest face in the photo with the students of this exam."""
    if not isinstance(students, list) or not students:
        raise HTTPException(400, "'students' must be a list with at least one student")
    try:
        ids = [s["studentId"] for s in students]
        vectors = np.array([s["embedding"] for s in students], dtype=float)
    except (TypeError, KeyError, ValueError):
        vectors = np.empty(0)
    if vectors.shape != (len(students), 128) or not np.isfinite(vectors).all():
        raise HTTPException(400, "Every student needs 'studentId' and an 'embedding' of 128 numbers")
    img, fr = read_photo(photo), face_library()
    with face_lock:
        places = fr.face_locations(img)
        if not places:
            return {"result": "NO_FACE", "studentId": None, "confidence": None, "distance": None}
        place = max(places, key=lambda p: (p[2] - p[0]) * (p[1] - p[3]))
        face = fr.face_encodings(img, [place])[0]
    distances = np.linalg.norm(vectors - face, axis=1)
    best = int(np.argmin(distances))
    d = float(distances[best])
    ok = d <= FACE_THRESHOLD
    return {"result": "AUTHORIZED" if ok else "NOT_ON_LIST", "studentId": ids[best] if ok else None,
            "confidence": round(max(0.0, 1 - d), 2), "distance": round(d, 3)}


# ================================================================ web addresses
async def body_of(request):
    """The JSON body as a dict. Only application/json is accepted, so that another website
    that is open in the browser cannot send commands to this service."""
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        raise HTTPException(415, "Send the data as application/json")
    raw = bytearray()
    async for part in request.stream():
        raw += part
        if len(raw) > MAX_BODY:
            raise HTTPException(413, "The request is too large (limit 15 MB)")
    try:
        data = json.loads(bytes(raw) or b"{}")
    except ValueError:
        raise HTTPException(400, "The body is not valid JSON")
    if not isinstance(data, dict):
        raise HTTPException(400, "The body must be a JSON object")
    return data


def is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and np.isfinite(v)


def read_job(data):
    exam_id = data.get("examId")
    if not isinstance(exam_id, str) or not exam_id:
        raise HTTPException(400, "'examId' is missing")
    source = data.get("source", 0)
    if isinstance(source, str) and source.isdigit():
        source = int(source)
    if isinstance(source, bool) or not isinstance(source, (int, str)) or source == "":
        raise HTTPException(400, "'source' must be 0 (webcam), a camera address or a video file")
    zones = data.get("zones")
    if zones is None:
        try:
            zones = json.loads((ROOT / "zones.json").read_text())
        except (OSError, ValueError):
            raise HTTPException(400, "Send 'zones', or create zones.json with setup_zones.py")
    if not isinstance(zones, dict) or not zones or not all(
            isinstance(z, list) and len(z) == 4 and all(is_number(v) for v in z) and z[0] < z[2] and z[1] < z[3]
            for z in zones.values()):
        raise HTTPException(400, "'zones' must look like {\"seat_1\": [x1, y1, x2, y2]}")
    empty = data.get("emptySeconds")
    if empty is not None and not (is_number(empty) and 1 <= empty <= 600):
        raise HTTPException(400, "'emptySeconds' must be a number from 1 to 600")
    needed = data.get("phoneNeeded", PHONE_NEEDED)
    if not (is_number(needed) and needed == int(needed) and 1 <= needed <= 10):
        raise HTTPException(400, "'phoneNeeded' must be a whole number from 1 to 10")
    return {"examId": exam_id, "source": source, "zones": zones, "emptySeconds": empty, "phoneNeeded": int(needed),
            "realtime": data.get("realtime", True) is not False}


async def page(request):
    return FileResponse(Path(__file__).with_name("test_page.html"))


async def health(request):
    return JSONResponse({"ok": True, "state": monitor.status["state"], "alertsWaiting": len(sender.waiting)})


async def monitor_start(request):
    monitor.start(read_job(await body_of(request)))
    return JSONResponse(monitor.status, status_code=202)


async def monitor_stop(request):
    await body_of(request)
    await run_in_threadpool(monitor.stop)
    return JSONResponse(monitor.status)


async def monitor_status(request):
    return JSONResponse(monitor.status)


async def monitor_frame(request):
    if monitor.jpeg is None:
        raise HTTPException(404, "There is no live picture now")
    return Response(monitor.jpeg, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


async def monitor_stream(request):
    async def frames():
        last = -1
        while monitor.busy():
            jpeg, number = monitor.jpeg, monitor.jpeg_no
            if jpeg is not None and number != last:
                last = number
                yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + jpeg + b"\r\n"
            await asyncio.sleep(0.05)

    return StreamingResponse(frames(), media_type="multipart/x-mixed-replace; boundary=frame",
                             headers={"Cache-Control": "no-store"})


async def alerts(request):
    try:
        after = int(request.query_params.get("after", "0"))
    except ValueError:
        raise HTTPException(400, "'after' must be a number")
    return JSONResponse([a for a, _ in list(monitor.alerts) if a["no"] > after])


async def alert_snapshot(request):
    for a, jpeg in list(monitor.alerts):
        if a["alertId"] == request.path_params["alert_id"]:
            return Response(jpeg, media_type="image/jpeg")
    raise HTTPException(404, "Alert not found")


async def faces_embedding(request):
    data = await body_of(request)
    return JSONResponse(await run_in_threadpool(make_embedding, data.get("photos")))


async def faces_verify(request):
    data = await body_of(request)
    return JSONResponse(await run_in_threadpool(verify_face, data.get("photo"), data.get("students")))


async def show_error(request, err):
    return JSONResponse({"error": err.detail}, status_code=err.status_code)


class KeyCheck:
    """If AI_API_KEY is set, every request needs it in the X-API-Key header."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and API_KEY:
            sent = dict(scope["headers"]).get(b"x-api-key", b"")
            if not hmac.compare_digest(sent, API_KEY.encode()):
                return await JSONResponse({"error": "Wrong or missing X-API-Key"}, status_code=401)(scope, receive, send)
        await self.app(scope, receive, send)


@asynccontextmanager
async def lifespan(app):
    yield
    monitor.stopping.set()
    if monitor.camera:
        monitor.camera.interrupt()


sender = AlertSender()
monitor = Monitor(sender)
app = Starlette(lifespan=lifespan, exception_handlers={HTTPException: show_error}, routes=[
    Route("/", page),
    Route("/health", health),
    Route("/monitor/start", monitor_start, methods=["POST"]),
    Route("/monitor/stop", monitor_stop, methods=["POST"]),
    Route("/monitor/status", monitor_status),
    Route("/monitor/frame.jpg", monitor_frame),
    Route("/monitor/stream", monitor_stream),
    Route("/alerts", alerts),
    Route("/alerts/{alert_id}/snapshot.jpg", alert_snapshot),
    Route("/faces/embedding", faces_embedding, methods=["POST"]),
    Route("/faces/verify", faces_verify, methods=["POST"]),
])
app.add_middleware(KeyCheck)

if __name__ == "__main__":
    if HOST not in ("127.0.0.1", "localhost") and not API_KEY:
        raise SystemExit("Set AI_API_KEY before opening the service to other devices.")
    print("AI SERVICE V1 LOADED")
    print(f"Open http://127.0.0.1:{PORT} in the browser. Press Ctrl+C here to stop.")
    print("Alerts are sent to:", BACKEND_URL or "nowhere yet (BACKEND_URL is not set)")
    uvicorn.run(app, host=HOST, port=PORT, log_level="warning", timeout_graceful_shutdown=3)
