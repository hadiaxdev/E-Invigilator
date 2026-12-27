import { useState } from "react";
import { api } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { useNotifications } from "../lib/notifications.jsx";
import { alertsByMinute, alertsByType, alertsPerExam } from "../lib/stats.js";
import { ErrorText, FilterSelect, PageHead, examOptions } from "../components/Parts.jsx";
import BarChart from "../components/BarChart.jsx";
import Donut from "../components/Donut.jsx";

export default function Charts() {
  const { waiting } = useNotifications();
  const [examId, setExamId] = useState("");
  const exams = useLoad(() => api.listExams(), []);
  const alerts = useLoad(() => api.listAlerts({ examId }), [examId, waiting]);

  const started = exams.data?.filter((e) => e.status !== "scheduled") ?? [];
  const shownExams = started.filter((e) => !examId || e.id === examId);

  return (
    <>
      <PageHead title="Charts" />
      <div className="filters">
        <FilterSelect label="Exam" value={examId} onChange={setExamId} options={examOptions(started)} />
      </div>
      <ErrorText>{exams.error || alerts.error}</ErrorText>
      {exams.data && alerts.data && (
        <div className="charts">
          <BarChart title="Alerts per exam" labelTitle="Exam" rows={alertsPerExam(shownExams, alerts.data)} />
          <Donut title="Alerts by type" parts={alertsByType(alerts.data)} />
          <BarChart title="Alerts by time during the exam" labelTitle="Minutes after the start" rows={alertsByMinute(shownExams, alerts.data)} upright />
        </div>
      )}
    </>
  );
}
