// Alerts and entry records of all exams, with filters: /admin/records?show=alerts
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { AlertRow, EntryRow } from "../../components/rows";
import { Body, Button, Choice, ErrorText, Loading, Screen, Select, Small } from "../../components/ui";
import { api } from "../../lib/api";
import { ALERT_STATUS } from "../../lib/format";
import { dayLabel, dayOf } from "../../lib/plan";
import { useLoad } from "../../lib/useLoad";

const PAGE = 30;
const NONE = { exam: "", student: "", day: "", status: "" };

// Only what really appears in the rows can be chosen.
function choices(rows, value, label, all) {
  const found = new Map(rows.filter(value).map((row) => [value(row), label(row)]));
  return [{ value: "", label: all }, ...[...found].map(([key, text]) => ({ value: key, label: text }))];
}

export default function Records() {
  const params = useLocalSearchParams();
  const [show, setShow] = useState(params.show === "entries" ? "entries" : "alerts");
  const { data, error } = useLoad(async () => {
    const [alerts, entries] = await Promise.all([api.allAlerts(), api.allEntries()]);
    return { alerts, entries };
  }, 10);
  const [filter, setFilter] = useState(NONE);
  const [count, setCount] = useState(PAGE);

  const set = (name) => (value) => {
    setFilter({ ...filter, [name]: value });
    setCount(PAGE);
  };
  const change = (value) => {
    setShow(value);
    setFilter(NONE);
    setCount(PAGE);
  };

  const rows = data?.[show] ?? [];
  const shown = rows.filter((row) =>
    (!filter.exam || row.examId === filter.exam)
    && (!filter.student || row.studentId === filter.student)
    && (!filter.day || dayOf(row.time) === filter.day)
    && (!filter.status || row.status === filter.status));

  return (
    <Screen>
      <Choice options={{ alerts: "Alerts", entries: "Entry records" }} value={show} onChange={change} />
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && (
        <>
          <Select label="Exam" value={filter.exam} onChange={set("exam")} options={choices(rows, (r) => r.examId, (r) => r.examName, "All exams")} />
          <Select label="Student" value={filter.student} onChange={set("student")} options={choices(rows, (r) => r.studentId, (r) => r.studentName, "All students")} />
          <Select label="Day" value={filter.day} onChange={set("day")} options={choices(rows, (r) => dayOf(r.time), (r) => dayLabel(dayOf(r.time)), "All days")} />
          {show === "alerts" && (
            <Select
              label="Decision" value={filter.status} onChange={set("status")}
              options={[{ value: "", label: "All" }, ...Object.entries(ALERT_STATUS).map(([value, label]) => ({ value, label }))]}
            />
          )}
          {shown.length > 0
            ? <Small>{shown.length} {show === "alerts" ? "alerts" : "entry records"}</Small>
            : <Body>{rows.length ? "Nothing fits these filters." : "Nothing here yet."}</Body>}
          {shown.slice(0, count).map((row) => (show === "alerts"
            ? <AlertRow key={row.alertId} alert={row} withExam />
            : <EntryRow key={row.id} entry={row} withExam />))}
          {shown.length > count && <Button title="Show more" onPress={() => setCount(count + PAGE)} />}
        </>
      )}
    </Screen>
  );
}
