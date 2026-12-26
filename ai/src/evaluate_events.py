print("EVENT EVALUATION V2 LOADED")
import os
import cv2
import pandas as pd

# ---------------- Settings ----------------
ALERTS = "results/alerts.csv"
TRUTH = "results/ground_truth.csv"
VIDEO_DIR = "videos"        # folder that contains the test videos
MODE = "filtered"        # which monitor run to evaluate: "filtered" or "instant"
TOLERANCE = 2.0          # an alert may come up to this many seconds after the real event ended
OUT = f"results/event_metrics_{MODE}.csv"


def read_table(path, needed):
    """Read a CSV file (also if Notepad saved it as UTF-16 / with a BOM) and explain clearly what is wrong."""
    if not os.path.exists(path):
        print(f"File not found: {path}")
        raise SystemExit
    if os.path.getsize(path) == 0:
        print(f"The file is empty: {path}")
        raise SystemExit
    table, last_error = None, None
    for enc in ("utf-8-sig", "utf-16", "cp1252"):
        try:
            table = pd.read_csv(path, encoding=enc, skipinitialspace=True)
            break
        except Exception as err:                       # try the next encoding
            last_error = err
    if table is None:
        print(f"Could not read {path}: {last_error}")
        raise SystemExit
    table.columns = [str(c).strip() for c in table.columns]
    missing = [c for c in needed if c not in table.columns]
    if missing:
        print(f"{path} has no column(s) {missing}. The first line must be: {','.join(needed)}")
        print("Columns found:", list(table.columns))
        raise SystemExit
    for c in table.columns:                            # remove spaces around text values
        if table[c].dtype == object:
            table[c] = table[c].str.strip()
    return table


alerts = read_table(ALERTS, ["type", "seat", "video_sec", "mode", "source"])
truth = read_table(TRUTH, ["video", "type", "start_sec", "end_sec"])
truth["start_sec"] = pd.to_numeric(truth["start_sec"], errors="coerce")
truth["end_sec"] = pd.to_numeric(truth["end_sec"], errors="coerce")
if truth[["start_sec", "end_sec"]].isna().any().any():
    print("start_sec / end_sec must be numbers, for example 6.0 and 19.0 (use a dot, not a colon)")
    raise SystemExit
alerts = alerts[alerts["mode"] == MODE].copy()
videos = sorted(truth["video"].unique())
alerts = alerts[alerts["source"].isin(videos)]
events = truth[truth["type"] != "none"].copy()          # rows with type "none" only say: nothing happens in this video


def video_seconds(name):
    cap = cv2.VideoCapture(os.path.join(VIDEO_DIR, name))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    frames = cap.get(cv2.CAP_PROP_FRAME_COUNT)
    cap.release()
    if frames > 0:
        return frames / fps
    sub = alerts[alerts["source"] == name]
    print(f"  (video {name} not found in {VIDEO_DIR}/, using last alert time as length)")
    return float(sub["video_sec"].max()) if len(sub) else 0.0


rows, detail, all_delays = [], [], []
for v in videos:
    ev = events[events["video"] == v].sort_values("start_sec").reset_index(drop=True)
    al = alerts[alerts["source"] == v].sort_values("video_sec").reset_index(drop=True)
    used_event = set()
    tp = dup = 0
    delays = []
    false_alerts = []
    for _, a in al.iterrows():
        hit = None
        for i, e in ev.iterrows():
            if e["type"] != a["type"]:
                continue
            if "seat" in ev.columns and isinstance(e.get("seat"), str) and e["seat"] != a["seat"]:
                continue
            if e["start_sec"] <= a["video_sec"] <= e["end_sec"] + TOLERANCE:
                hit = i
                break
        if hit is None:
            false_alerts.append(a)
        elif hit in used_event:
            dup += 1                                   # a repeated alert for an event that was already caught
        else:
            used_event.add(hit)
            tp += 1
            delays.append(a["video_sec"] - ev.loc[hit, "start_sec"])
            all_delays.append(a["video_sec"] - ev.loc[hit, "start_sec"])
    missed = [ev.loc[i] for i in range(len(ev)) if i not in used_event]
    rows.append({"video": v, "length_s": round(video_seconds(v), 1), "real_events": len(ev), "alerts": len(al),
                 "TP": tp, "FP": len(false_alerts), "FN": len(missed), "repeats": dup,
                 "avg_delay_s": round(sum(delays) / len(delays), 1) if delays else None})
    for a in false_alerts:
        detail.append(f"  FALSE ALERT in {v}: {a['type']} at {a['video_sec']}s ({a['seat']})")
    for e in missed:
        detail.append(f"  MISSED EVENT in {v}: {e['type']} at {e['start_sec']}-{e['end_sec']}s")

res = pd.DataFrame(rows)
print(f"\nMode: {MODE}   (tolerance {TOLERANCE}s)")
print(res.to_string(index=False))
print("\nDetails:")
print("\n".join(detail) if detail else "  none")

tp, fp, fn = int(res["TP"].sum()), int(res["FP"].sum()), int(res["FN"].sum())
hours = res["length_s"].sum() / 3600
precision = tp / (tp + fp) if tp + fp else float("nan")
recall = tp / (tp + fn) if tp + fn else float("nan")
f1 = 2 * precision * recall / (precision + recall) if tp else float("nan")
print("\nOverall")
print(f"  Precision: {precision:.2f}   Recall: {recall:.2f}   F1: {f1:.2f}")
print(f"  False alerts per hour: {fp / hours:.1f}  ({fp} false alerts in {res['length_s'].sum():.0f} s of video)" if hours else "  no video length")
print(f"  Average detection delay: {sum(all_delays) / len(all_delays):.1f} s" if all_delays else "  Average detection delay: n/a")

res.to_csv(OUT, index=False)
print(f"\nSaved: {OUT}")