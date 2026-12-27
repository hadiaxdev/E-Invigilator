"""
E-Invigilator - Review Dashboard
Run from the project folder:  python -m streamlit run src/dashboard.py

Tabs:
  1. Overview      - KPIs and charts of all alerts
  2. Alert review  - alert cards with snapshots, human review buttons
  3. Entry log     - entry verification records, FAR / FRR and threshold what-if

The system only flags. A human reviewer makes the final decision.
"""
from pathlib import Path

import altair as alt
import pandas as pd
import streamlit as st

# ----------------------------------------------------------------- paths
ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "results"
ALERTS_CSV = RESULTS / "alerts.csv"
REVIEWS_CSV = RESULTS / "reviews.csv"
ENTRY_CSV = RESULTS / "entry_records.csv"

# ----------------------------------------------------------------- constants
# All alert types the system can raise. They are ALWAYS shown in the filter,
# even when the CSV does not contain them yet.
ALL_TYPES = ["phone_detected", "seat_left"]
TYPE_LABEL = {"phone_detected": "Phone detected", "seat_left": "Seat left empty"}
TYPE_COLOR = {"phone_detected": "#e8590c", "seat_left": "#4263eb"}
TYPE_ICON = {"phone_detected": "\U0001F4F1", "seat_left": "\U0001FA91"}

STATUSES = ["New", "Reviewed - ignore", "Needs follow-up"]
STATUS_COLOR = {"New": "#868e96", "Reviewed - ignore": "#2f9e44", "Needs follow-up": "#e03131"}
DEFAULT_SEATS = ["seat_1", "seat_2", "seat_3"]
DEFAULT_THRESHOLD = 0.45

st.set_page_config(page_title="E-Invigilator Dashboard", page_icon="\U0001F6E1\uFE0F",
                   layout="wide", initial_sidebar_state="expanded")

# ----------------------------------------------------------------- styling
st.markdown("""
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
html, body, [class*="css"], .stApp { font-family: 'Inter', 'Segoe UI', sans-serif; }
.stApp { background: #f3f5fb; color: #1b2437; }
[data-testid="stHeader"] { background: transparent; }
.block-container { padding-top: 1.4rem; padding-bottom: 3rem; max-width: 1280px; }
h1, h2, h3, h4, h5, p, label, span, li, div[data-testid="stMarkdownContainer"] { color: #1b2437; }

/* sidebar */
[data-testid="stSidebar"] { background: #ffffff; border-right: 1px solid #e6e9f4; }

/* hero */
.hero { background: linear-gradient(120deg, #1c2b6b 0%, #3b5bdb 55%, #7048e8 100%);
        border-radius: 18px; padding: 26px 30px; margin-bottom: 18px;
        box-shadow: 0 10px 30px rgba(59, 91, 219, .25); }
.stApp .hero h1, .stApp .hero h1 span { color: #fff !important; font-size: 1.85rem; font-weight: 800; margin: 0 0 4px 0; letter-spacing: -.3px; }
.stApp .hero p { color: #d6defc !important; margin: 0; font-size: .95rem; }
.hero .pill { display:inline-block; background: rgba(255,255,255,.16); color:#fff !important;
        padding: 4px 12px; border-radius: 999px; font-size: .78rem; margin: 12px 8px 0 0; }

/* KPI cards */
.kpi { background:#fff; border-radius:16px; padding:16px 18px; border:1px solid #e6e9f4;
       box-shadow:0 2px 10px rgba(27,36,55,.05); border-top:4px solid var(--c); }
.kpi .lab { font-size:.72rem; text-transform:uppercase; letter-spacing:.8px; color:#6b7590 !important; font-weight:600; }
.kpi .val { font-size:2.1rem; font-weight:800; color:#1b2437 !important; line-height:1.15; }
.kpi .sub { font-size:.78rem; color:#8791ab !important; }

/* section title */
.sec { font-size:1.05rem; font-weight:700; margin:22px 0 8px 2px; color:#1b2437 !important; }

/* chart / table panels */
[data-testid="stVerticalBlockBorderWrapper"] { background:#fff; border-radius:16px !important;
       border:1px solid #e6e9f4 !important; box-shadow:0 2px 10px rgba(27,36,55,.04); }

/* alert card */
.badge { display:inline-block; padding:3px 11px; border-radius:999px; font-size:.74rem;
         font-weight:700; color:#fff !important; margin-right:6px; }
.a-title { font-size:1.12rem; font-weight:700; margin:6px 0 8px 0; }
.meta { display:grid; grid-template-columns: 1fr 1fr; gap:6px 14px; font-size:.84rem; margin-bottom:8px; }
.meta .k { color:#8791ab !important; font-size:.7rem; text-transform:uppercase; letter-spacing:.6px; font-weight:600; }
.meta .v { color:#1b2437 !important; font-weight:600; }
.noimg { background:#eef1fa; border-radius:12px; height:170px; display:flex; align-items:center;
         justify-content:center; color:#8791ab !important; font-size:.85rem; }
[data-testid="stImage"] img { border-radius:12px; width:100%; max-height:330px; object-fit:cover; object-position:top; }

/* buttons in main area */
.stButton button { border-radius:10px; font-weight:600; border:1px solid #d5dbee; background:#fff; color:#1b2437; }
.stButton button:hover { border-color:#3b5bdb; color:#3b5bdb; }

/* tabs */
.stTabs [data-baseweb="tab-list"] { gap:6px; }
.stTabs [data-baseweb="tab"] { background:#e7ebf8; border-radius:10px 10px 0 0; padding:8px 18px; font-weight:600; }
.stTabs [aria-selected="true"] { background:#3b5bdb !important; }
.stTabs [data-baseweb="tab-highlight"], .stTabs [data-baseweb="tab-border"] { display:none; }
.stTabs [aria-selected="true"] * { color:#fff !important; }
.footer { text-align:center; color:#8791ab !important; font-size:.78rem; margin-top:30px; }
</style>
""", unsafe_allow_html=True)


# ----------------------------------------------------------------- helpers
def read_csv_safe(path: Path) -> pd.DataFrame:
    """Read a CSV; never crash on a missing, empty or slightly broken file."""
    if not path.exists() or path.stat().st_size == 0:
        return pd.DataFrame()
    try:
        return pd.read_csv(path, engine="python", on_bad_lines="skip")
    except Exception:
        return pd.DataFrame()


def type_label(t: str) -> str:
    return TYPE_LABEL.get(t, str(t).replace("_", " ").capitalize())


def seat_label(s) -> str:
    s = str(s)
    return s.replace("_", " ").title() if s and s != "nan" else "-"


def resolve_snapshot(value) -> Path | None:
    if not isinstance(value, str) or not value.strip():
        return None
    p = Path(value.strip())
    for cand in (p, ROOT / p, ROOT / "snapshots" / p.name, RESULTS / p.name):
        if cand.is_file():
            return cand
    return None


def load_alerts() -> pd.DataFrame:
    df = read_csv_safe(ALERTS_CSV)
    cols = ["time", "type", "seat", "confidence", "duration_sec", "snapshot",
            "video_sec", "mode", "source"]
    for c in cols:
        if c not in df.columns:
            df[c] = pd.NA
    df = df[cols].copy()
    df = df[df["type"].notna()]
    df["type"] = df["type"].astype(str).str.strip()
    df["seat"] = df["seat"].astype(str).str.strip()
    df["time_dt"] = pd.to_datetime(df["time"], errors="coerce")
    df["confidence"] = pd.to_numeric(df["confidence"], errors="coerce")
    df["duration_sec"] = pd.to_numeric(df["duration_sec"], errors="coerce")
    df["video_sec"] = pd.to_numeric(df["video_sec"], errors="coerce")
    df["snapshot"] = df["snapshot"].fillna("").astype(str)
    df["key"] = df.apply(lambda r: r["snapshot"] if r["snapshot"] else f"{r['time']}|{r['type']}|{r['seat']}", axis=1)
    return df.reset_index(drop=True)


def load_reviews() -> dict:
    df = read_csv_safe(REVIEWS_CSV)
    if df.empty or "snapshot" not in df.columns or "status" not in df.columns:
        return {}
    return dict(zip(df["snapshot"].astype(str), df["status"].astype(str)))


def save_review(key: str, status: str) -> None:
    reviews = load_reviews()
    if status == "New":
        reviews.pop(key, None)
    else:
        reviews[key] = status
    RESULTS.mkdir(exist_ok=True)
    pd.DataFrame({"snapshot": list(reviews.keys()), "status": list(reviews.values())}).to_csv(REVIEWS_CSV, index=False)


def kpi(col, label, value, sub, color):
    col.markdown(f'<div class="kpi" style="--c:{color}"><div class="lab">{label}</div>'
                 f'<div class="val">{value}</div><div class="sub">{sub}</div></div>', unsafe_allow_html=True)


def section(text):
    st.markdown(f'<div class="sec">{text}</div>', unsafe_allow_html=True)


CHART_CFG = dict(labelColor="#4a5470", titleColor="#4a5470", gridColor="#e9ecf5")


def style_chart(ch, height=260):
    return (ch.properties(height=height, background="#ffffff")
              .configure_axis(**CHART_CFG, domainColor="#d5dbee")
              .configure_view(strokeWidth=0)
              .configure_legend(labelColor="#4a5470", titleColor="#4a5470"))


# ----------------------------------------------------------------- data
alerts = load_alerts()
reviews = load_reviews()
alerts["status"] = alerts["key"].map(reviews).fillna("New")
alerts.loc[~alerts["status"].isin(STATUSES), "status"] = "New"

# ----------------------------------------------------------------- sidebar
with st.sidebar:
    st.markdown("## \U0001F6E1\uFE0F E-Invigilator")
    st.caption("Computer Vision project - review console")
    st.markdown("---")
    st.markdown("**Filters**")
    type_options = ALL_TYPES + sorted(t for t in alerts["type"].unique() if t not in ALL_TYPES)
    sel_types = st.multiselect("Alert type", type_options, default=type_options,
                               format_func=type_label)
    seat_options = DEFAULT_SEATS + sorted(s for s in alerts["seat"].unique()
                                          if s not in DEFAULT_SEATS and s not in ("nan", "", "-"))
    sel_seats = st.multiselect("Seat", seat_options, default=seat_options, format_func=seat_label)
    sel_status = st.multiselect("Review status", STATUSES, default=STATUSES)
    sort_by = st.selectbox("Sort by", ["Newest first", "Oldest first", "Longest duration"])
    st.markdown("---")
    if st.button("\U0001F504 Refresh data", use_container_width=True):
        st.rerun()
    st.caption("Reads `results/alerts.csv`, `results/reviews.csv` and `results/entry_records.csv`.")
    st.caption("The system only flags events. A human makes the final decision.")

mask = (alerts["type"].isin(sel_types) & alerts["seat"].isin(sel_seats) & alerts["status"].isin(sel_status))
view = alerts[mask].copy()
if sort_by == "Newest first":
    view = view.sort_values("time_dt", ascending=False, na_position="last")
elif sort_by == "Oldest first":
    view = view.sort_values("time_dt", ascending=True, na_position="last")
else:
    view = view.sort_values("duration_sec", ascending=False, na_position="last")

# ----------------------------------------------------------------- hero
last_alert = alerts["time_dt"].max() if not alerts.empty else None
last_txt = last_alert.strftime("%d %b %Y, %H:%M:%S") if pd.notna(last_alert) else "no alerts yet"
st.markdown(f"""
<div class="hero">
  <h1>\U0001F6E1\uFE0F E-Invigilator - Alert Review</h1>
  <p>AI-assisted exam hall monitoring. Alerts are suggestions - a human reviewer confirms every case.</p>
  <span class="pill">YOLOv8n detection</span><span class="pill">Face recognition entry check</span>
  <span class="pill">Last alert: {last_txt}</span>
</div>
""", unsafe_allow_html=True)

tab_over, tab_review, tab_entry = st.tabs(["\U0001F4CA Overview", "\U0001F5BC\uFE0F Alert review", "\U0001F194 Entry log"])

# ================================================================= OVERVIEW
with tab_over:
    total = len(alerts)
    n_phone = int((alerts["type"] == "phone_detected").sum())
    n_seat = int((alerts["type"] == "seat_left").sum())
    n_follow = int((alerts["status"] == "Needs follow-up").sum())
    n_new = int((alerts["status"] == "New").sum())
    c = st.columns(5)
    kpi(c[0], "Total alerts", total, "all recorded", "#3b5bdb")
    kpi(c[1], "Phone alerts", n_phone, "phone_detected", TYPE_COLOR["phone_detected"])
    kpi(c[2], "Seat-left alerts", n_seat, "seat_left", TYPE_COLOR["seat_left"])
    kpi(c[3], "Awaiting review", n_new, "status: New", "#868e96")
    kpi(c[4], "Needs follow-up", n_follow, "flagged by reviewer", "#e03131")

    if alerts.empty:
        st.info("No alerts recorded yet. Run `python src/monitor.py` and the alerts will appear here.")
    else:
        left, right = st.columns(2)
        with left:
            with st.container(border=True):
                section("Alerts by type")
                by_type = pd.DataFrame({"type": ALL_TYPES + [t for t in alerts["type"].unique() if t not in ALL_TYPES]})
                by_type["count"] = by_type["type"].map(alerts["type"].value_counts()).fillna(0).astype(int)
                by_type["label"] = by_type["type"].map(type_label)
                ch = alt.Chart(by_type).mark_bar(cornerRadiusTopLeft=8, cornerRadiusTopRight=8, size=60).encode(
                    x=alt.X("label:N", title=None, axis=alt.Axis(labelAngle=0)),
                    y=alt.Y("count:Q", title="Alerts", axis=alt.Axis(tickMinStep=1)),
                    color=alt.Color("type:N", legend=None,
                                    scale=alt.Scale(domain=list(TYPE_COLOR), range=list(TYPE_COLOR.values()))),
                    tooltip=["label", "count"])
                st.altair_chart(style_chart(ch), use_container_width=True, theme=None)
        with right:
            with st.container(border=True):
                section("Alerts by seat")
                tmp = alerts[~alerts["seat"].isin(["nan", "", "-"])]
                seats = DEFAULT_SEATS + [s for s in tmp["seat"].unique() if s not in DEFAULT_SEATS]
                rows = [{"seat": seat_label(s), "type": type_label(t),
                         "count": int(((tmp["seat"] == s) & (tmp["type"] == t)).sum())}
                        for s in seats for t in ALL_TYPES]
                ch = alt.Chart(pd.DataFrame(rows)).mark_bar(cornerRadiusTopLeft=6, cornerRadiusTopRight=6).encode(
                    x=alt.X("seat:N", title=None, axis=alt.Axis(labelAngle=0)),
                    y=alt.Y("count:Q", title="Alerts", axis=alt.Axis(tickMinStep=1)),
                    color=alt.Color("type:N", title=None,
                                    scale=alt.Scale(domain=[type_label(t) for t in TYPE_COLOR],
                                                    range=list(TYPE_COLOR.values()))),
                    xOffset="type:N", tooltip=["seat", "type", "count"])
                st.altair_chart(style_chart(ch), use_container_width=True, theme=None)

        with st.container(border=True):
            section("Alert timeline")
            tl = alerts.dropna(subset=["time_dt"]).copy()
            if tl.empty:
                st.caption("No valid timestamps in alerts.csv.")
            else:
                tl["label"] = tl["type"].map(type_label)
                tl["seat_lab"] = tl["seat"].map(seat_label)
                ch = alt.Chart(tl).mark_circle(size=230, opacity=.9).encode(
                    x=alt.X("time_dt:T", title="Time"),
                    y=alt.Y("label:N", title=None),
                    color=alt.Color("type:N", legend=None,
                                    scale=alt.Scale(domain=list(TYPE_COLOR), range=list(TYPE_COLOR.values()))),
                    tooltip=[alt.Tooltip("time_dt:T", title="Time", format="%H:%M:%S"),
                             "label", "seat_lab", "status"])
                st.altair_chart(style_chart(ch, 200), use_container_width=True, theme=None)

        with st.container(border=True):
            section("Review progress")
            prog = pd.DataFrame({"status": STATUSES,
                                 "count": [int((alerts["status"] == s).sum()) for s in STATUSES]})
            ch = alt.Chart(prog).mark_bar(cornerRadiusEnd=8, size=26).encode(
                y=alt.Y("status:N", title=None, sort=STATUSES),
                x=alt.X("count:Q", title="Alerts", axis=alt.Axis(tickMinStep=1)),
                color=alt.Color("status:N", legend=None,
                                scale=alt.Scale(domain=STATUSES, range=[STATUS_COLOR[s] for s in STATUSES])),
                tooltip=["status", "count"])
            st.altair_chart(style_chart(ch, 150), use_container_width=True, theme=None)

# ================================================================= ALERT REVIEW
with tab_review:
    top = st.columns([3, 1])
    top[0].markdown(f"**{len(view)}** of **{len(alerts)}** alerts match the filters.")
    if alerts.empty:
        st.info("No alerts recorded yet.")
    elif view.empty:
        st.warning("No alerts match the current filters. Change the filters in the sidebar.")
    else:
        def set_status(k, s):
            save_review(k, s)

        cols = st.columns(2)
        for i, (_, r) in enumerate(view.iterrows()):
            with cols[i % 2]:
                with st.container(border=True):
                    ic, info = st.columns([1, 1.15])
                    img = resolve_snapshot(r["snapshot"])
                    if img:
                        ic.image(str(img), use_container_width=True)
                    else:
                        ic.markdown('<div class="noimg">Snapshot not found</div>', unsafe_allow_html=True)

                    color = TYPE_COLOR.get(r["type"], "#495057")
                    t = r["time_dt"].strftime("%d %b, %H:%M:%S") if pd.notna(r["time_dt"]) else str(r["time"])
                    conf = f"{r['confidence']*100:.0f}%" if pd.notna(r["confidence"]) and r["confidence"] <= 1 \
                        else (f"{r['confidence']:.0f}%" if pd.notna(r["confidence"]) else "-")
                    dur = f"{r['duration_sec']:.1f} s" if pd.notna(r["duration_sec"]) else "-"
                    vid = f"{r['video_sec']:.1f} s" if pd.notna(r["video_sec"]) else "-"
                    mode = str(r["mode"]) if pd.notna(r["mode"]) else "-"
                    sc = STATUS_COLOR[r["status"]]
                    info.markdown(f"""
                    <span class="badge" style="background:{color}">{type_label(r['type'])}</span>
                    <span class="badge" style="background:{sc}">{r['status']}</span>
                    <div class="a-title">{TYPE_ICON.get(r['type'], '')} {seat_label(r['seat'])}</div>
                    <div class="meta">
                      <div><div class="k">Time</div><div class="v">{t}</div></div>
                      <div><div class="k">Confidence</div><div class="v">{conf}</div></div>
                      <div><div class="k">Duration</div><div class="v">{dur}</div></div>
                      <div><div class="k">Video time</div><div class="v">{vid}</div></div>
                      <div><div class="k">Mode</div><div class="v">{mode}</div></div>
                    </div>""", unsafe_allow_html=True)

                    b = st.columns(3)
                    b[0].button("Ignore", key=f"ig{i}_{r['key']}", on_click=set_status,
                                args=(r["key"], "Reviewed - ignore"), use_container_width=True)
                    b[1].button("Follow up", key=f"fu{i}_{r['key']}", on_click=set_status,
                                args=(r["key"], "Needs follow-up"), use_container_width=True)
                    b[2].button("Reset", key=f"rs{i}_{r['key']}", on_click=set_status,
                                args=(r["key"], "New"), use_container_width=True)

# ================================================================= ENTRY LOG
with tab_entry:
    entry = read_csv_safe(ENTRY_CSV)
    if entry.empty or "result" not in entry.columns:
        st.info("No entry records yet. Run `python src/entry_checkup.py` and the records will appear here.")
    else:
        for col in ["time", "student", "distance", "match_percent", "note", "group"]:
            if col not in entry.columns:
                entry[col] = pd.NA
        entry["distance"] = pd.to_numeric(entry["distance"], errors="coerce")
        entry["match_percent"] = pd.to_numeric(entry["match_percent"], errors="coerce")
        entry["result"] = entry["result"].astype(str).str.strip()
        entry["accepted"] = entry["result"].str.upper().str.startswith("AUTHORIZED")
        has_group = entry["group"].notna().any()

        n_all = len(entry)
        n_acc = int(entry["accepted"].sum())
        c = st.columns(5)
        kpi(c[0], "Entry attempts", n_all, "logged checks", "#3b5bdb")
        kpi(c[1], "Authorized", n_acc, "entry allowed", "#2f9e44")
        kpi(c[2], "Not on list", n_all - n_acc, "entry rejected", "#e03131")
        avg = entry.loc[entry["accepted"], "match_percent"].mean()
        kpi(c[3], "Avg match (accepted)", f"{avg:.0f}%" if pd.notna(avg) else "-", "face match", "#7048e8")
        kpi(c[4], "Students seen", entry.loc[entry["accepted"], "student"].nunique(), "unique, authorized", "#f08c00")

        dd = entry.dropna(subset=["distance"]).copy()
        if has_group and not dd.empty:
            section("Threshold what-if (FAR / FRR)")
            with st.container(border=True):
                thr = st.slider("Distance threshold (lower = stricter)", 0.30, 0.70, DEFAULT_THRESHOLD, 0.01)
                grp = dd["group"].astype(str).str.lower()
                enr = dd[grp == "enrolled"]
                unk = dd[grp == "unknown"]
                frr = (enr["distance"] > thr).mean() * 100 if len(enr) else float("nan")
                far = (unk["distance"] <= thr).mean() * 100 if len(unk) else float("nan")
                c = st.columns(3)
                kpi(c[0], "FRR - enrolled rejected", f"{frr:.1f}%" if frr == frr else "-",
                    f"{int((enr['distance'] > thr).sum())} of {len(enr)} attempts", "#f08c00")
                kpi(c[1], "FAR - unknown accepted", f"{far:.1f}%" if far == far else "-",
                    f"{int((unk['distance'] <= thr).sum())} of {len(unk)} attempts", "#e03131")
                tot_ok = ((enr["distance"] <= thr).sum() + (unk["distance"] > thr).sum())
                acc = tot_ok / max(len(enr) + len(unk), 1) * 100
                kpi(c[2], "Accuracy", f"{acc:.1f}%", "correct decisions at this threshold", "#2f9e44")

        if not dd.empty:
            section("Face distance per attempt")
            with st.container(border=True):
                dd = dd.reset_index(drop=True)
                dd["attempt"] = dd.index + 1
                dd["who"] = dd["group"].fillna(dd["student"]).astype(str)
                pts = alt.Chart(dd).mark_circle(size=120, opacity=.9).encode(
                    x=alt.X("attempt:Q", title="Attempt"),
                    y=alt.Y("distance:Q", title="Face distance (lower = better match)",
                            scale=alt.Scale(domain=[0.2, 0.7])),
                    color=alt.Color("who:N", title=None),
                    tooltip=["attempt", "student", "result", "distance", "match_percent"])
                rule = alt.Chart(pd.DataFrame({"y": [DEFAULT_THRESHOLD]})).mark_rule(
                    strokeDash=[6, 4], color="#e03131", size=2).encode(y="y:Q")
                st.altair_chart(style_chart(pts + rule, 280), use_container_width=True, theme=None)
                st.caption("Dashed red line = chosen threshold 0.45. Points below the line are accepted.")

        section("Entry records")
        show = entry.sort_values("time", ascending=False)[
            ["time", "student", "result", "distance", "match_percent", "group", "note"]]
        st.dataframe(show, use_container_width=True, hide_index=True,
                     column_config={
                         "match_percent": st.column_config.ProgressColumn("Match %", min_value=0, max_value=100, format="%.0f"),
                         "distance": st.column_config.NumberColumn("Distance", format="%.3f")})

st.markdown('<div class="footer">E-Invigilator - Computer Vision project - Superior University. '
            'The system flags; a human decides.</div>', unsafe_allow_html=True)