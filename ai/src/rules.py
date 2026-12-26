"""The alert rules: when does an empty seat or a phone become an alert?

Used by monitor.py (window on the laptop) and by service.py (web and mobile app),
so both always give the same alerts. No camera, window or sound in this file.
"""
import math
from collections import deque

# What the detector looks for (0 = person, 65 = remote control, 67 = cell phone).
# The model often calls a phone that lies on the desk a remote control, so both count as a phone.
PHONE_CLASSES = (65, 67)
PHONE_CONF = 0.4         # lowest confidence for a phone
PERSON_CONF = 0.4        # lowest confidence for a person who sits down on an empty seat
PERSON_STAY_CONF = 0.2   # enough to believe that a seated student is still there (small or half hidden students get a low value)
DETECT = {"classes": [0, *PHONE_CLASSES], "conf": PERSON_STAY_CONF, "imgsz": 1280}   # a bigger imgsz finds small phones better but is slower

EMPTY_SECONDS = 20       # seconds a seat must stay empty before the alert
SHORT_CLIP_SECONDS = 30  # a recorded video shorter than this is a "short clip"
SHORT_CLIP_EMPTY = 3     # for short clips a seat counts as left after this many seconds (state this in the report)
OCCUPIED_MIN = 0.2       # share of the seat zone a person must cover to count as seated
ZONE_MARGIN = 0.20       # the centre of the person must be inside the seat zone (plus this margin)
HOLD_SECONDS = 2.0       # a seat stays "occupied" this long after the person was last seen (ignores detection dropouts)
RETURN_SECONDS = 0.5     # a student must be back in the seat this long before the seat counts as occupied again
PHONE_FRAMES = 10        # window size for the phone filter
PHONE_NEEDED = 3         # frames with a phone at the same seat needed inside the window (8 was too late: a phone in the hand is missed in many frames)
PHONE_SECONDS = 3        # sightings older than this do not count (matters when only a few frames per second are checked)
SLOW_GAP = 0.15          # with more seconds than this between two checked frames, one sighting less is enough
PHONE_COOLDOWN = 5       # seconds before another phone alert can fire for the same seat


def centre(box):
    return (box[0] + box[2]) / 2, (box[1] + box[3]) / 2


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
    cx, cy = centre(box)
    mx, my = (zone[2] - zone[0]) * ZONE_MARGIN, (zone[3] - zone[1]) * ZONE_MARGIN
    inside = zone[0] - mx <= cx <= zone[2] + mx and zone[1] - my <= cy <= zone[3] + my
    return inside and overlap(zone, box) > OCCUPIED_MIN


def split_boxes(boxes):
    """Turn a YOLO result (result.boxes) into two lists of (box, confidence): persons and phones."""
    persons, phones = [], []
    for box, cls, conf in zip(boxes.xyxy.tolist(), boxes.cls.tolist(), boxes.conf.tolist()):
        if int(cls) not in PHONE_CLASSES:
            persons.append((box, conf))
        elif conf >= PHONE_CONF:
            phones.append((box, conf))
    return persons, phones


class AlertRules:
    """Give update() the detections of each frame; it returns the new alerts of that frame."""

    def __init__(self, zones, empty_seconds=EMPTY_SECONDS, phone_needed=PHONE_NEEDED):
        self.zones = zones
        self.empty_seconds = empty_seconds
        self.phone_needed = phone_needed
        self.seats = {s: {"occupied": True, "empty_sec": 0.0, "cover": 0.0, "claimers": []} for s in zones}
        self.phone_count = 0                                 # highest phone count of any seat in the window
        self.seat_alerted = {s: False for s in zones}
        self.empty_events = {s: 0 for s in zones}            # how many times each seat was marked empty
        self.longest_empty = {s: 0.0 for s in zones}
        self._empty_since = {s: None for s in zones}
        self._present_since = {s: None for s in zones}
        self._last_seen = {s: None for s in zones}
        self._phone_hist = deque(maxlen=PHONE_FRAMES)
        self._last_phone_alert = {}                          # seat -> time of its last phone alert

    def seat_of(self, box):
        """Return the seat zone that contains the centre of a box, or 'hall'."""
        cx, cy = centre(box)
        for s, z in self.zones.items():
            if z[0] <= cx <= z[2] and z[1] <= cy <= z[3]:
                return s
        return "hall"

    def update(self, persons, phones, now):
        """persons, phones = lists of (box, confidence); now = time in seconds."""
        return self._check_seats(persons, now) + self._check_phones(phones, now)

    def _check_seats(self, persons, now):
        # Each person can sit in only ONE seat: the seat whose centre is closest to the person's centre.
        # (A wide person next to an empty seat must not make that empty seat look occupied.)
        owner = {}
        # A person with a low confidence can keep a seat occupied, but cannot fill an empty one.
        for pi, (box, conf) in enumerate(persons, start=1):
            options = [(math.dist(centre(box), centre(z)), i, s)
                       for i, (s, z) in enumerate(self.zones.items())
                       if seated(z, box) and (conf >= PERSON_CONF or self._empty_since[s] is None)]
            if options:
                owner[pi] = min(options)[2]

        alerts = []
        for seat, zone in self.zones.items():
            claimers = [pi for pi, s in owner.items() if s == seat]
            if claimers:                                         # someone is sitting in the zone right now
                self._last_seen[seat] = now
                if self._present_since[seat] is None:
                    self._present_since[seat] = now
                # once the seat was empty, the student must stay back for RETURN_SECONDS
                occupied = self._empty_since[seat] is None or now - self._present_since[seat] >= RETURN_SECONDS
            else:
                self._present_since[seat] = None
                if self._last_seen[seat] is None:
                    self._last_seen[seat] = now                  # grace period also at the start
                # a person who is only missed for a moment (detector dropout) still counts as seated
                occupied = self._empty_since[seat] is None and now - self._last_seen[seat] <= HOLD_SECONDS
            secs = 0.0
            if occupied:
                self.seat_alerted[seat] = False
                self._empty_since[seat] = None
            else:
                if self._empty_since[seat] is None:
                    self._empty_since[seat] = self._last_seen[seat]   # left when the student was last seen
                    self.empty_events[seat] += 1
                secs = now - self._empty_since[seat]
                self.longest_empty[seat] = max(self.longest_empty[seat], secs)
                if secs >= self.empty_seconds and not self.seat_alerted[seat]:
                    self.seat_alerted[seat] = True
                    alerts.append({"type": "seat_left", "seat": seat, "confidence": 1.0, "duration": secs})
            self.seats[seat] = {"occupied": occupied, "empty_sec": secs, "claimers": claimers,
                                "cover": max([overlap(zone, b) for b, _ in persons], default=0)}
        return alerts

    def _check_phones(self, phones, now):
        # Each seat is counted on its own, so an alert at one seat does not hide a phone at another seat.
        # The confidence comes from the latest sighting, because the phone can be missed in this exact frame.
        frame_phones = {}
        for box, conf in phones:
            seat = self.seat_of(box)
            frame_phones[seat] = max(conf, frame_phones.get(seat, 0))
        self._phone_hist.append((now, frame_phones))
        recent = [f for t, f in self._phone_hist if now - t <= PHONE_SECONDS]
        # Frames that follow each other quickly look almost the same. When the laptop checks only a few
        # frames per second, each sighting is stronger proof, and waiting for more takes too long.
        gap = (now - self._phone_hist[0][0]) / max(1, len(self._phone_hist) - 1)
        needed = max(1, self.phone_needed - 1) if gap > SLOW_GAP else self.phone_needed
        alerts = []
        self.phone_count = 0
        for seat in sorted({k for f in recent for k in f}, key=lambda k: (k == "hall", k)):
            seen = [f[seat] for f in recent if seat in f]
            self.phone_count = max(self.phone_count, len(seen))
            # "hall" can be the same phone just outside a seat zone, so it also waits for the other alerts
            if seat == "hall":
                last = max(self._last_phone_alert.values(), default=-math.inf)
            else:
                last = self._last_phone_alert.get(seat, -math.inf)
            if len(seen) >= needed and now - last > PHONE_COOLDOWN:
                self._last_phone_alert[seat] = now
                alerts.append({"type": "phone_detected", "seat": seat, "confidence": seen[-1], "duration": 0.0})
        return alerts
