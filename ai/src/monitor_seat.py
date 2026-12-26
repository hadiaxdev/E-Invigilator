print("SEAT MONITOR V4 LOADED")
from ultralytics import YOLO
import cv2, json, time, csv, os, wave, struct, math, winsound
from collections import deque
from datetime import datetime

# ---------------- Settings ----------------
SOUND_ON = True          # set False to mute alerts
SOUND_SECONDS = 5        # maximum length of the alert sound
EMPTY_SECONDS = 1        # seconds a seat must stay empty before an alert (use 20 for the final test)
OCCUPIED_MIN = 0.2       # share of the seat zone a person must cover to count as seated
BANNER_SECONDS = 5       # how long the on-screen alert banner stays
CAMERA_BACKEND = cv2.CAP_MSMF   # use the backend that worked on your laptop
SEAT_COLOR = (0, 140, 255)      # orange (BGR)

FONT = cv2.FONT_HERSHEY_SIMPLEX
AA = cv2.LINE_AA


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
SEAT_PATH = os.path.abspath("sounds/seat.wav")
make_wav(SEAT_PATH, [(1800, 250), (0, 250)])

sound_playing, sound_until = False, 0


def play_sound():
    global sound_playing, sound_until
    if not SOUND_ON:
        return
    winsound.PlaySound(SEAT_PATH, winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_LOOP)
    sound_playing = True
    sound_until = time.time() + SOUND_SECONDS


def stop_sound():
    global sound_playing
    try:
        winsound.PlaySound(None, winsound.SND_ASYNC)
    except RuntimeError:
        pass
    sound_playing = False


# ---------------- Setup ----------------
zones = json.load(open("zones.json"))
model = YOLO("yolov8n.pt")
cap = cv2.VideoCapture(0, CAMERA_BACKEND)

os.makedirs("snapshots", exist_ok=True)
os.makedirs("results", exist_ok=True)
log_path = "results/alerts.csv"
if not os.path.exists(log_path):
    with open(log_path, "w", newline="") as f:
        csv.writer(f).writerow(["time", "type", "seat", "confidence", "duration_sec", "snapshot"])

banner_until = 0
alert_count = 0
recent_alerts = deque(maxlen=3)


def blend(img, x1, y1, x2, y2, color, alpha=0.6):
    overlay = img.copy()
    cv2.rectangle(overlay, (x1, y1), (x2, y2), color, -1)
    cv2.addWeighted(overlay, alpha, img, 1 - alpha, 0, img)


def center_text(img, text, y, scale, color, thickness):
    (tw, _), _ = cv2.getTextSize(text, FONT, scale, thickness)
    cv2.putText(img, text, ((img.shape[1] - tw) // 2, y), FONT, scale, color, thickness, AA)


def tag(img, text, x, y, color, scale=0.6):
    (tw, th), _ = cv2.getTextSize(text, FONT, scale, 1)
    cv2.rectangle(img, (x, max(0, y - th - 10)), (x + tw + 10, y), color, -1)
    cv2.putText(img, text, (x + 5, y - 5), FONT, scale, (255, 255, 255), 1, AA)


def overlap(zone, box):
    ix1, iy1 = max(zone[0], box[0]), max(zone[1], box[1])
    ix2, iy2 = min(zone[2], box[2]), min(zone[3], box[3])
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    return inter / ((zone[2] - zone[0]) * (zone[3] - zone[1]))


def save_alert(seat, duration, frame):
    global banner_until, alert_count
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    snap = f"snapshots/seat_left_{seat}_{stamp}.jpg"
    small = cv2.resize(frame, (320, int(frame.shape[0] * 320 / frame.shape[1])))
    cv2.imwrite(snap, small)
    with open(log_path, "a", newline="") as f:
        csv.writer(f).writerow([datetime.now().isoformat(), "seat_left", seat, 1.0, round(duration, 1), snap])
    print("ALERT: seat_left", seat)
    play_sound()
    banner_until = time.time() + BANNER_SECONDS
    recent_alerts.appendleft(f"{datetime.now().strftime('%H:%M:%S')}   SEAT LEFT   {seat}")
    alert_count += 1


empty_since = {s: None for s in zones}
seat_alerted = {s: False for s in zones}

# ---------------- Main loop ----------------
while True:
    ok, frame = cap.read()
    if not ok:
        print("Could not read a frame from the camera")
        break

    result = model(frame, classes=[0], conf=0.4, verbose=False)[0]
    shown = frame.copy()
    h, w = shown.shape[:2]
    now = time.time()
    persons = result.boxes.xyxy.tolist()

    if sound_playing and now > sound_until:
        stop_sound()

    for box, conf in zip(persons, result.boxes.conf.tolist()):
        x1, y1, x2, y2 = map(int, box)
        cv2.rectangle(shown, (x1, y1), (x2, y2), (0, 200, 0), 2)
        tag(shown, f"Person {conf:.0%}", x1, y1, (0, 150, 0), 0.55)

    for seat, zone in zones.items():
        cover = max([overlap(zone, b) for b in persons], default=0)
        if cover > OCCUPIED_MIN:
            seat_alerted[seat] = False
            empty_since[seat] = None
            # Student is back: stop the sound and hide the banner immediately
            if not any(seat_alerted.values()):
                stop_sound()
                banner_until = 0
            color, text = (0, 180, 0), f"{seat} | OCCUPIED {cover:.0%}"
        else:
            if empty_since[seat] is None:
                empty_since[seat] = now
            secs = now - empty_since[seat]
            color, text = (0, 0, 220), f"{seat} | EMPTY {secs:.0f}s ({cover:.0%})"
            if secs >= EMPTY_SECONDS and not seat_alerted[seat]:
                seat_alerted[seat] = True
                save_alert(seat, secs, frame)
        cv2.rectangle(shown, (zone[0], zone[1]), (zone[2], zone[3]), color, 2)
        tag(shown, text, zone[0], zone[1], color)

    # ---- Top status bar ----
    blend(shown, 0, 0, w, 40, (30, 30, 30), 0.7)
    cv2.putText(shown, "E-INVIGILATOR | SEAT MONITOR", (12, 27), FONT, 0.7, (255, 255, 255), 2, AA)
    right = f"Alerts: {alert_count}   {datetime.now().strftime('%H:%M:%S')}"
    (tw, _), _ = cv2.getTextSize(right, FONT, 0.6, 1)
    cv2.putText(shown, right, (w - tw - 12, 27), FONT, 0.6, (255, 255, 255), 1, AA)

    # ---- Alert banner (flashing) ----
    if now < banner_until:
        flash = int(now * 2) % 2 == 0
        bcolor = SEAT_COLOR if flash else tuple(int(c * 0.65) for c in SEAT_COLOR)
        blend(shown, 0, 48, w, 135, bcolor, 0.88)
        center_text(shown, "SEAT LEFT", 100, 1.4, (255, 255, 255), 3)
        center_text(shown, f"Seat empty   |   {datetime.now().strftime('%H:%M:%S')}", 124, 0.65, (255, 255, 255), 1)
        cv2.rectangle(shown, (0, 0), (w - 1, h - 1), bcolor, 6)

    # ---- Recent alerts panel ----
    if recent_alerts:
        panel_h = 28 * len(recent_alerts) + 34
        blend(shown, 0, h - panel_h, w, h, (30, 30, 30), 0.7)
        cv2.putText(shown, "RECENT ALERTS", (12, h - panel_h + 22), FONT, 0.55, (180, 180, 180), 1, AA)
        for i, line in enumerate(recent_alerts):
            cv2.putText(shown, line, (12, h - panel_h + 48 + i * 28), FONT, 0.6, (255, 255, 255), 1, AA)

    cv2.imshow("E-Invigilator - Seat Monitor (press ESC to exit)", shown)
    if cv2.waitKey(1) == 27:
        break

stop_sound()
cap.release()
cv2.destroyAllWindows()