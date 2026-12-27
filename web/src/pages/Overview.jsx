import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/index.js";
import { useAuth } from "../lib/auth.jsx";
import { useLoad } from "../lib/useLoad.js";
import { useNotifications } from "../lib/notifications.jsx";
import { alertsByMinute, alertsByType, alertsPerExam } from "../lib/stats.js";
import { formatDate, formatTime, timeLeft } from "../lib/format.js";
import { ErrorText, PageHead } from "../components/Parts.jsx";
import AlertReview from "../components/AlertReview.jsx";
import BarChart from "../components/BarChart.jsx";
import Donut from "../components/Donut.jsx";
import Icon from "../components/Icon.jsx";

export default function Overview() {
  const { isAdmin } = useAuth();
  const { waiting, check } = useNotifications();
  const exams = useLoad(() => api.listExams(), []);
  const alerts = useLoad(() => api.listAlerts(), [waiting]);
  const entries = useLoad(() => api.listEntries(), [waiting]);

  const started = exams.data?.filter((e) => e.status !== "scheduled") ?? [];
  const running = started.filter((e) => e.status === "running");
  const coming = exams.data?.filter((e) => e.status === "scheduled").reverse() ?? []; // soonest first
  const [phones, seats] = alertsByType(waiting);

  // Keep the same alert on the card until it is reviewed. If a new alert replaced it,
  // the teacher could press a button for the wrong one.
  const shownId = useRef(null);
  const latest = waiting.find((a) => a.alertId === shownId.current) ?? waiting[0];
  shownId.current = latest?.alertId ?? null;

  return (
    <>
      <PageHead title="Overview" lead="What is happening in the exam halls, and what still needs a teacher.">
        {isAdmin && <Link className="button primary" to="/exams/new"><Icon name="plus" />Create exam</Link>}
      </PageHead>
      <ErrorText>{exams.error || alerts.error || entries.error}</ErrorText>

      <div className="tiles">
        <Tile to="/alerts?status=new" icon="alerts" label="Alerts to review" value={waiting.length}
          detail={`${phones.value} phone, ${seats.value} seat`} />
        <Tile to="/alerts?status=follow_up" icon="flag" label="Need follow-up"
          value={alerts.data?.filter((a) => a.status === "follow_up").length} detail="Marked by a teacher" />
        <Tile to="/exams" icon="camera" label="Exams running now"
          value={exams.data && running.length} detail={`${coming.length} coming up`} />
        <Tile to="/entries" icon="refused" label="Not allowed at entry"
          value={entries.data?.filter((e) => !e.allowed).length} detail="At the door, all exams" />
      </div>

      {exams.data && alerts.data && (
        <div className="charts three">
          <BarChart title="Alerts per exam" labelTitle="Exam" rows={alertsPerExam(started.slice(0, 4), alerts.data)} />
          <Donut title="Alerts by type" parts={alertsByType(alerts.data)} />
          <BarChart title="Alerts by time" labelTitle="Minutes after the start" rows={alertsByMinute(started, alerts.data, 30)} upright />
        </div>
      )}

      <div className="overview-bottom">
        <div>
          <div className="section-head"><h2>Running exams</h2><Link to="/exams">All exams</Link></div>
          <RunningExams exams={exams.data && running} entries={entries.data ?? []} />
          <div className="section-head"><h2>Coming exams</h2></div>
          <section className="panel table-panel">
            {exams.data && coming.length === 0 && <p className="empty">No exam is planned.</p>}
            {coming.length > 0 && (
              <table>
                <thead><tr><th>Exam and hall</th><th>Invigilator</th><th>Start</th></tr></thead>
                <tbody>
                  {coming.slice(0, 4).map((e) => (
                    <tr key={e.id}>
                      <td><ExamLink exam={e} /></td>
                      <td>{e.invigilatorName}</td>
                      <td className="mono">{formatTime(e.startsAt)}<small>{formatDate(e.startsAt)}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <div>
          <div className="section-head"><h2>Latest alert to review</h2><Link to="/alerts?status=new">All waiting alerts</Link></div>
          {latest
            ? <AlertReview key={latest.alertId} alertId={latest.alertId} onReviewed={check} compact />
            : <section className="panel"><p className="empty">Every alert has been reviewed.</p></section>}
        </div>
      </div>
    </>
  );
}

function Tile({ to, icon, label, value, detail }) {
  return (
    <Link className={`tile ${icon}`} to={to}>
      <span className="tile-label">{label}<Icon name={icon} /></span>
      <b>{value ?? "–"}</b>
      <small>{detail}</small>
    </Link>
  );
}

function ExamLink({ exam }) {
  return <><Link className="strong" to={`/exams?exam=${exam.id}`}>{exam.course}</Link><small>{exam.title}, {exam.hall}</small></>;
}

function RunningExams({ exams, entries }) {
  // Look at the clock again every 30 seconds, for the "Time left" column.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Each student counts once, also after two checks at the door.
  const entered = (exam) =>
    new Set(entries.filter((e) => e.examId === exam.id && e.allowed && e.studentId).map((e) => e.studentId)).size;

  return (
    <section className="panel table-panel">
      {exams?.length === 0 && <p className="empty">No exam is running now.</p>}
      {exams?.length > 0 && (
        <table>
          <thead><tr><th>Exam and hall</th><th>Invigilator</th><th>Entered</th><th>Time left</th></tr></thead>
          <tbody>
            {exams.map((e) => (
              <tr key={e.id}>
                <td><ExamLink exam={e} /></td>
                <td>{e.invigilatorName}</td>
                <td className="mono">{entered(e)} of {e.students.length}</td>
                <td className="mono">{timeLeft(e.endsAt, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
