import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Body, Choice, ErrorText, Loading, Row, Screen, Tag, colors } from "../../../components/ui";
import { api } from "../../../lib/api";
import { ALERT_STATUS, ALERT_TYPES, alertDetail, formatTime, seatLabel } from "../../../lib/format";
import { useLoad } from "../../../lib/useLoad";

export default function Alerts() {
  const { examId } = useLocalSearchParams();
  const { data, error } = useLoad(() => api.alerts(examId), 5);
  const [show, setShow] = useState("new");
  const router = useRouter();
  const alerts = (data ?? []).filter((alert) => show === "all" || alert.status === "new");

  return (
    <Screen>
      <Choice options={{ new: "To review", all: "All" }} value={show} onChange={setShow} />
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && alerts.length === 0 && <Body>{show === "new" ? "Nothing to review." : "No alerts in this exam."}</Body>}
      {alerts.map((alert) => (
        <Row
          key={alert.alertId}
          title={`${ALERT_TYPES[alert.type]}, ${seatLabel(alert.seat)}`}
          detail={`${formatTime(alert.time)}, ${alertDetail(alert)}${alert.studentName ? `\nSeat of ${alert.studentName}` : ""}`}
          right={alert.status === "new"
            ? <Tag text={alert.priority === "high" ? "High" : "Soft"} color={alert.priority === "high" ? colors.phone : colors.seat} />
            : <Tag text={ALERT_STATUS[alert.status]} />}
          onPress={() => router.push(`/alert/${alert.alertId}`)}
        />
      ))}
    </Screen>
  );
}
