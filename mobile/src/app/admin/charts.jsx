import { useState } from "react";
import BarChart from "../../components/BarChart";
import { ErrorText, Loading, Screen, Select } from "../../components/ui";
import { api } from "../../lib/api";
import { examLabel } from "../../lib/format";
import { alertsByMinute, alertsByType, alertsPerExam } from "../../lib/stats";
import { useLoad } from "../../lib/useLoad";

export default function Charts() {
  const { data, error } = useLoad(() => Promise.all([api.exams(), api.allAlerts()]), 10);
  const [examId, setExamId] = useState("");
  if (!data) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;

  const [allExams, allAlerts] = data;
  const started = allExams.filter((exam) => exam.status !== "scheduled");
  const exams = started.filter((exam) => !examId || exam.id === examId);
  const alerts = allAlerts.filter((alert) => !examId || alert.examId === examId);

  return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      <Select
        label="Exam" value={examId} onChange={setExamId}
        options={[{ value: "", label: "All exams" }, ...started.map((exam) => ({ value: exam.id, label: examLabel(exam) }))]}
      />
      <BarChart title="Alerts per exam" rows={alertsPerExam(exams, alerts)} />
      <BarChart title="Alerts by type" rows={alertsByType(alerts)} split={false} />
      <BarChart title="Alerts by time during the exam" note="Minutes after the start" rows={alertsByMinute(exams, alerts)} />
    </Screen>
  );
}
