// Alerts to review, or all. load: which alerts, of one exam or of all.
import { useState } from "react";
import { useLoad } from "../lib/useLoad";
import { AlertRow } from "./rows";
import { Body, Choice, ErrorText, Loading, Screen } from "./ui";

export default function AlertList({ load, withExam }) {
  const { data, error } = useLoad(load, 5);
  const [show, setShow] = useState("new");
  const waiting = (data ?? []).filter((alert) => alert.status === "new");
  const alerts = show === "all" ? data ?? [] : waiting;
  return (
    <Screen>
      <Choice options={{ new: `To review (${waiting.length})`, all: "All" }} value={show} onChange={setShow} />
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && alerts.length === 0 && <Body>{show === "new" ? "Nothing to review." : "No alerts yet."}</Body>}
      {alerts.map((alert) => <AlertRow key={alert.alertId} alert={alert} withExam={withExam} />)}
    </Screen>
  );
}
