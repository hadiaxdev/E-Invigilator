print("ENTRY CHECK V4 LOADED")
import face_recognition, cv2, numpy as np, glob, os, csv, time, threading, winsound
from collections import deque, Counter
from datetime import datetime

# ---------------- Settings ----------------
THRESHOLD = 0.45           # face distance limit: lower = stricter (chosen from the FAR/FRR analysis)
AUTHORIZED_IDS = None      # e.g. ["200", "201"] for one exam; None = every enrolled student
VOTE_WINDOW = 5            # the screen shows the majority result of the last 5 checks
VOTE_NEEDED = 4            # at least 4 of those checks must agree, otherwise the screen says VERIFYING
CHECK_EVERY = 3            # run face matching on every 3rd frame (keeps video smooth)
LOG_COOLDOWN = 3           # seconds before the same person is recorded again
SOUND_ON = True
CAMERA_BACKEND = cv2.CAP_MSMF

# Testing: who is standing at the door right now? Press G to switch while running.
TEST_GROUP = "enrolled"    # "enrolled" = student who was enrolled, "unknown" = not enrolled

VIDEO_W, MAX_VIDEO_H, HEADER_H, PANEL_H = 960, 700, 56, 120
GREEN, RED, ORANGE, BLUE = (0, 160, 0), (0, 0, 210), (0, 140, 255), (170, 100, 30)
DARK, WHITE, GREY = (38, 38, 38), (255, 255, 255), (190, 190, 190)
FONT, AA = cv2.FONT_HERSHEY_SIMPLEX, cv2.LINE_AA

# ---------------- Load enrolled students ----------------
known = {}
for path in glob.glob("embeddings/*.npy"):
    key = os.path.basename(path)[:-4]                 # e.g. 200_Ehsan
    if AUTHORIZED_IDS is None or key.split("_")[0] in AUTHORIZED_IDS:
        known[key] = np.load(path)
if not known:
    print("No enrolled students found. Run src/enroll.py first.")
    raise SystemExit
ids = list(known)
vectors = np.array([known[i] for i in ids])
print("Enrolled students:", ids)
print("Threshold:", THRESHOLD)

os.makedirs("results", exist_ok=True)
os.makedirs("snapshots", exist_ok=True)
log_path = "results/entry_records.csv"
if not os.path.exists(log_path):
    with open(log_path, "w", newline="") as f:
        csv.writer(f).writerow(["time", "student", "result", "distance", "match_percent", "note", "group"])


def pretty(key):
    roll, name = key.split("_", 1)
    return f"{roll} - {name}"


def beep(kind):
    if not SOUND_ON:
        return

    def run():
        if kind == "ok":
            winsound.Beep(1300, 200)
        else:
            winsound.Beep(800, 300)
            winsound.Beep(800, 300)

    threading.Thread(target=run, daemon=True).start()


def log_entry(result, key, dist, frame, note=""):
    match = "" if dist is None else round(max(0.0, 1 - dist) * 100)
    with open(log_path, "a", newline="") as f:
        csv.writer(f).writerow([datetime.now().isoformat(), key or "unknown", result,
                                "" if dist is None else round(dist, 3), match, note, TEST_GROUP])
    if result != "AUTHORIZED":                       # one small snapshot for review
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        small = cv2.resize(frame, (320, int(frame.shape[0] * 320 / frame.shape[1])))
        cv2.imwrite(f"snapshots/entry_{result.lower()}_{stamp}.jpg", small)
    print("ENTRY:", result, key or "unknown", f"[{TEST_GROUP}]", note)
    beep("ok" if result == "AUTHORIZED" else "bad")


def check(frame):
    """Return (result, student_key, distance, box) for the largest face in the frame."""
    small = cv2.resize(frame, (0, 0), fx=0.5, fy=0.5)
    rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
    locs = face_recognition.face_locations(rgb)
    if not locs:
        return "NO_FACE", None, None, None
    loc = max(locs, key=lambda l: (l[2] - l[0]) * (l[1] - l[3]))
    enc = face_recognition.face_encodings(rgb, [loc])[0]
    dists = face_recognition.face_distance(vectors, enc)
    j = int(np.argmin(dists))
    d = float(dists[j])
    top, right, bottom, left = [v * 2 for v in loc]  # back to full-frame pixels
    box = (left, top, right, bottom)
    if d <= THRESHOLD:
        return "AUTHORIZED", ids[j], d, box
    return "NOT_ON_LIST", None, d, box


# ---------------- Main loop ----------------
cap = cv2.VideoCapture(0, CAMERA_BACKEND)
WINDOW = "E-Invigilator - Entry Check"
cv2.namedWindow(WINDOW, cv2.WINDOW_NORMAL)

checks = deque(maxlen=VOTE_WINDOW)          # the latest face checks
shown = ("NO_FACE", None, None, None)       # the result the screen shows
verifying = False                           # True while the checks do not agree yet
last_logged = {}
note_text, note_until = "", 0
n = 0

while True:
    ok, frame = cap.read()
    if not ok:
        print("Could not read a frame from the camera")
        break
    now = time.time()
    n += 1

    if n % CHECK_EVERY == 0:
        checks.append(check(frame))
        votes = Counter((c[0], c[1]) for c in checks)
        winner, count = votes.most_common(1)[0]
        if count >= VOTE_NEEDED:                                   # enough checks agree
            verifying = False
            shown = [c for c in checks if (c[0], c[1]) == winner][-1]
            result, key, dist, _ = shown
            who = key or "unknown"
            if result != "NO_FACE" and now - last_logged.get(who, 0) > LOG_COOLDOWN:
                log_entry(result, key, dist, frame)
                last_logged[who] = now
        else:                                                      # checks disagree: do not decide yet
            verifying = True
            shown = checks[-1]

    result, key, dist, box = shown

    # ---- Build the screen ----
    fh, fw = frame.shape[:2]
    s = min(VIDEO_W / fw, MAX_VIDEO_H / fh)
    vw, vh = int(fw * s), int(fh * s)
    video = cv2.resize(frame, (vw, vh))
    if verifying:
        color = BLUE
    else:
        color = {"AUTHORIZED": GREEN, "NOT_ON_LIST": RED, "NO_FACE": ORANGE}[result]
    if box:
        x1, y1, x2, y2 = [int(v * s) for v in box]
        cv2.rectangle(video, (x1, y1), (x2, y2), (200, 200, 200) if verifying else color, 3)

    canvas = np.full((HEADER_H + vh + PANEL_H, VIDEO_W, 3), DARK, np.uint8)
    canvas[0:HEADER_H, :] = (70, 45, 25)
    cv2.putText(canvas, "E-INVIGILATOR  |  ENTRY CHECK", (16, 38), FONT, 0.85, WHITE, 2, AA)
    cv2.putText(canvas, datetime.now().strftime("%H:%M:%S"), (VIDEO_W - 110, 36), FONT, 0.6, WHITE, 1, AA)
    cv2.putText(canvas, f"Test group: {TEST_GROUP.upper()} (G to switch)", (VIDEO_W - 520, 36),
                FONT, 0.55, (0, 220, 255), 1, AA)
    xoff = (VIDEO_W - vw) // 2
    canvas[HEADER_H:HEADER_H + vh, xoff:xoff + vw] = video

    py = HEADER_H + vh
    canvas[py:py + PANEL_H, :] = color
    if verifying:
        title, line = "VERIFYING...", "Hold still and look at the camera"
    elif result == "AUTHORIZED":
        title, line = "AUTHORIZED", f"{pretty(key)}   |   Match {max(0, 1 - dist):.0%}"
    elif result == "NOT_ON_LIST":
        title, line = "NOT ON THE LIST", "Press O for manual override (invigilator)"
    else:
        title, line = "FACE NOT DETECTED", "Please face the camera, one person at a time"
    cv2.putText(canvas, title, (24, py + 52), FONT, 1.5, WHITE, 3, AA)
    cv2.putText(canvas, line, (24, py + 88), FONT, 0.7, WHITE, 1, AA)
    if now < note_until:
        cv2.putText(canvas, note_text, (VIDEO_W - 380, py + 88), FONT, 0.65, WHITE, 2, AA)
    cv2.putText(canvas, "ESC = exit", (VIDEO_W - 130, py + 28), FONT, 0.5, WHITE, 1, AA)

    cv2.imshow(WINDOW, canvas)
    k = cv2.waitKey(1) & 0xFF
    if k == 27:
        break
    if k in (ord("g"), ord("G")):
        TEST_GROUP = "unknown" if TEST_GROUP == "enrolled" else "enrolled"
        checks.clear()                                     # start fresh for the next person
        shown, verifying = ("NO_FACE", None, None, None), False
        print("Test group is now:", TEST_GROUP)
    if k in (ord("o"), ord("O")) and result == "NOT_ON_LIST" and not verifying:
        log_entry("MANUAL_OVERRIDE", None, dist, frame, note="approved by invigilator")
        note_text, note_until = "Override recorded", now + 3

cap.release()
cv2.destroyAllWindows()
