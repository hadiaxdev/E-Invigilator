// The alert review screen: filters, list on the left, chosen alert on the right.
// Filters live in the address (?status=new&examId=...), so links and the back button work.
import { useSearchParams } from "react-router-dom";
import { api } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { useNotifications } from "../lib/notifications.jsx";
import {
  ALERT_STATUS, ALERT_TYPES, dayRange, formatDate, formatTime, seatLabel,
} from "../lib/format.js";
import {
  AlertStatus, AlertType, ErrorText, Field, FilterSelect, PageHead, examOptions, studentOptions,
} from "../components/Parts.jsx";
import AlertReview from "../components/AlertReview.jsx";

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
      <PageHead title="Alerts" lead="Each alert is a moment for a teacher to look at. It is not proof of anything." />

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
        <section className="panel table-panel" aria-label="List of alerts">
          <table>
            <thead><tr><th>Type</th><th>Student and seat</th><th>Time</th><th>Status</th></tr></thead>
            <tbody>
              {alerts.data?.map((a) => (
                <tr key={a.alertId} className={a.alertId === selectedId ? "pick selected" : "pick"}>
                  <td><AlertType type={a.type} /></td>
                  <td>
                    {/* The button is stretched over the whole row in the CSS. */}
                    <button type="button" aria-pressed={a.alertId === selectedId} onClick={() => set("alert", a.alertId)}>
                      {a.studentName ?? "Student not known"}
                    </button>
                    <small>{seatLabel(a.seat)}, {a.examName}</small>
                  </td>
                  <td className="mono">{formatTime(a.time)}<small>{formatDate(a.time)}</small></td>
                  <td><AlertStatus status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!alerts.data && !alerts.error && <p className="empty">Loading…</p>}
          {alerts.data?.length === 0 && <p className="empty">No alerts for this choice.</p>}
        </section>
        {selectedId
          ? <AlertReview key={selectedId} alertId={selectedId} onReviewed={reviewed} />
          : <section className="panel detail"><p className="empty">Choose an alert to see its picture and details.</p></section>}
      </div>
    </>
  );
}
