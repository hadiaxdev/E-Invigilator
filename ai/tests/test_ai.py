"""Run from the ai folder:  python -m unittest discover tests
Uses invented detections and drawn frames: no camera, no model and no real student data."""
import os
import sys
import tempfile
import time
import unittest
from types import SimpleNamespace

import cv2
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
from starlette.testclient import TestClient

import service
from rules import AlertRules

ZONES = {"seat_1": [0, 0, 100, 200], "seat_2": [200, 0, 300, 200]}
P1, P2 = ([0, 0, 100, 200], 0.9), ([200, 0, 300, 200], 0.9)
PHONE_1, PHONE_2 = ([40, 90, 60, 110], 0.5), ([240, 90, 260, 110], 0.7)


def play(rules, frames, fps=10):
    """frames = list of (persons, phones); returns [(time, type, seat)]"""
    out = []
    for i, (persons, phones) in enumerate(frames):
        out += [(i / fps, a["type"], a["seat"]) for a in rules.update(persons, phones, i / fps)]
    return out


class RulesTest(unittest.TestCase):
    def test_seat_left_alerts_once_after_the_set_time(self):
        frames = [([P1, P2], [])] * 10 + [([P1], [])] * 100
        self.assertEqual(play(AlertRules(ZONES, empty_seconds=5), frames), [(5.9, "seat_left", "seat_2")])

    def test_short_dropout_is_ignored(self):
        frames = ([([P1, P2], [])] * 10 + [([P1], [])] * 15) * 4
        self.assertEqual(play(AlertRules(ZONES, empty_seconds=1), frames), [])

    def test_phone_needs_three_sightings(self):
        one = [([P1, P2], [PHONE_1])]
        none = [([P1, P2], [])]
        self.assertEqual(play(AlertRules(ZONES), one * 2 + none * 20), [])
        self.assertEqual(play(AlertRules(ZONES), (one + none * 2) * 3), [(0.6, "phone_detected", "seat_1")])

    def test_student_with_low_confidence_keeps_the_seat(self):
        weak = (P2[0], 0.25)
        self.assertEqual(play(AlertRules(ZONES, empty_seconds=3), [([P1, weak], [])] * 100), [])
        # but a weak detection does not fill a seat that is already empty
        frames = [([P1, P2], [])] * 5 + [([P1], [])] * 25 + [([P1, weak], [])] * 30
        self.assertEqual([a[2] for a in play(AlertRules(ZONES, empty_seconds=3), frames)], ["seat_2"])

    def test_slow_laptop_needs_two_sightings_within_three_seconds(self):
        seen, none = [([P1, P2], [PHONE_1])], [([P1, P2], [])]
        self.assertEqual(play(AlertRules(ZONES), none * 4 + seen + none * 2 + seen, fps=2), [(3.5, "phone_detected", "seat_1")])
        self.assertEqual(play(AlertRules(ZONES), none * 4 + seen + none * 7 + seen, fps=2), [])

    def test_phone_at_second_seat_is_not_hidden_by_the_first(self):
        frames = [([P1, P2], [PHONE_1])] * 5 + [([P1, P2], [PHONE_2])] * 5
        self.assertEqual([a[2] for a in play(AlertRules(ZONES), frames)], ["seat_1", "seat_2"])


class FakeModel:
    """Everyone is seated, and a phone is visible at seat_1 all the time."""

    def __call__(self, frame, **_):
        boxes = np.array([P1[0], P2[0], PHONE_1[0]], float)
        return [SimpleNamespace(boxes=SimpleNamespace(xyxy=boxes, cls=np.array([0, 0, 67]), conf=np.array([.9, .9, .5])))]


class ServiceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory()
        cls.video = os.path.join(cls.dir.name, "v.avi")
        w = cv2.VideoWriter(cls.video, cv2.VideoWriter_fourcc(*"MJPG"), 30, (320, 240))
        for _ in range(45):
            w.write(np.full((240, 320, 3), 90, np.uint8))
        w.release()
        service.monitor.model = FakeModel()
        cls.web = TestClient(service.app)

    @classmethod
    def tearDownClass(cls):
        cls.dir.cleanup()

    def wait(self):
        for _ in range(100):
            if not service.monitor.busy():
                return self.web.get("/monitor/status").json()
            time.sleep(0.1)
        self.fail("monitoring did not end")

    def start(self, **data):
        return self.web.post("/monitor/start", json={"examId": "e1", "source": self.video, "zones": ZONES, **data})

    def test_video_gives_one_alert_with_snapshot(self):
        for realtime in (False, True):
            self.assertEqual(self.start(realtime=realtime).status_code, 202)
            status = self.wait()
            self.assertEqual((status["state"], status["alertCount"], status["error"]), ("finished", 1, None))
            alert = self.web.get("/alerts").json()[-1]
            self.assertEqual((alert["type"], alert["seat"], alert["priority"], alert["examId"]),
                             ("phone_detected", "seat_1", "high", "e1"))
            snapshot = self.web.get(f"/alerts/{alert['alertId']}/snapshot.jpg")
            self.assertEqual(snapshot.content[:2], b"\xff\xd8")
            self.assertEqual(self.web.get("/alerts", params={"after": alert["no"]}).json(), [])

    def test_start_twice_and_stop(self):
        self.start()
        self.assertEqual(self.start().status_code, 409)
        self.assertEqual(self.web.post("/monitor/stop", json={}).json()["state"], "finished")

    def test_missing_video_is_an_error(self):
        self.start(source="videos/not_there.mp4")
        status = self.wait()
        self.assertEqual(status["state"], "error")
        self.assertIn("Could not open", status["error"])

    def test_wrong_requests(self):
        for bad in ({"examId": ""}, {"source": True}, {"zones": {"seat_1": [5, 5, 1, 1]}}, {"emptySeconds": 0},
                    {"phoneNeeded": 1.5}):
            self.assertEqual(self.start(**bad).status_code, 400, bad)
        self.assertEqual(self.web.post("/monitor/start", content="{}").status_code, 415)
        self.assertEqual(self.web.post("/faces/verify", json={"photo": "x", "students": []}).status_code, 400)
        self.assertEqual(self.web.post("/faces/embedding", json={"photos": ["not base64!"]}).status_code, 400)

    def test_api_key(self):
        old, service.API_KEY = service.API_KEY, "secret"
        try:
            self.assertEqual(self.web.get("/health").status_code, 401)
            self.assertEqual(self.web.get("/health", headers={"X-API-Key": "secret"}).status_code, 200)
        finally:
            service.API_KEY = old


if __name__ == "__main__":
    unittest.main()
