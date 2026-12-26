import { useState } from "react";
import { api, usingSampleData } from "../api/index.js";
import { useAuth } from "../lib/auth.jsx";
import { shrinkPhoto } from "../lib/photos.js";
import { useLoad } from "../lib/useLoad.js";
import { ErrorText, Field, PageHead } from "../components/Parts.jsx";
import Dialog from "../components/Dialog.jsx";

export default function Students() {
  const { isAdmin } = useAuth();
  const students = useLoad(() => api.listStudents(), []);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null); // { kind: "edit" | "face" | "delete", student }

  const text = search.trim().toLowerCase();
  const shown = students.data?.filter((s) => `${s.rollNo} ${s.name} ${s.section}`.toLowerCase().includes(text));

  const close = () => setOpen(null);
  const done = () => { close(); students.reload(); };

  return (
    <>
      <PageHead title="Students">
        {isAdmin && <button type="button" className="primary" onClick={() => setOpen({ kind: "edit" })}>Add student</button>}
      </PageHead>
      <div className="filters">
        <Field label="Search by name, roll number or section">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
      </div>
      <ErrorText>{students.error}</ErrorText>
      <section className="panel table-panel">
        <table>
          <thead><tr><th>Roll no.</th><th>Name</th><th>Section</th><th>Face</th>{isAdmin && <th />}</tr></thead>
          <tbody>
            {shown?.map((s) => (
              <tr key={s.id}>
                <td>{s.rollNo}</td><td><strong>{s.name}</strong></td><td>{s.section}</td>
                <td><span className={`badge ${s.faceRegistered ? "ok" : "new"}`}>{s.faceRegistered ? "Registered" : "Missing"}</span></td>
                {isAdmin && (
                  <td className="row-actions">
                    <button type="button" className="link" onClick={() => setOpen({ kind: "face", student: s })}>{s.faceRegistered ? "Change photos" : "Add photos"}</button>
                    <button type="button" className="link" onClick={() => setOpen({ kind: "edit", student: s })}>Edit</button>
                    <button type="button" className="link" onClick={() => setOpen({ kind: "delete", student: s })}>Delete</button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {shown?.length === 0 && <p className="empty">No student found.</p>}
      </section>

      {open?.kind === "edit" && <EditStudent student={open.student} onClose={close} onDone={done} />}
      {open?.kind === "face" && <FacePhotos student={open.student} onClose={close} onDone={done} />}
      {open?.kind === "delete" && <DeleteStudent student={open.student} onClose={close} onDone={done} />}
    </>
  );
}

function EditStudent({ student, onClose, onDone }) {
  const [form, setForm] = useState({
    rollNo: student?.rollNo ?? "", name: student?.name ?? "", section: student?.section ?? "",
  });
  const [error, setError] = useState("");
  const input = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  async function submit(event) {
    event.preventDefault();
    try {
      if (student) await api.updateStudent(student.id, form);
      else await api.createStudent(form);
      onDone();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Dialog title={student ? "Edit student" : "Add student"} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Roll number"><input required maxLength="20" {...input("rollNo")} /></Field>
        <Field label="Name"><input required maxLength="80" {...input("name")} /></Field>
        <Field label="Section"><input maxLength="10" {...input("section")} /></Field>
        <ErrorText>{error}</ErrorText>
        <div className="actions"><button className="primary">Save student</button><button type="button" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}

function FacePhotos({ student, onClose, onDone }) {
  const [files, setFiles] = useState([]);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (files.length > 10) return setError("Choose 10 photos or fewer.");
    setBusy(true);
    try {
      const photos = [];
      for (const file of files) photos.push(await shrinkPhoto(file));
      await api.registerFace(student.id, photos);
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Dialog title={`Photos of ${student.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <p>Choose 1 to 10 clear photos with only this student in them. They are used once to make the face numbers and are not saved.</p>
        {usingSampleData && <p className="hint">Sample data: the photos stay in this browser and no face is checked.</p>}
        <Field label="Photos">
          <input type="file" required multiple accept="image/jpeg,image/png" onChange={(e) => setFiles([...e.target.files])} />
        </Field>
        <label className="check"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />The student has agreed to this</label>
        <ErrorText>{error}</ErrorText>
        <div className="actions"><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save face"}</button><button type="button" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}

function DeleteStudent({ student, onClose, onDone }) {
  const [error, setError] = useState("");

  async function remove() {
    try {
      await api.deleteStudent(student.id);
      onDone();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Dialog title={`Delete ${student.name}?`} onClose={onClose}>
      <p>The student and the saved face numbers are removed. This cannot be undone.</p>
      <ErrorText>{error}</ErrorText>
      <div className="actions"><button type="button" className="danger" onClick={remove}>Delete student</button><button type="button" onClick={onClose}>Cancel</button></div>
    </Dialog>
  );
}
