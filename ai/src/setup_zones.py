import cv2, json
from ultralytics import YOLO

# ---------------- Settings ----------------
CAMERA_SOURCE = "videos/video3.mp4"          # 0 = laptop webcam | "http://192.168.1.5:8080/video" = phone | "videos/clip2.mp4" = recorded video
ZONES_FILE = "zones_v3.json"  # use a different file per video if the camera position differs
CAMERA_BACKEND = cv2.CAP_MSMF
MAX_SHOW_W = 1200          # large frames are shown smaller so they fit on the screen

# ---------------- Grab one frame ----------------
if isinstance(CAMERA_SOURCE, int):
    cap = cv2.VideoCapture(CAMERA_SOURCE, CAMERA_BACKEND)
else:
    cap = cv2.VideoCapture(CAMERA_SOURCE)
if not cap.isOpened():
    print("Could not open the camera or video:", CAMERA_SOURCE)
    raise SystemExit

frame = None
for _ in range(15):                       # let the camera warm up
    ok, f = cap.read()
    if ok:
        frame = f
cap.release()
if frame is None:
    print("Could not read a frame")
    raise SystemExit

h, w = frame.shape[:2]
scale = min(1.0, MAX_SHOW_W / w)
view = cv2.resize(frame, (int(w * scale), int(h * scale))) if scale < 1 else frame

# ---------------- Choose mode ----------------
print("Choose how to create seat zones:")
print("  m = manual (draw a box for each seat)")
print("  a = automatic (one zone per person currently seated)")
mode = input("Mode (m/a): ").strip().lower()

zones = {}

if mode == "a":
    result = YOLO("yolov8n.pt")(frame, classes=[0], conf=0.4, verbose=False)[0]
    boxes = sorted(result.boxes.xyxy.tolist(), key=lambda b: b[0])   # left to right
    for i, (x1, y1, x2, y2) in enumerate(boxes, start=1):
        bw, bh = x2 - x1, y2 - y1         # shrink a little so neighbouring seats do not overlap
        zones[f"seat_{i}"] = [int(x1 + 0.15 * bw), int(y1 + 0.1 * bh),
                              int(x2 - 0.15 * bw), int(y2 - 0.1 * bh)]
    shown = view.copy()
    for name, z in zones.items():
        p1, p2 = (int(z[0] * scale), int(z[1] * scale)), (int(z[2] * scale), int(z[3] * scale))
        cv2.rectangle(shown, p1, p2, (0, 200, 0), 2)
        cv2.putText(shown, name, (p1[0], p1[1] - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 200, 0), 2)
    cv2.imshow("Detected seats - press any key to save", shown)
    cv2.waitKey(0)
    cv2.destroyAllWindows()
else:
    print("Draw a box for each seat. Press ENTER after each box. Press ESC when finished.")
    boxes = cv2.selectROIs("Draw seat zones (ENTER = confirm, ESC = finish)", view)
    cv2.destroyAllWindows()
    for i, (x, y, bw, bh) in enumerate(boxes, start=1):
        zones[f"seat_{i}"] = [int(x / scale), int(y / scale),
                              int((x + bw) / scale), int((y + bh) / scale)]

if not zones:
    print("No zones were created. Nothing was saved.")
    raise SystemExit

json.dump(zones, open(ZONES_FILE, "w"))
print(f"{len(zones)} seat zone(s) saved to {ZONES_FILE}")