"""Shows when the model sees a phone in a video, and when different alert rules would have fired.

Run from the ai folder:
  python src/phone_check.py videos/video2.mp4
  python src/phone_check.py videos/video2.mp4 --model yolov8s.pt --until 14    (bigger model, first 14 seconds)
  python src/phone_check.py videos/video2.mp4 --zoom                           (also look at each seat zoomed in)
Nothing is uploaded. No pictures are saved, only numbers in results/phone_check_<video>_<model>.csv
"""
import argparse
import csv
import json
import os
import time
from collections import deque

import cv2
from ultralytics import YOLO

ZONES_FILE = "zones.json"
LOW_CONF = 0.10          # keep weak detections too, so we can see what the 0.4 limit throws away
FULL_IMGSZ = 1280        # same as monitor.py
CROP_IMGSZ = 960         # zoomed picture of each seat
CROP_EVERY = 3           # look at the zoomed seats in every 3rd frame (keeps the test short)
COOLDOWN = 5             # seconds between two alerts, same as monitor.py
NAMES = {67: "phone", 65: "remote"}      # the model sometimes calls a phone a remote control

# (name, view, lowest confidence, detections needed, window size)
RULES = [
    ("monitor.py: 0.40, 3 of 10", "full", 0.40, 3, 10),
    ("conf 0.40, 8 of 10 (old)", "full", 0.40, 8, 10),
    ("conf 0.40, 5 of 10", "full", 0.40, 5, 10),
    ("conf 0.30, 8 of 15", "full", 0.30, 8, 15),
    ("conf 0.25, 8 of 15", "full", 0.25, 8, 15),
    ("conf 0.25, 5 of 15", "full", 0.25, 5, 15),
    ("conf 0.20, 8 of 15", "full", 0.20, 8, 15),
    ("zoom, conf 0.40, 3 of 5", "zoom", 0.40, 3, 5),
    ("zoom, conf 0.30, 3 of 5", "zoom", 0.30, 3, 5),
    ("zoom, conf 0.25, 4 of 6", "zoom", 0.25, 4, 6),
]


def seat_of(box, zones):
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    for s, z in zones.items():
        if z[0] <= cx <= z[2] and z[1] <= cy <= z[3]:
            return s
    return "hall"


def detect(model, image, size, dx=0, dy=0):
    """Return [(confidence, class, box in full-frame pixels)]."""
    r = model(image, classes=list(NAMES), conf=LOW_CONF, imgsz=size, verbose=False)[0].boxes
    return [(float(p), int(c), [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy])
            for b, c, p in zip(r.xyxy.tolist(), r.cls.tolist(), r.conf.tolist())]


def crop_box(z, fw, fh):
    """The seat zone, made wider and a little taller so hands and desk are inside."""
    w, h = z[2] - z[0], z[3] - z[1]
    return (max(0, int(z[0] - 0.5 * w)), max(0, int(z[1] - 0.15 * h)),
            min(fw, int(z[2] + 0.5 * w)), min(fh, int(z[3] + 0.15 * h)))


def alerts_for(samples, min_conf, need, window):
    """samples = [(time, best phone confidence, seat)], one per analysed frame.
    Every seat has its own count and cooldown, like in monitor.py."""
    hist, last, out = deque(maxlen=window), {}, []
    for t, conf, seat in samples:
        hist.append(seat if conf >= min_conf else None)
        for s in sorted({h for h in hist if h}):
            before = max(last.values(), default=-999.0) if s == "hall" else last.get(s, -999.0)
            if hist.count(s) >= need and t - before > COOLDOWN:
                out.append(f"{t:.1f}s {s}")
                last[s] = t
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video", nargs="?", default="videos/video2.mp4")
    ap.add_argument("--model", default="yolov8n.pt", help="downloaded automatically the first time")
    ap.add_argument("--until", type=float, default=float("inf"), help="stop at this second of the video")
    ap.add_argument("--zoom", action="store_true", help="also check a zoomed picture of each seat (slower)")
    args = ap.parse_args()
    video = args.video
    with open(ZONES_FILE) as f:
        zones = json.load(f)
    cap = cv2.VideoCapture(video)
    if not cap.isOpened():
        raise SystemExit(f"Could not open the video: {video}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    model = YOLO(args.model)
    views = ("full", "zoom") if args.zoom else ("full",)

    rows, samples = [], {"full": [], "zoom": []}
    n, spent = 0, 0.0
    while n / fps < args.until:
        ok, frame = cap.read()
        if not ok:
            break
        n += 1
        t = n / fps
        fh, fw = frame.shape[:2]
        start = time.perf_counter()
        found = {"full": detect(model, frame, FULL_IMGSZ)}
        spent += time.perf_counter() - start
        if args.zoom and n % CROP_EVERY == 0:
            found["zoom"] = []
            for z in zones.values():
                x1, y1, x2, y2 = crop_box(z, fw, fh)
                if x2 > x1 and y2 > y1:
                    found["zoom"] += detect(model, frame[y1:y2, x1:x2], CROP_IMGSZ, x1, y1)
        for view, dets in found.items():
            for conf, cls, box in dets:
                rows.append([round(t, 2), view, NAMES[cls], round(conf, 2), seat_of(box, zones),
                             *[int(v) for v in box]])
            phones = [d for d in dets if d[1] == 67]
            best = max(phones, key=lambda d: d[0]) if phones else None
            samples[view].append((t, best[0], seat_of(best[2], zones)) if best else (t, 0.0, ""))
        if n % 60 == 0:
            print(f"  working... {t:.0f}s of {min(total / fps, args.until):.0f}s", flush=True)
    cap.release()
    if n == 0:
        raise SystemExit(f"Could not read any frame from: {video}")

    os.makedirs("results", exist_ok=True)
    name = os.path.splitext(os.path.basename(video))[0]
    model_name = os.path.splitext(os.path.basename(args.model))[0]
    out = f"results/phone_check_{name}_{model_name}.csv"
    with open(out, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["time", "view", "class", "confidence", "seat", "x1", "y1", "x2", "y2"])
        w.writerows(rows)

    print(f"\n==== PHONE CHECK: {name}  {model_name}  {fw}x{fh}  {fps:.0f} fps  {n} frames ====")
    print(f"Speed: {1000 * spent / n:.0f} ms per frame = {n / spent:.1f} frames per second")
    print("Each line = 1 second. best = highest confidence, hits = frames with confidence 0.40 or more")
    heads = [f"{view.upper() + ' best':>9} {'hits':>6} {'seat':>7}" for view in views]
    print(f"{'second':>6} | {' | '.join(heads)} | remote")
    for sec in range(int(n / fps) + 1):
        cells = []
        for view in views:
            part = [s for s in samples[view] if int(s[0]) == sec]
            top = max(part, key=lambda s: s[1], default=(0, 0.0, ""))
            hits = sum(s[1] >= 0.40 for s in part)
            cells.append(f"{top[1]:>9.2f} {f'{hits}/{len(part)}':>6} {top[2] or '-':>7}")
        remote = max((r[3] for r in rows if int(r[0]) == sec and r[2] == "remote"), default=0)
        print(f"{sec:>6} | {' | '.join(cells)} | {remote:.2f}")

    print("\nWhen would each rule have given an alert?")
    for label, view, conf, need, window in RULES:
        if view not in views:
            continue
        print(f"  {label:<26} {', '.join(alerts_for(samples[view], conf, need, window)) or 'no alert'}")
    print(f"\nSaved: {out}\n==== END ====")


if __name__ == "__main__":
    main()
