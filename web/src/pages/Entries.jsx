import { useSearchParams } from "react-router-dom";
import { api } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { ENTRY_RESULTS, dayRange, formatDate, formatTime, percent } from "../lib/format.js";
import { ErrorText, Field, FilterSelect, PageHead, examOptions, studentOptions } from "../components/Parts.jsx";

export default function Entries() {
  const [params, setParams] = useSearchParams();
  const get = (name) => params.get(name) ?? "";
  const exams = useLoad(() => api.listExams(), []);
  const students = useLoad(() => api.listStudents(), []);
  const entries = useLoad(
    () => api.listEntries({ examId: get("examId"), studentId: get("studentId"), ...dayRange(get("day")) }),
    [get("examId"), get("studentId"), get("day")],
  );

  function set(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  return (
    <>
      <PageHead title="Entry records" />
      <div className="filters">
        <FilterSelect label="Exam" value={get("examId")} onChange={(v) => set("examId", v)} options={examOptions(exams.data)} />
        <FilterSelect label="Student" value={get("studentId")} onChange={(v) => set("studentId", v)} options={studentOptions(students.data)} />
        <Field label="Date"><input type="date" value={get("day")} onChange={(e) => set("day", e.target.value)} /></Field>
      </div>
      <ErrorText>{entries.error}</ErrorText>
      <section className="panel table-panel">
        <table>
          <thead><tr><th>Time</th><th>Exam</th><th>Student</th><th>Face check</th><th className="num">Confidence</th><th>Entry</th></tr></thead>
          <tbody>
            {entries.data?.map((e) => (
              <tr key={e.id}>
                <td>{formatDate(e.time)}<small>{formatTime(e.time)}</small></td>
                <td>{e.examName}</td>
                <td>{e.studentName ?? "Not known"}</td>
                <td>{ENTRY_RESULTS[e.result] ?? e.result}</td>
                <td className="num">{percent(e.confidence)}</td>
                <td>{e.allowed ? (e.manualOverride ? "Allowed by the invigilator" : "Allowed") : "Not allowed"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.data?.length === 0 && <p className="empty">No entry records for this choice.</p>}
      </section>
    </>
  );
}
