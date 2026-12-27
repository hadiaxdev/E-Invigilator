import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/index.js";
import { useAuth } from "../lib/auth.jsx";
import { useLoad } from "../lib/useLoad.js";
import { examLabel, formatDate, formatTime, seatLabel } from "../lib/format.js";
import { ErrorText, ExamStatus, PageHead } from "../components/Parts.jsx";
import Icon from "../components/Icon.jsx";
import Dialog from "../components/Dialog.jsx";

export default function Exams() {
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const exams = useLoad(() => api.listExams(), []);
  const students = useLoad(() => api.listStudents(), []);
  const exam = exams.data?.find((e) => e.id === params.get("exam"));

  return (
    <>
      <PageHead title="Exams">
        {isAdmin && <Link className="button primary" to="/exams/new"><Icon name="plus" />Create exam</Link>}
      </PageHead>
      <ErrorText>{exams.error || students.error}</ErrorText>

      <section className="panel table-panel">
        <table>
          <thead>
            <tr><th>Exam</th><th>Date and time</th><th>Hall</th><th>Invigilator</th><th className="num">Students</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {exams.data?.map((e) => (
              <tr key={e.id}>
                <td><strong>{e.course}</strong><small>{e.title}</small></td>
                <td>{formatDate(e.startsAt)}<small>{formatTime(e.startsAt)} to {formatTime(e.endsAt)}</small></td>
                <td>{e.hall}</td>
                <td>{e.invigilatorName}</td>
                <td className="num">{e.students.length}</td>
                <td><ExamStatus status={e.status} /></td>
                <td><button type="button" className="link" onClick={() => setParams({ exam: e.id })}>Open<span className="sr-only"> {examLabel(e)}</span></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {exams.data?.length === 0 && <p className="empty">No exams yet.</p>}
      </section>

      {exam && students.data && (
        <ExamDetails
          exam={exam} students={students.data} isAdmin={isAdmin}
          onClose={() => setParams({})}
          onDeleted={() => { setParams({}); exams.reload(); }}
        />
      )}
    </>
  );
}

function ExamDetails({ exam, students, isAdmin, onClose, onDeleted }) {
  const [error, setError] = useState("");
  const [askDelete, setAskDelete] = useState(false);

  async function remove() {
    try {
      await api.deleteExam(exam.id);
      onDeleted();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Dialog title={examLabel(exam)} onClose={onClose}>
      <p>{exam.hall}, {formatDate(exam.startsAt)}, {formatTime(exam.startsAt)} to {formatTime(exam.endsAt)} <ExamStatus status={exam.status} /></p>
      <h3>Authorized students</h3>
      <table>
        <thead><tr><th>Seat</th><th>Roll no.</th><th>Name</th><th>Face</th></tr></thead>
        <tbody>
          {exam.students.map(({ studentId, seat }) => {
            const student = students.find((s) => s.id === studentId);
            return (
              <tr key={studentId}>
                <td>{seatLabel(seat)}</td><td>{student?.rollNo}</td><td>{student?.name ?? "Not found"}</td>
                <td>{student?.faceRegistered ? "Registered" : "Missing"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ErrorText>{error}</ErrorText>
      <div className="actions">
        {exam.status !== "scheduled" && <Link className="button" to={`/alerts?examId=${exam.id}`}>See alerts</Link>}
        {exam.status !== "scheduled" && <Link className="button" to={`/entries?examId=${exam.id}`}>See entry records</Link>}
        {isAdmin && exam.status === "scheduled" && <Link className="button" to={`/exams/${exam.id}/edit`}>Edit exam</Link>}
        {isAdmin && exam.status === "scheduled" && (askDelete
          ? <button type="button" className="danger" onClick={remove}>Yes, delete this exam</button>
          : <button type="button" onClick={() => setAskDelete(true)}>Delete exam</button>)}
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}
