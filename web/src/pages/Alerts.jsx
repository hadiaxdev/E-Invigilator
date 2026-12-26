// The alert review screen: filters, list on the left, chosen alert on the right.
// Filters live in the address (?status=new&examId=...), so links and the back button work.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { useNotifications } from "../lib/notifications.jsx";
import {
  ALERT_STATUS, ALERT_TYPES, alertDetail, dayRange, formatDate, formatTime, percent, seatLabel,
} from "../lib/format.js";
import {
  AlertStatus, AlertType, ErrorText, Field, FilterSelect, PageHead, examOptions, studentOptions,
} from "../components/Parts.jsx";

const FILTERS = ["examId", "studentId", "day", "type", "status"];

export default function Alerts() {
  const { waiting, check } = useNotifications();
  const [params, setParams] = useSearchParams();
  const get = (name) => params.get(name) ?? "";
  const selectedId = get("alert");

  const exams = useLoad(() => api.listExams(), []);
  const students = useLoad(() => api.listStudents(), []);
  const alerts = useLoad(
    () => api.listAlerts({
      examId: get("examId"), studentId: get("studentId"), type: get("type"), status: get("status"),
      ...dayRange(get("day")),
    }),
    [...FILTERS.map(get), waiting],
  );

  function set(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  function reviewed() {
    alerts.reload();
    check();
  }

  return (
    <>
      <PageHead title="Alerts" />
      <p className="lead">An alert is a moment for a teacher to look at. It is not proof of anything.</p>

      <div className="filters">
        <FilterSelect label="Exam" value={get("examId")} onChange={(v) => set("examId", v)} options={examOptions(exams.data)} />
        <FilterSelect label="Student" value={get("studentId")} onChange={(v) => set("studentId", v)} options={studentOptions(students.data)} />
        <Field label="Date"><input type="date" value={get("day")} onChange={(e) => set("day", e.target.value)} /></Field>
        <FilterSelect label="Type" value={get("type")} onChange={(v) => set("type", v)} options={Object.entries(ALERT_TYPES)} />
        <FilterSelect label="Status" value={get("status")} onChange={(v) => set("status", v)} options={Object.entries(ALERT_STATUS)} />
        {FILTERS.some(get) && <button type="button" className="link" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
      </div>
      <ErrorText>{alerts.error}</ErrorText>

      <div className="review">
        <section className="panel">
          <h2>{alerts.data ? `${alerts.data.length} ${alerts.data.length === 1 ? "alert" : "alerts"}` : "Loading…"}</h2>
          {alerts.data?.length === 0 && <p className="empty">No alerts for this choice.</p>}
          <ul className="rows">
            {alerts.data?.map((a) => (
              <li key={a.alertId}>
                <button type="button" aria-pressed={a.alertId === selectedId} onClick={() => set("alert", a.alertId)}>
                  <span className="row-top"><AlertType type={a.type} /><AlertStatus status={a.status} /></span>
                  <span>{seatLabel(a.seat)}{a.studentName && `, ${a.studentName}`}</span>
                  <small>{a.examName}. {formatDate(a.time)}, {formatTime(a.time)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
        {selectedId
          ? <AlertReview key={selectedId} alertId={selectedId} onReviewed={reviewed} />
          : <section className="panel detail"><p className="empty">Choose an alert to see its picture and details.</p></section>}
      </div>
    </>
  );
}

function AlertReview({ alertId, onReviewed }) {
  const { data: alert, error, reload } = useLoad(() => api.getAlert(alertId), [alertId]);
  const [note, setNote] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (alert) setNote(alert.note);
  }, [alert]);

  async function mark(status) {
    setBusy(true);
    try {
      await api.reviewAlert(alertId, { status, note });
      setSaveError("");
      reload();
      onReviewed();
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <section className="panel detail"><ErrorText>{error}</ErrorText></section>;
  if (!alert) return <section className="panel detail"><p className="empty">Loading…</p></section>;

  return (
    <section className="panel detail">
      <div className="row-top"><h2><AlertType type={alert.type} /></h2><AlertStatus status={alert.status} /></div>
      {alert.snapshot
        ? <img className="snapshot" src={alert.snapshot} alt={`Picture of ${seatLabel(alert.seat)} at the time of the alert`} />
        : <p className="empty">The picture has been deleted after the storage time.</p>}
      <dl>
        <dt>Time</dt><dd>{formatDate(alert.time)}, {formatTime(alert.time)}</dd>
        <dt>Exam</dt><dd>{alert.examName}</dd>
        <dt>Seat</dt><dd>{seatLabel(alert.seat)}</dd>
        <dt>Student of this seat</dt><dd>{alert.studentName ?? "Not known"}</dd>
        {alert.type === "seat_left"
          ? <><dt>What was seen</dt><dd>{alertDetail(alert)}</dd></>
          : <><dt>Confidence</dt><dd>{percent(alert.confidence)}</dd></>}
        <dt>Priority</dt><dd>{alert.priority === "high" ? "High" : "Soft"}</dd>
      </dl>
      <Field label="Note (optional)">
        <textarea rows="2" maxLength="500" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <ErrorText>{saveError}</ErrorText>
      <div className="actions">
        <button type="button" disabled={busy} onClick={() => mark("ignored")}>Reviewed, ignore</button>
        <button type="button" className="primary" disabled={busy} onClick={() => mark("follow_up")}>Needs follow-up</button>
        {alert.status !== "new" && <button type="button" className="link" disabled={busy} onClick={() => mark("new")}>Move back to review</button>}
      </div>
    </section>
  );
}
