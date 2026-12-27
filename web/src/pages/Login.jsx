import { useState } from "react";
import { usingSampleData } from "../api/index.js";
import { DEMO_PASSWORD } from "../api/mockApi.js";
import { useAuth } from "../lib/auth.jsx";
import Icon from "../components/Icon.jsx";
import { ErrorText, Field } from "../components/Parts.jsx";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setBusy(true);
    try {
      await login(email, password);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  function fill(address) {
    setEmail(address);
    setPassword(DEMO_PASSWORD);
  }

  return (
    <div className="login">
      <section className="login-board">
        <p className="brand"><Icon name="eye" />E-Invigilator</p>
        <h1>The camera points out a moment. The teacher decides.</h1>
      </section>
      <form className="login-form" onSubmit={submit}>
        <h2>Log in</h2>
        <ErrorText>{error}</ErrorText>
        <Field label="Email">
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <button className="primary" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        {usingSampleData && (
          <div className="demo-logins">
            <p>Sample accounts, password <code>{DEMO_PASSWORD}</code></p>
            <button type="button" onClick={() => fill("admin@example.com")}>Fill in admin</button>
            <button type="button" onClick={() => fill("invigilator@example.com")}>Fill in invigilator</button>
          </div>
        )}
      </form>
    </div>
  );
}
