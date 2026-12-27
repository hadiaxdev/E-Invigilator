# Test results of the AI module (26 December 2026)

Measured on Hadia's laptop (CPU only) with three short videos of a simulated exam.
Model YOLOv8n, picture size 1280, phone limit 40%.

## Live speed: about 2.7 to 2.9 frames per second

Each video was played five times like a live camera, each time with other frames (`src/live_check.py`).
All three videos are shorter than 30 seconds, so a seat counted as left after 3 seconds instead of 20.

| Video | What really happens | Result |
|---|---|---|
| video1, 5.9 s | nothing | no alert in 5 of 5 runs |
| video2, 26.1 s | seat 2 takes out a phone at about 4 to 6 s (estimated by eye) | phone alert in 4 of 5 runs, at 18.3 to 18.5 s |
| video2 | seat 3 has a phone at about 20 s | phone alert in 2 of 5 runs, at 21.5 s |
| video3, 7.7 s | seat 3 is left at about 4 s | seat alert in 5 of 5 runs, at 6.8 to 7.6 s |

There were no false alerts in these runs.

## Every frame checked (`monitor.py`, slower than real time)

| Video | Result |
|---|---|
| video1 | no phone or seat alert |
| video2 | seat 2 phone at 12.9 s and again at 18.3 s, seat 3 phone at 20.7 s |

Measured with version 12 of `monitor.py`. The phone rule for this mode has not changed since then.

## Face check at the entrance

Two tries on the test page of the service, each with one student photo. The limit is a distance of 0.45,
and a lower distance means more alike.

| Try | Distance | Answer |
|---|---|---|
| two different people | 0.55 | not on the list, correct |
| the same person, another photo | 0.41 | authorized, correct |

This only shows that the check works on the laptop. Two tries are not an accuracy figure. The 0.41 is
close to the limit, so a student with only one photo could be rejected by mistake. Register every
student with 2 or 3 clear photos in different light.

## What was tried

| Change | Effect | Decision |
|---|---|---|
| 3 of 10 frames instead of 8 of 10 | seat 2 phone at 12.9 s instead of 16.1 s | kept |
| 20% confidence is enough for a student who already sits there | two false "seat left" alerts for seat 1 disappeared | kept |
| 2 sightings instead of 3 on a slow laptop | tested only together with the other changes | kept |
| bigger model YOLOv8s | 1.4 frames per second, phone at about 8 s, and an unclear alert at 0.6 s | not used, too slow for live |
| smaller pictures, 960 or 832 | 5 to 6 frames per second, but the seat 2 phone in video2 was missed in every run | not used |
| counting "remote control" as a phone | false phone alert in video3 in 5 of 5 runs | removed |
| phone limit 50% or 60% | fewer real phones found, no fewer false alerts | not used |

## Limits to state in the report

- Phone detection helps the invigilator but guarantees nothing. A phone that is small, half hidden in
  the hand or visible for only a short time can be missed, or found many seconds late.
- The laptop checks about 3 frames per second. A faster computer or a GPU checks more frames.
- Three short videos in one room are too few for general precision and recall values. The settings
  were also chosen on these same videos, so new videos are needed for a fair test: other light,
  other camera positions, and a longer video without any phone to count false alerts per hour.
- Seat zones fit only the camera position they were drawn for.
- The entry check does not notice a printed photo of a student. The invigilator still looks at the person.
- The face limit 0.45 comes from the tests of the Computer Vision project. False accept and false
  reject rates must be measured with more people.
