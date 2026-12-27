import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { AlertRow } from "../../../components/rows";
import { Body, Choice, ErrorText, Loading, Screen } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useLoad } from "../../../lib/useLoad";

export default function Alerts() {
  const { examId } = useLocalSearchParams();
  const { data, error } = useLoad(() => api.alerts(examId), 5);
  const [show, setShow] = useState("new");
  const alerts = (data ?? []).filter((alert) => show === "all" || alert.status === "new");

  return (
    <Screen>
      <Choice options={{ new: "To review", all: "All" }} value={show} onChange={setShow} />
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && alerts.length === 0 && <Body>{show === "new" ? "Nothing to review." : "No alerts in this exam."}</Body>}
      {alerts.map((alert) => <AlertRow key={alert.alertId} alert={alert} />)}
    </Screen>
  );
}
