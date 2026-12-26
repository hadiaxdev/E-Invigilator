// Admin only: create invigilator accounts and switch them on or off.
import { useState } from "react";
import { api, usingSampleData } from "../api/index.js";
import { useLoad } from "../lib/useLoad.js";
import { ErrorText, Field, PageHead } from "../components/Parts.jsx";
import Dialog from "../components/Dialog.jsx";

export default function Invigilators() {
  const users = useLoad(() => api.listUsers(), []);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  async function setActive(user, active) {
    try {
      await api.updateUser(user.id, { active });
      setError("");
      users.reload();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <PageHead title="Invigilators">
        <button type="button" className="primary" onClick={() => setAdding(true)}>Add invigilator</button>
      </PageHead>
      <ErrorText>{error || users.error}</ErrorText>
      <section className="panel table-panel">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Account</th><th /></tr></thead>
          <tbody>
            {users.data?.filter((u) => u.role === "invigilator").map((u) => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong></td><td>{u.email}</td>
                <td><span className={`badge ${u.active ? "ok" : "ignored"}`}>{u.active ? "On" : "Off"}</span></td>
                <td><button type="button" className="link" onClick={() => setActive(u, !u.active)}>{u.active ? "Switch off" : "Switch on"}<span className="sr-only"> {u.name}</span></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {adding && <AddInvigilator onClose={() => setAdding(false)} onDone={() => { setAdding(false); users.reload(); }} />}
    </>
  );
}

function AddInvigilator({ onClose, onDone }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const input = (name) => ({ required: true, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  async function submit(event) {
    event.preventDefault();
    try {
      await api.createUser(form);
      onDone();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Dialog title="Add invigilator" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Name"><input maxLength="80" {...input("name")} /></Field>
        <Field label="Email"><input type="email" autoComplete="off" {...input("email")} /></Field>
        {usingSampleData
          ? <p className="hint">Sample data: every account uses the password demo1234.</p>
          : <Field label="First password, at least 8 characters"><input type="password" minLength="8" autoComplete="new-password" {...input("password")} /></Field>}
        <ErrorText>{error}</ErrorText>
        <div className="actions"><button className="primary">Save invigilator</button><button type="button" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}
