"""Which alerts would a live camera give on this laptop? Tries the rules on the test videos.

Run from the ai folder:  python src/live_check.py videos/video1.mp4 videos/video2.mp4 videos/video3.mp4

A slow laptop checks only a few frames per second, and which frames it catches is luck. So the script
looks at the video once, and then plays it five times with other frames, at the measured speed.
Nothing is uploaded and no pictures are saved. The detections are kept in results/, so a second
run with other rules takes only seconds (delete results/live_check_* to start again).
"""
import json
import os
import sys
import time

import cv2

from rules import DETECT, EMPTY_SECONDS, PERSON_CONF, PHONE_CLASS, PHONE_CONF, SHORT_CLIP_EMPTY, SHORT_CLIP_SECONDS, AlertRules, seated

SIZES = [DETECT["imgsz"]]      # add 960 or 832 to compare smaller pictures
TRY_CONF = sorted({PHONE_CONF, 0.4, 0.5, 0.6})      # phone confidence limits to compare
REMOTE_CLASS = 65              # only shown, never counted: does the model mix up a phone and a remote control?
LOOKS_PER_SECOND = 20      # detections stored per second of video
RUNS = 5
EXTRA_SECONDS = 0.02       # reading and drawing, on top of the detector


def look(model, video, size):
    """Return {"ms": time per frame, "length": seconds, "frames": [[time, persons, phones, remotes], ...]}"""
    name = os.path.splitext(os.path.basename(video))[0]
    path = f"results/live_check_{name}_{size}_v2.json"
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    cap = cv2.VideoCapture(video)
    if not cap.isOpened():
        raise SystemExit(f"Could not open the video: {video}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    total = cap.get(cv2.CAP_PROP_FRAME_COUNT) / fps
    step = max(1, round(fps / LOOKS_PER_SECOND))
    settings = {**DETECT, "classes": [0, REMOTE_CLASS, PHONE_CLASS], "imgsz": size}
    n, spent, frames = 0, 0.0, []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        n += 1
        if (n - 1) % step:
            continue
        if not frames:
            model(frame, **settings, verbose=False)                # warm-up, not timed
        start = time.perf_counter()
        boxes = model(frame, **settings, verbose=False)[0].boxes
        spent += time.perf_counter() - start
        found = {0: [], PHONE_CLASS: [], REMOTE_CLASS: []}
        for box, cls, conf in zip(boxes.xyxy.tolist(), boxes.cls.tolist(), boxes.conf.tolist()):
            found[int(cls)].append((box, conf))
        frames.append([n / fps, found[0], found[PHONE_CLASS], found[REMOTE_CLASS]])
        if len(frames) % 40 == 0:
            print(f"  {name}, size {size}: {n / fps:.0f}s of {total:.0f}s", flush=True)
    cap.release()
    if not frames:
        raise SystemExit(f"Could not read any frame from: {video}")
    data = {"ms": 1000 * spent / len(frames), "length": n / fps, "frames": frames}
    os.makedirs("results", exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f)
    return data


def play_live(data, zones, offset, phone_conf):
    """Play the stored detections like the service does: check a frame, then take the newest one."""
    empty = SHORT_CLIP_EMPTY if data["length"] < SHORT_CLIP_SECONDS else EMPTY_SECONDS
    rules, alerts, free_at = AlertRules(zones, empty_seconds=empty), [], offset
    for t, persons, phones, _ in data["frames"]:
        phones = [p for p in phones if p[1] >= phone_conf]
        if t < free_at:
            continue
        free_at = t + data["ms"] / 1000 + EXTRA_SECONDS
        alerts += [(a["type"], a["seat"], t) for a in rules.update(persons, phones, t)]
    return alerts


def report(data, zones):
    frames = data["frames"]
    for seat, zone in zones.items():
        strong = sum(any(c >= PERSON_CONF and seated(zone, b) for b, c in p) for _, p, _, _ in frames)
        weak = sum(any(seated(zone, b) for b, _ in p) for _, p, _, _ in frames)
        print(f"    {seat}: person seen in {strong / len(frames):.0%} of the frames, with low confidence {weak / len(frames):.0%}")
    rules = AlertRules(zones)
    for label, index in (("phone", 2), ("remote (not counted)", 3)):
        seconds = {}
        for frame in frames:
            for box, conf in frame[index]:
                if conf >= 0.4:
                    seconds.setdefault((rules.seat_of(box), int(frame[0])), []).append(conf)
        print(f"    {label} seen: " + (", ".join(
            f"{seat} {t}s x{len(c)} (best {max(c):.2f})" for (seat, t), c in sorted(seconds.items())) or "never"))
    period = data["ms"] / 1000 + EXTRA_SECONDS
    for limit in TRY_CONF:
        found = {}
        for run in range(RUNS):
            for kind, seat, t in play_live(data, zones, run * period / RUNS, limit):
                found.setdefault((kind, seat), {}).setdefault(run, []).append(t)
        print(f"    LIVE with phone limit {limit:.1f}{' (used now)' if limit == PHONE_CONF else ''}:" + ("" if found else " no alerts"))
        for (kind, seat), runs in sorted(found.items()):
            first = [ts[0] for ts in runs.values()]
            print(f"      {kind} {seat}: in {len(runs)} of {RUNS} runs, first at {min(first):.1f}-{max(first):.1f}s")


def main():
    videos = sys.argv[1:] or ["videos/video1.mp4", "videos/video2.mp4", "videos/video3.mp4"]
    for video in videos:
        if not os.path.exists(video):
            raise SystemExit(f"Could not find the video: {video}")
    with open("zones.json") as f:
        zones = json.load(f)
    from ultralytics import YOLO
    model = YOLO("yolov8n.pt")
    results = [(video, size, look(model, video, size)) for video in videos for size in SIZES]
    print("\n==== LIVE CHECK ====")
    for video, size, data in results:
        if size == SIZES[0]:
            print(f"\n{os.path.basename(video)}  ({data['length']:.1f}s)")
        print(f"  size {size}: {1 / (data['ms'] / 1000 + EXTRA_SECONDS):.1f} frames per second")
        report(data, zones)
    print("\n==== END ====")


if __name__ == "__main__":
    main()
