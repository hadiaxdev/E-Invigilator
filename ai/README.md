# AI module

Face check at the entrance, empty-seat detection and phone detection.
The web and mobile apps use it through the AI service, see [API.md](API.md).
Test results and limits: [RESULTS.md](RESULTS.md). Viva notes: [VIVA.md](VIVA.md).
The system only flags moments. A human makes the final decision.

## Setup (Windows, run inside the `ai` folder)

```
python -m venv venv
.\venv\Scripts\python.exe -m pip install --no-deps -r requirements.txt
```

`--no-deps` is needed: `face-recognition` asks for `dlib`, which has to be compiled.
The list already contains `dlib-bin`, the ready-made version.
If you see `No module named 'pkg_resources'`, run
`.\venv\Scripts\python.exe -m pip install "setuptools<81"`.

## Run (from the `ai` folder)

| Command | What it does |
|---|---|
| `.\venv\Scripts\python.exe src\service.py` | Starts the AI service, test page at http://127.0.0.1:8000 |
| `.\venv\Scripts\python.exe src\enroll.py` | Turns the photos in `enroll_photos` into embeddings |
| `.\venv\Scripts\python.exe src\entry_checkup.py` | Face check at the entrance |
| `.\venv\Scripts\python.exe src\setup_zones.py` | Marks the seat zones |
| `.\venv\Scripts\python.exe src\monitor.py` | Watches seats and phones |
| `.\venv\Scripts\python.exe src\monitor.py videos\video2.mp4` | The same for another video (`0` = webcam) |
| `.\venv\Scripts\python.exe src\phone_check.py videos\video2.mp4` | Shows when the model sees a phone (`--model yolov8s.pt` tries a bigger model) |
| `.\venv\Scripts\python.exe src\live_check.py` | Shows which alerts a live camera would give at the speed of this laptop |
| `.\venv\Scripts\python.exe src\evaluate_events.py` | Precision, recall and delay |
| `.\venv\Scripts\python.exe -m streamlit run src\dashboard.py` | Old review dashboard |

The alert rules (seconds, frames) are in `src\rules.py`. Tests: `python -m unittest discover tests`
(needs `pip install httpx`, already in the list).

Photos, embeddings, snapshots, videos and results stay on your own computer (see `.gitignore`).
