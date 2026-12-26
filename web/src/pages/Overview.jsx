import { Link } from "react-router-dom";
import { api } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { useNotifications } from "../lib/notifications.jsx";
import { alertDetail, examLabel, formatDate, formatTime, seatLabel } from "../lib/format.js";
import { AlertType, ErrorText, ExamStatus, PageHead } from "../components/Parts.jsx";

export default function Overview() {
  const { waiting } = useNotifications();
  const exams = useLoad(() => api.listExams(), []);
  const alerts = useLoad(() => api.listAlerts(), [waiting]);
  const entries = useLoad(() => api.listEntries(), []);

  const running = exams.data?.filter((e) => e.status === "running") ?? [];
  const next = exams.data?.filter((e) => e.status === "scheduled").reverse() ?? []; // soonest first
  const followUp = alerts.data?.filter((a) => a.status === "follow_up").length;
  const stopped = entries.data?.filter((e) => !e.allowed).length;

  return (
    <>
      <PageHead title="Overview" />
      <ErrorText>{exams.error || alerts.error || entries.error}</ErrorText>

      <div className="tiles">
        <Link className="tile" to="/alerts?status=new"><span>Alerts to review</span><b>{waiting.length}</b></Link>
        <Link className="tile" to="/alerts?status=follow_up"><span>Need follow-up</span><b>{followUp ?? "–"}</b></Link>
        <Link className="tile" to="/exams"><span>Exams running now</span><b>{exams.data ? running.length : "–"}</b></Link>
        <Link className="tile" to="/entries"><span>Not allowed at entry</span><b>{stopped ?? "–"}</b></Link>
      </div>

      <div className="two-columns">
        <section className="panel">
          <h2>Waiting for review</h2>
          {waiting.length === 0 ? <p className="empty">Every alert has been reviewed.</p> : (
            <ul className="rows">
              {waiting.slice(0, 6).map((a) => (
                <li key={a.alertId}>
                  <Link to={`/alerts?alert=${a.alertId}`}>
                    <AlertType type={a.type} />
                    <span>{seatLabel(a.seat)}, {a.examName}</span>
                    <small>{formatDate(a.time)}, {formatTime(a.time)}. {alertDetail(a)}.</small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Running and coming exams</h2>
          {exams.data && running.length + next.length === 0 && <p className="empty">No exam is running or scheduled.</p>}
          <ul className="rows">
            {[...running, ...next].slice(0, 6).map((e) => (
              <li key={e.id}>
                <Link to={`/exams?exam=${e.id}`}>
                  <span>{examLabel(e)} <ExamStatus status={e.status} /></span>
                  <small>{e.hall}, {formatDate(e.startsAt)}, {formatTime(e.startsAt)} to {formatTime(e.endsAt)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
