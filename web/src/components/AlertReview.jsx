// One alert with its picture, a note and the two answers of the teacher.
// Used on the Alerts screen and, smaller, on the Overview.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { ALERT_TYPES, alertDetail, formatDate, formatTime, seatLabel } from "../lib/format.js";
import { AlertStatus, AlertType, ErrorText, Field } from "./Parts.jsx";

export default function AlertReview({ alertId, onReviewed, compact = false }) {
  const { data: alert, error, reload } = useLoad(() => api.getAlert(alertId), [alertId]);
  const [note, setNote] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (alert) setNote(alert.note ?? "");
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
      <div className="detail-head">
        <div>
          <h2>{ALERT_TYPES[alert.type] ?? alert.type}, {seatLabel(alert.seat)}</h2>
          <p className="mono">{formatDate(alert.time)}, {formatTime(alert.time)}</p>
        </div>
        {compact ? <AlertType type={alert.type} /> : <AlertStatus status={alert.status} />}
      </div>
      {alert.snapshot
        ? <img className="snapshot" src={alert.snapshot} alt={`Picture of ${seatLabel(alert.seat)} at the time of the alert`} />
        : <p className="empty">The picture has been deleted after the storage time.</p>}
      <dl>
        <div><dt>Student of this seat</dt><dd>{alert.studentName ?? "Not known"}</dd></div>
        <div><dt>Exam</dt><dd>{alert.examName}</dd></div>
        <div><dt>What the camera saw</dt><dd>{alertDetail(alert)}</dd></div>
        <div><dt>Priority</dt><dd>{alert.priority === "high" ? "High" : "Soft"}</dd></div>
      </dl>
      {!compact && (
        <Field label="Note (optional)">
          <textarea rows="2" maxLength="500" placeholder="Write what you see in the picture" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
      <ErrorText>{saveError}</ErrorText>
      <div className="actions wide">
        <button type="button" className="primary" disabled={busy} onClick={() => mark("follow_up")}>Needs follow-up</button>
        <button type="button" disabled={busy} onClick={() => mark("ignored")}>Reviewed, ignore</button>
      </div>
      {compact && <Link className="after-actions" to={`/alerts?alert=${alertId}`}>Open to add a note</Link>}
      {!compact && alert.status !== "new" && (
        <button type="button" className="link after-actions" disabled={busy} onClick={() => mark("new")}>Move back to review</button>
      )}
    </section>
  );
}
