// Create or edit an exam, with its list of authorized students and their seats.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { seatLabel, toInputs } from "../lib/format.js";
import { ErrorText, Field, PageHead } from "../components/Parts.jsx";

// The names must be the same as the seat zones of the AI service (seat_1, seat_2, ...).
const SEATS = Array.from({ length: 12 }, (_, i) => `seat_${i + 1}`);

export default function ExamForm() {
  const { examId } = useParams(); // undefined when a new exam is created
  const { data, error } = useLoad(
    () => Promise.all([api.listStudents(), api.listUsers(), api.listExams()]), [examId],
  );
  const title = examId ? "Edit exam" : "Create exam";

  if (!data) return <><PageHead title={title} /><ErrorText>{error}</ErrorText></>;
  const [students, users, exams] = data;
  const exam = exams.find((e) => e.id === examId);
  if (examId && exam?.status !== "scheduled") {
    return <><PageHead title={title} /><ErrorText>Only an exam that has not started can be changed.</ErrorText><Link to="/exams">Back to exams</Link></>;
  }
  const invigilators = users.filter((u) => u.role === "invigilator" && (u.active || u.id === exam?.invigilatorId));
  return (
    <>
      <PageHead title={title} />
      <Form key={examId ?? "new"} exam={exam} students={students} invigilators={invigilators} />
    </>
  );
}

function Form({ exam, students, invigilators }) {
  const navigate = useNavigate();
  const start = exam ? toInputs(exam.startsAt) : { day: "", time: "09:00" };
  const [form, setForm] = useState({
    course: exam?.course ?? "", title: exam?.title ?? "", hall: exam?.hall ?? "",
    invigilatorId: exam?.invigilatorId ?? "",
    day: start.day, from: start.time, to: exam ? toInputs(exam.endsAt).time : "11:00",
  });
  // { studentId: "seat_1" }. A student who is a key in this object is authorized.
  const [seats, setSeats] = useState(
    Object.fromEntries((exam?.students ?? []).map((s) => [s.studentId, s.seat])),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const input = (name) => ({
    value: form[name], required: true,
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  });

  function toggle(studentId) {
    const next = { ...seats };
    if (studentId in next) delete next[studentId];
    else next[studentId] = SEATS.find((seat) => !Object.values(seats).includes(seat)) ?? "";
    setSeats(next);
  }

  async function submit(event) {
    event.preventDefault();
    const list = Object.entries(seats).map(([studentId, seat]) => ({ studentId, seat }));
    if (list.length === 0) return setError("Choose at least one student.");

    // Local date and time -> UTC, because the backend stores UTC.
    const startsAt = new Date(`${form.day}T${form.from}`).toISOString();
    const endsAt = new Date(`${form.day}T${form.to}`).toISOString();
    const { course, title, hall, invigilatorId } = form;
    const body = { course, title, hall, invigilatorId, startsAt, endsAt, students: list };

    setBusy(true);
    try {
      if (exam) await api.updateExam(exam.id, body);
      else await api.createExam(body);
      navigate("/exams");
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <form className="panel form" onSubmit={submit}>
      <div className="form-grid">
        <Field label="Course"><input maxLength="80" {...input("course")} /></Field>
        <Field label="Title, for example Midterm"><input maxLength="80" {...input("title")} /></Field>
        <Field label="Hall"><input maxLength="40" {...input("hall")} /></Field>
        <Field label="Invigilator">
          <select {...input("invigilatorId")}>
            <option value="">Choose…</option>
            {invigilators.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </Field>
        <Field label="Date"><input type="date" {...input("day")} /></Field>
        <div className="pair">
          <Field label="Start"><input type="time" {...input("from")} /></Field>
          <Field label="End"><input type="time" {...input("to")} /></Field>
        </div>
      </div>

      <h2>Authorized students ({Object.keys(seats).length} of {students.length})</h2>
      <p className="hint">Only these students pass the entry check. The seat links an alert to a student.</p>
      <ul className="pick-list">
        {students.map((s) => (
          <li key={s.id}>
            <label>
              <input type="checkbox" checked={s.id in seats} onChange={() => toggle(s.id)} />
              {s.rollNo} {s.name} {!s.faceRegistered && <small>Face missing</small>}
            </label>
            {s.id in seats && (
              <select aria-label={`Seat of ${s.name}`} value={seats[s.id]} onChange={(e) => setSeats({ ...seats, [s.id]: e.target.value })}>
                <option value="">No seat</option>
                {SEATS.map((seat) => <option key={seat} value={seat}>{seatLabel(seat)}</option>)}
              </select>
            )}
          </li>
        ))}
      </ul>

      <ErrorText>{error}</ErrorText>
      <div className="actions">
        <button className="primary" disabled={busy}>Save exam</button>
        <Link className="button" to="/exams">Cancel</Link>
      </div>
    </form>
  );
}
