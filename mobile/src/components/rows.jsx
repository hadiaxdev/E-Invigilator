// One alert and one entry record in a list. Used for one exam and for all exams.
import { useRouter } from "expo-router";
import { ALERT_STATUS, ALERT_TYPES, ENTRY_RESULTS, alertDetail, formatDate, formatTime, seatLabel } from "../lib/format";
import { Body, Card, Row, Small, Tag, colors } from "./ui";

// withExam: also shows the exam and the day
const when = (row, withExam) => (withExam ? `${formatDate(row.time)}, ${formatTime(row.time)}` : formatTime(row.time));

export function AlertRow({ alert, withExam }) {
  const router = useRouter();
  const high = alert.priority === "high";
  const lines = [
    `${when(alert, withExam)}, ${alertDetail(alert)}`,
    alert.studentName && `Seat of ${alert.studentName}`,
    withExam && alert.examName,
  ];
  return (
    <Row
      title={`${ALERT_TYPES[alert.type]}, ${seatLabel(alert.seat)}`}
      detail={lines.filter(Boolean).join("\n")}
      right={alert.status === "new"
        ? <Tag text={high ? "High" : "Soft"} color={high ? colors.phone : colors.seat} />
        : <Tag text={ALERT_STATUS[alert.status]} />}
      onPress={() => router.push(`/alert/${alert.alertId}`)}
    />
  );
}

export function EntryRow({ entry, withExam }) {
  const by = entry.manualOverride ? "decided by the invigilator" : ENTRY_RESULTS[entry.result].toLowerCase();
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10 }}>
      <Body style={{ flex: 1 }}>
        {entry.studentName ?? "Unknown person"}{"\n"}
        <Small>{when(entry, withExam)}, {by}{withExam ? `\n${entry.examName}` : ""}</Small>
      </Body>
      <Tag text={entry.allowed ? "Allowed" : "Not allowed"} color={entry.allowed ? colors.green : colors.red} />
    </Card>
  );
}
