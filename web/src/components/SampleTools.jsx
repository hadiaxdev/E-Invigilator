// The strip at the top while the dashboard runs on sample data. Gone with the real backend.
import { useState } from "react";
import { resetSampleData, sendTestAlert } from "../api/mockApi.js";
import { useNotifications } from "../lib/notifications.jsx";

export default function SampleTools() {
  const { check } = useNotifications();
  const [error, setError] = useState("");

  function testAlert() {
    try {
      sendTestAlert();
      setError("");
      check();
    } catch (e) {
      setError(e.message);
    }
  }

  function reset() {
    resetSampleData();
    window.location.reload();
  }

  return (
    <div className="sample-strip">
      <span>{error || "Sample data. No real students."}</span>
      <button type="button" onClick={testAlert}>Send a test alert</button>
      <button type="button" onClick={reset}>Reset sample data</button>
    </div>
  );
}
