print("SPEED TEST V1 LOADED")
import cv2, time, csv, os
from ultralytics import YOLO

# ---------------- Settings ----------------
VIDEO = "videos/video2.mp4"      # any recorded video
SIZES = [640, 960, 1280]         # detector input sizes to compare
FRAMES = 60                      # how many frames to time for each size

model = YOLO("yolov8n.pt")
rows = []
for size in SIZES:
    cap = cv2.VideoCapture(VIDEO)
    ok, frame = cap.read()
    if not ok:
        print("Could not read the video:", VIDEO)
        raise SystemExit
    model(frame, classes=[0, 67], conf=0.4, imgsz=size, verbose=False)      # warm-up (not timed)
    times = []
    while len(times) < FRAMES:
        ok, frame = cap.read()
        if not ok:
            break
        t = time.perf_counter()
        model(frame, classes=[0, 67], conf=0.4, imgsz=size, verbose=False)
        times.append(time.perf_counter() - t)
    cap.release()
    if not times:
        continue
    ms = 1000 * sum(times) / len(times)
    print(f"imgsz {size}: {ms:.0f} ms per frame  =  {1000 / ms:.1f} FPS  ({len(times)} frames timed)")
    rows.append({"imgsz": size, "ms_per_frame": round(ms), "fps": round(1000 / ms, 1), "frames": len(times)})

os.makedirs("results", exist_ok=True)
with open("results/speed.csv", "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=["imgsz", "ms_per_frame", "fps", "frames"])
    w.writeheader()
    w.writerows(rows)
print("Saved: results/speed.csv")