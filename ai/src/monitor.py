print("MONITOR V12 LOADED")
from ultralytics import YOLO
import cv2, json, time, csv, os, sys, wave, struct, math, winsound
import numpy as np
from collections import deque
from datetime import datetime

# ---------------- Settings ----------------
CAMERA_SOURCE = "videos/video1.mp4"        # 0 = laptop webcam | "http://192.168.1.5:8080/video" = phone | "videos/video1.mp4" = recorded video
ZONES_FILE = "zones.json"
INSTANT_MODE = False  # True = alert on first detection, False = filtered (3 of 10 frames, 20 s empty seat)
SOUND_ON = True          # set False to mute alerts
SOUND_SECONDS = 5        # maximum length of an alert sound
EMPTY_SECONDS = 20       # seconds a seat must stay empty (used when INSTANT_MODE is False)
SHORT_CLIP_SECONDS = 30  # a recorded video shorter than this is a "short clip"
SHORT_CLIP_EMPTY = 3     # for short clips a seat counts as left after this many seconds (state this in the report)
OCCUPIED_MIN = 0.2       # share of the seat zone a person must cover to count as seated
ZONE_MARGIN = 0.20       # the centre of the person must be inside the seat zone (plus this margin)
HOLD_SECONDS = 2.0       # a seat stays "occupied" this long after the person was last seen (ignores detection dropouts)
RETURN_SECONDS = 0.5     # a student must be back in the seat this long before the seat counts as occupied again
PHONE_FRAMES = 10        # window size for the phone filter
PHONE_NEEDED = 3         # frames with a phone at the same seat needed inside the window (8 was too late: a phone in the hand is missed in many frames)
PHONE_COOLDOWN = 5       # seconds before another phone alert can fire for the same seat
BANNER_SECONDS = 5       # how long the alert stays on screen
CAMERA_BACKEND = cv2.CAP_MSMF   # use the backend that worked on your laptop
SHOW_DEBUG = False    # True = show person numbers, centres and which person claims each seat (for testing)
PHONE_IMGSZ = 1280     # detector input size: bigger finds small phones better but is slower (default is 640)

# Window layout: everything is scaled to fit the screen (also for vertical phone videos)
MAX_WIN_W = 1500         # maximum window width
MAX_WIN_H = 880          # maximum window height (fits a 1080p screen with the taskbar)
MIN_VIDEO_W = 640        # narrow (vertical) videos are centred in an area this wide
MIN_BODY_H = 640         # minimum height of the video / side panel area
SIDEBAR_W = 420          # width of the right panel
HEADER_H = 60            # height of the top header
STATUS_H = 96            # height of the status / alert strip
MAX_SEAT_ROWS = 8        # seats listed in the side panel

# Colors (BGR)
PHONE_COLOR = (0, 0, 220)
SEAT_COLOR = (0, 120, 255)
OK_COLOR = (60, 150, 60)
GREEN = (0, 180, 0)
RED = (0, 0, 220)
GREEN_TEXT = (110, 230, 110)
RED_TEXT = (110, 110, 255)
ORANGE_TEXT = (60, 170, 255)
DARK = (38, 38, 38)
CARD = (62, 62, 62)
HEADER_COLOR = (70, 45, 25)
WHITE = (255, 255, 255)
GREY = (190, 190, 190)

if len(sys.argv) > 1:    # python src/monitor.py videos/video2.mp4   (0 = laptop webcam)
    CAMERA_SOURCE = int(sys.argv[1]) if sys.argv[1].isdigit() else sys.argv[1]

if INSTANT_MODE:
    EMPTY_SECONDS = 1
    PHONE_NEEDED = 1

MODE_NAME = "instant" if INSTANT_MODE else "filtered"
IS_FILE = isinstance(CAMERA_SOURCE, str) and not CAMERA_SOURCE.lower().startswith(("http", "rtsp"))
SOURCE_NAME = os.path.basename(str(CAMERA_SOURCE)) if IS_FILE else ("webcam" if CAMERA_SOURCE == 0 else str(CAMERA_SOURCE))

FONT = cv2.FONT_HERSHEY_SIMPLEX
AA = cv2.LINE_AA
WINDOW = "E-Invigilator - Live Monitor"


# ---------------- Sound ----------------
def make_wav(path, pattern, rate=22050, volume=0.95):
    """Create a looping alert sound. pattern = list of (frequency_hz, duration_ms); 0 Hz = silence."""
    frames = bytearray()
    for freq, ms in pattern:
        for i in range(int(rate * ms / 1000)):
            value = 0 if freq == 0 else int(32767 * volume * math.sin(2 * math.pi * freq * i / rate))
            frames += struct.pack("<h", value)
    with wave.open(path, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes(bytes(frames))


os.makedirs("sounds", exist_ok=True)
SIREN_PATH = os.path.abspath("sounds/siren.wav")
SEAT_PATH = os.path.abspath("sounds/seat.wav")
make_wav(SIREN_PATH, [(2500, 250), (1200, 250)])     # phone: high priority siren
make_wav(SEAT_PATH, [(1800, 250), (0, 250)])         # seat left: repeated beeps

sound_kind, sound_until = "", 0


def play_sound(kind):
    """Start a looping alert sound (stopped later by stop_sound)."""
    global sound_kind, sound_until
    if not SOUND_ON:
        return
    path = SIREN_PATH if kind == "phone_detected" else SEAT_PATH
    winsound.PlaySound(path, winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_LOOP)
    sound_kind = kind
    sound_until = time.time() + SOUND_SECONDS


def stop_sound():
    """Stop any alert sound immediately."""
    global sound_kind
    try:
        winsound.PlaySound(None, winsound.SND_ASYNC)
    except RuntimeError:
        pass
    sound_kind = ""


# ---------------- Setup ----------------
zones = json.load(open(ZONES_FILE))
model = YOLO("yolov8n.pt")

if isinstance(CAMERA_SOURCE, int):
    cap = cv2.VideoCapture(CAMERA_SOURCE, CAMERA_BACKEND)
else:
    cap = cv2.VideoCapture(CAMERA_SOURCE)
if not cap.isOpened():
    print("Could not open the camera or video:", CAMERA_SOURCE)
    raise SystemExit

fps = cap.get(cv2.CAP_PROP_FPS)
if not fps or fps != fps or fps < 1 or fps > 120:
    fps = 30.0

# A seat cannot be reported as "empty for 20 s" in a clip that is only a few seconds long,
# so short recorded clips use a shorter empty-seat time. Live use and long videos keep EMPTY_SECONDS.
clip_len = (cap.get(cv2.CAP_PROP_FRAME_COUNT) / fps) if IS_FILE else 0
if IS_FILE and not INSTANT_MODE and 0 < clip_len < SHORT_CLIP_SECONDS and SHORT_CLIP_EMPTY < EMPTY_SECONDS:
    print(f"Short clip ({clip_len:.1f}s): a seat counts as left after {SHORT_CLIP_EMPTY}s instead of {EMPTY_SECONDS}s")
    EMPTY_SECONDS = SHORT_CLIP_EMPTY

os.makedirs("snapshots", exist_ok=True)
os.makedirs("results", exist_ok=True)
log_path = "results/alerts.csv"
LOG_HEADER = ["time", "type", "seat", "confidence", "duration_sec", "snapshot", "video_sec", "mode", "source"]
if os.path.exists(log_path):                         # old log with different columns -> keep it as a backup
    with open(log_path) as f:
        first_line = f.readline().strip().split(",")
    if first_line != LOG_HEADER:
        os.replace(log_path, f"results/alerts_old_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv")
if not os.path.exists(log_path):
    with open(log_path, "w", newline="") as f:
        csv.writer(f).writerow(LOG_HEADER)

banner = {"title": "", "detail": "", "until": 0, "color": PHONE_COLOR, "kind": ""}
recent_alerts = deque(maxlen=8)          # (kind, clock, place)
counts = {"phone_detected": 0, "seat_left": 0}
elapsed = 0.0            # seconds since the start (video time for files, real time for live)


# ---------------- Helpers ----------------
def nice(seat):
    return seat.replace("_", " ").title()          # seat_1 -> Seat 1


def sc(box, s):
    return [int(v * s) for v in box]


def text_w(text, scale, thick=1):
    return cv2.getTextSize(text, FONT, scale, thick)[0][0]


def fit_scale(text, scale, max_w, thick=1):
    """Shrink the text scale until the text fits into max_w pixels."""
    while scale > 0.35 and text_w(text, scale, thick) > max_w:
        scale -= 0.05
    return scale


def put(img, text, x, y, scale, color, thick=1):
    cv2.putText(img, text, (int(x), int(y)), FONT, scale, color, thick, AA)


def put_right(img, text, right_x, y, scale, color, thick=1):
    put(img, text, right_x - text_w(text, scale, thick), y, scale, color, thick)


def put_center(img, text, cx, y, scale, color, thick=1, max_w=None):
    if max_w:
        scale = fit_scale(text, scale, max_w, thick)
    put(img, text, cx - text_w(text, scale, thick) / 2, y, scale, color, thick)


def rrect(img, x1, y1, x2, y2, color, r=10):
    """Filled rounded rectangle."""
    cv2.rectangle(img, (x1 + r, y1), (x2 - r, y2), color, -1)
    cv2.rectangle(img, (x1, y1 + r), (x2, y2 - r), color, -1)
    for cx, cy in ((x1 + r, y1 + r), (x2 - r, y1 + r), (x1 + r, y2 - r), (x2 - r, y2 - r)):
        cv2.circle(img, (cx, cy), r, color, -1, AA)


def label(img, text, x, y, color, scale=0.6):
    """Filled text label with its top-left corner at (x, y); kept inside the picture."""
    (tw, th), _ = cv2.getTextSize(text, FONT, scale, 1)
    x = max(0, min(x, img.shape[1] - tw - 12))
    y = max(0, y)
    cv2.rectangle(img, (x, y), (x + tw + 12, y + th + 12), color, -1)
    cv2.putText(img, text, (x + 6, y + th + 4), FONT, scale, WHITE, 1, AA)


def overlap(zone, box):
    """Fraction of the seat zone that is covered by a person box."""
    ix1, iy1 = max(zone[0], box[0]), max(zone[1], box[1])
    ix2, iy2 = min(zone[2], box[2]), min(zone[3], box[3])
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    return inter / ((zone[2] - zone[0]) * (zone[3] - zone[1]))


def seated(zone, box):
    """True if the person is sitting in the zone: the centre of the person is inside the zone
    (with a small margin) and the person covers enough of it. Someone standing next to the seat
    or walking past does not count."""
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    mx, my = (zone[2] - zone[0]) * ZONE_MARGIN, (zone[3] - zone[1]) * ZONE_MARGIN
    inside = zone[0] - mx <= cx <= zone[2] + mx and zone[1] - my <= cy <= zone[3] + my
    return inside and overlap(zone, box) > OCCUPIED_MIN


def seat_of(box):
    """Return the seat zone that contains the centre of a box, or 'hall'."""
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    for s, z in zones.items():
        if z[0] <= cx <= z[2] and z[1] <= cy <= z[3]:
            return s
    return "hall"


def clock_text():
    if IS_FILE:
        return f"{int(elapsed) // 60:02d}:{int(elapsed) % 60:02d}"
    return datetime.now().strftime("%H:%M:%S")


def save_alert(kind, seat, conf, duration, frame):
    """Save a snapshot, log to CSV, play the sound and update the alert strip."""
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    snap = f"snapshots/{kind}_{seat}_{stamp}_{int(elapsed)}s.jpg"
    small = cv2.resize(frame, (320, int(frame.shape[0] * 320 / frame.shape[1])))
    cv2.imwrite(snap, small)
    with open(log_path, "a", newline="") as f:
        csv.writer(f).writerow([datetime.now().isoformat(), kind, seat, round(conf, 2), round(duration, 1),
                                snap, round(elapsed, 1), MODE_NAME, SOURCE_NAME])
    print(f"ALERT: {kind} {seat} confidence={conf:.2f} video_sec={elapsed:.1f}")
    play_sound(kind)

    clock = clock_text()
    where = "Hall" if seat == "hall" else nice(seat)
    if kind == "phone_detected":
        banner.update(title="PHONE DETECTED", color=PHONE_COLOR, kind=kind,
                      detail=f"Location: {where}   |   Confidence: {conf:.0%}   |   {clock}")
    else:
        banner.update(title="SEAT LEFT", color=SEAT_COLOR, kind=kind,
                      detail=f"Location: {where}   |   Seat is empty   |   {clock}")
    banner["until"] = now + BANNER_SECONDS
    recent_alerts.appendleft((kind, clock, where))
    counts[kind] += 1


empty_since = {s: None for s in zones}
present_since = {s: None for s in zones}
last_seen = {s: None for s in zones}
empty_events = {s: 0 for s in zones}      # how many times each seat was marked empty (for the summary)
longest_empty = {s: 0.0 for s in zones}
end_empty = {s: 0.0 for s in zones}
seat_alerted = {s: False for s in zones}
phone_hist = deque(maxlen=PHONE_FRAMES)
last_phone_alert = {}                     # seat -> time of its last phone alert
fullscreen = False
layout = None
frame_idx = 0
t0 = time.time()

cv2.namedWindow(WINDOW, cv2.WINDOW_NORMAL)

# ---------------- Main loop ----------------
while True:
    ok, frame = cap.read()
    if not ok:
        print("Video finished" if IS_FILE else "Could not read a frame from the camera")
        break

    frame_idx += 1
    wall = time.time()
    now = frame_idx / fps if IS_FILE else wall          # logic clock (video time for files)
    elapsed = now if IS_FILE else wall - t0

    fh, fw = frame.shape[:2]
    if layout is None:                                  # worked out once from the first frame
        s = min((MAX_WIN_W - SIDEBAR_W) / fw, (MAX_WIN_H - HEADER_H - STATUS_H) / fh)
        vw, vh = int(fw * s), int(fh * s)
        area_w = max(MIN_VIDEO_W, vw)
        body_h = max(MIN_BODY_H, vh)
        total_w, total_h = area_w + SIDEBAR_W, HEADER_H + STATUS_H + body_h
        layout = (s, vw, vh, area_w, body_h, total_w, total_h)
        cv2.resizeWindow(WINDOW, total_w, total_h)
    s, vw, vh, area_w, body_h, total_w, total_h = layout

    result = model(frame, classes=[0, 67], conf=0.4, imgsz=PHONE_IMGSZ,  verbose=False)[0]
    video = cv2.resize(frame, (vw, vh))

    if sound_kind and wall > sound_until:
        stop_sound()

    persons, phones = [], []
    for box, cls, conf in zip(result.boxes.xyxy.tolist(),
                              result.boxes.cls.tolist(),
                              result.boxes.conf.tolist()):
        if int(cls) == 0:
            persons.append((box, conf))
        else:
            phones.append((box, conf))

    # ---- Draw detections ----
    for pi, (box, conf) in enumerate(persons, start=1):
        x1, y1, x2, y2 = sc(box, s)
        cv2.rectangle(video, (x1, y1), (x2, y2), (0, 200, 0), 2)
        if SHOW_DEBUG:                                              # person number and the centre point used for seats
            label(video, f"P{pi} {conf:.0%}", x1, y1 - 28, (0, 140, 0), 0.55)
            cv2.circle(video, ((x1 + x2) // 2, (y1 + y2) // 2), 7, (0, 255, 255), -1)
        else:
            label(video, "Person", x1, y1 - 28, (0, 140, 0), 0.55)
    for box, conf in phones:
        x1, y1, x2, y2 = sc(box, s)
        cv2.rectangle(video, (x1, y1), (x2, y2), PHONE_COLOR, 3)
        label(video, f"PHONE {conf:.0%}" if SHOW_DEBUG else "PHONE", x1, y1 - 28, PHONE_COLOR, 0.65)

    # ---- Seat monitoring ----
    # Each person can sit in only ONE seat: the seat whose centre is closest to the person's centre.
    # (A wide person next to an empty seat must not make that empty seat look occupied.)
    owner = {}
    for pi, (b, _) in enumerate(persons, start=1):
        pcx, pcy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        best_seat, best_d = None, None
        for seat_name, z in zones.items():
            if seated(z, b):
                d = math.hypot(pcx - (z[0] + z[2]) / 2, pcy - (z[1] + z[3]) / 2)
                if best_d is None or d < best_d:
                    best_seat, best_d = seat_name, d
        if best_seat is not None:
            owner[pi] = best_seat

    seat_rows = []
    for seat, zone in zones.items():
        cover = max([overlap(zone, b) for b, _ in persons], default=0)
        claimers = [pi for pi, seat_name in owner.items() if seat_name == seat]
        here = len(claimers) > 0                                 # someone is sitting in the zone right now
        if here:
            last_seen[seat] = now
            if present_since[seat] is None:
                present_since[seat] = now
        else:
            present_since[seat] = None
            if last_seen[seat] is None:
                last_seen[seat] = now                            # grace period also at the start
        if here:
            # once the seat was empty, the student must stay back for RETURN_SECONDS
            occupied = empty_since[seat] is None or now - present_since[seat] >= RETURN_SECONDS
        else:
            # a person who is only missed for a moment (detector dropout) still counts as seated
            occupied = empty_since[seat] is None and now - last_seen[seat] <= HOLD_SECONDS
        secs = 0
        if occupied:
            seat_alerted[seat] = False
            empty_since[seat] = None
            if not any(seat_alerted.values()):      # student is back: stop sound and banner now
                if sound_kind == "seat_left":
                    stop_sound()
                if banner["kind"] == "seat_left":
                    banner["until"] = 0
            color = GREEN
            text = nice(seat)
        else:
            if empty_since[seat] is None:
                empty_since[seat] = last_seen[seat]  # the seat was left when the student was last seen
                empty_events[seat] += 1
            secs = now - empty_since[seat]
            longest_empty[seat] = max(longest_empty[seat], secs)
            color = RED
            text = f"{nice(seat)} EMPTY"
            if secs >= EMPTY_SECONDS and not seat_alerted[seat]:
                seat_alerted[seat] = True
                save_alert("seat_left", seat, 1.0, secs, frame)
        end_empty[seat] = secs
        if SHOW_DEBUG:
            text += f" ({cover:.0%}) <- " + (",".join(f"P{p}" for p in claimers) if claimers else "nobody")
        zx1, zy1, zx2, zy2 = sc(zone, s)
        cv2.rectangle(video, (zx1, zy1), (zx2, zy2), color, 2)
        label(video, text, zx1 + 2, zy1 + 2, color, 0.6)       # label sits inside the zone
        seat_rows.append((seat, occupied, secs))

    # ---- Phone monitoring ----
    # Each seat is counted on its own, so an alert at one seat does not hide a phone at another seat.
    # The confidence comes from the latest sighting, because the phone can be missed in this exact frame.
    frame_phones = {}
    for box, conf in phones:
        seat = seat_of(box)
        frame_phones[seat] = max(conf, frame_phones.get(seat, 0))
    phone_hist.append(frame_phones)
    count = 0                                           # highest count of any seat (shown in the header)
    for seat in {k for f in phone_hist for k in f}:
        seen = [f[seat] for f in phone_hist if seat in f]
        count = max(count, len(seen))
        # "hall" can be the same phone just outside a seat zone, so it also waits for the other alerts
        last = max(last_phone_alert.values(), default=-999.0) if seat == "hall" else last_phone_alert.get(seat, -999.0)
        if len(seen) >= PHONE_NEEDED and now - last > PHONE_COOLDOWN:
            save_alert("phone_detected", seat, seen[-1], 0, frame)
            last_phone_alert[seat] = now

    # ---------------- Build the screen ----------------
    canvas = np.full((total_h, total_w, 3), DARK, np.uint8)

    # Header
    canvas[0:HEADER_H, :] = HEADER_COLOR
    put(canvas, "E-INVIGILATOR", 20, 40, 0.95, WHITE, 2)
    mode_text = "Instant mode" if INSTANT_MODE else f"Filtered mode  {count}/{PHONE_FRAMES}"
    if IS_FILE:
        mode_text += f"   |   {SOURCE_NAME}"
    put_center(canvas, mode_text, total_w // 2 + 40, 38, 0.7, GREY, 1, max_w=total_w - 560)
    if IS_FILE:
        tag_text, tag_color = "VIDEO", (0, 200, 255)
        clock = clock_text()
    else:
        tag_text, tag_color = "LIVE", (0, 0, 230)
        clock = datetime.now().strftime("%H:%M:%S")
    put_right(canvas, clock, total_w - 20, 38, 0.8, WHITE, 1)
    put_right(canvas, tag_text, total_w - 20 - text_w(clock, 0.8) - 18, 38, 0.8, WHITE, 2)
    cv2.circle(canvas, (int(total_w - 20 - text_w(clock, 0.8) - 18 - text_w(tag_text, 0.8, 2) - 18), 29),
               8, tag_color, -1, AA)

    # Status / alert strip
    sy = HEADER_H
    if now < banner["until"]:
        flash = int(now * 2) % 2 == 0
        bcolor = banner["color"] if flash else tuple(int(c * 0.65) for c in banner["color"])
        canvas[sy:sy + STATUS_H, :] = bcolor
        put_center(canvas, "ALERT: " + banner["title"], total_w // 2, sy + 44, 1.3, WHITE, 3, max_w=total_w - 40)
        put_center(canvas, banner["detail"], total_w // 2, sy + 78, 0.75, WHITE, 1, max_w=total_w - 40)
    else:
        canvas[sy:sy + STATUS_H, :] = OK_COLOR
        put_center(canvas, "ALL CLEAR", total_w // 2, sy + 46, 1.3, WHITE, 3)
        put_center(canvas, f"Monitoring {len(zones)} seat(s)", total_w // 2, sy + 78, 0.75, WHITE, 1)

    # Video (centred in its area)
    vy = HEADER_H + STATUS_H
    xoff = (area_w - vw) // 2
    yoff = (body_h - vh) // 2
    canvas[vy + yoff:vy + yoff + vh, xoff:xoff + vw] = video

    # Side panel
    x0 = area_w
    pad = 20
    right_x = x0 + SIDEBAR_W - pad
    cv2.line(canvas, (x0, vy), (x0, total_h), (95, 95, 95), 2)

    yy = vy + 36
    put(canvas, "SEAT STATUS", x0 + pad, yy, 0.75, GREY, 2)
    yy += 14
    row_h = 52
    for seat, occupied, secs in seat_rows[:MAX_SEAT_ROWS]:
        tint = GREEN_TEXT if occupied else RED_TEXT
        rrect(canvas, x0 + pad, yy, right_x, yy + row_h - 8, CARD)
        cy = yy + (row_h - 8) // 2
        cv2.circle(canvas, (x0 + pad + 24, cy), 10, tint, -1, AA)
        put(canvas, nice(seat), x0 + pad + 48, cy + 9, 0.85, WHITE, 1)
        status = "Occupied" if occupied else f"Empty {secs:.0f}s"
        put_right(canvas, status, right_x - 16, cy + 9, 0.8, tint, 2)
        yy += row_h
    if len(seat_rows) > MAX_SEAT_ROWS:
        put(canvas, f"+{len(seat_rows) - MAX_SEAT_ROWS} more seats", x0 + pad + 10, yy + 20, 0.65, GREY, 1)
        yy += 34

    yy += 22
    put(canvas, "ALERTS SO FAR", x0 + pad, yy, 0.75, GREY, 2)
    yy += 14
    box_w = (SIDEBAR_W - 2 * pad - 14) // 2
    for i, (title, key, tint) in enumerate((("PHONE", "phone_detected", RED_TEXT),
                                           ("SEAT LEFT", "seat_left", ORANGE_TEXT))):
        bx = x0 + pad + i * (box_w + 14)
        rrect(canvas, bx, yy, bx + box_w, yy + 84, CARD)
        put_center(canvas, str(counts[key]), bx + box_w // 2, yy + 46, 1.5, tint, 3)
        put_center(canvas, title, bx + box_w // 2, yy + 74, 0.65, GREY, 1)
    yy += 84 + 34

    put(canvas, "RECENT ALERTS", x0 + pad, yy, 0.75, GREY, 2)
    yy += 14
    foot_y = total_h - 16
    room = (foot_y - 22) - yy
    n_show = min(len(recent_alerts), max(0, room // 46))
    if not recent_alerts:
        put(canvas, "No alerts yet", x0 + pad + 10, yy + 28, 0.7, GREY, 1)
    for kind, clock_t, where in list(recent_alerts)[:n_show]:
        tint = RED_TEXT if kind == "phone_detected" else ORANGE_TEXT
        name = "Phone" if kind == "phone_detected" else "Seat left"
        rrect(canvas, x0 + pad, yy, right_x, yy + 38, CARD)
        cv2.rectangle(canvas, (x0 + pad, yy + 4), (x0 + pad + 6, yy + 34), tint, -1)
        put(canvas, clock_t, x0 + pad + 16, yy + 26, 0.65, GREY, 1)
        put(canvas, name, x0 + pad + 100, yy + 26, 0.75, WHITE, 1)
        put_right(canvas, where, right_x - 12, yy + 26, 0.65, GREY, 1)
        yy += 46

    put(canvas, "ESC exit   F full screen   SPACE pause", x0 + pad, foot_y, 0.5, GREY, 1)

    cv2.imshow(WINDOW, canvas)
    key = cv2.waitKey(1) & 0xFF
    if key == 27:
        break
    if key in (ord("f"), ord("F")):
        fullscreen = not fullscreen
        cv2.setWindowProperty(WINDOW, cv2.WND_PROP_FULLSCREEN,
                              cv2.WINDOW_FULLSCREEN if fullscreen else cv2.WINDOW_NORMAL)
    if key == 32:                                    # SPACE = pause, any key = continue
        if cv2.waitKey(0) & 0xFF == 27:
            break

stop_sound()
cap.release()
cv2.destroyAllWindows()
print(f"Finished. Phone alerts: {counts['phone_detected']}, seat-left alerts: {counts['seat_left']}")
print(f"---- Seat summary (video length {elapsed:.1f}s, a seat-left alert needs {EMPTY_SECONDS}s empty) ----")
for seat in zones:
    note = ""
    if 0 < end_empty[seat] < EMPTY_SECONDS:
        note = "  <- still empty when the video ended, but not long enough for an alert"
    print(f"{nice(seat)}: marked empty {empty_events[seat]} time(s), longest empty {longest_empty[seat]:.1f}s, "
          f"empty at the end {end_empty[seat]:.1f}s{note}")