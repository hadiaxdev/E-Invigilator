// The alerts or the entry records of all exams, with filters: /admin/records?show=alerts or entries
// The overview adds a first filter, for example &only=new
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { AlertRow, EntryRow } from "../../components/rows";
import { Body, Button, ErrorText, Loading, Screen, Select, Small } from "../../components/ui";
import { api } from "../../lib/api";
import { ALERT_STATUS } from "../../lib/format";
import { dayLabel, dayOf } from "../../lib/plan";
import { useLoad } from "../../lib/useLoad";

const PAGE = 30;
const DECISIONS = { alerts: ALERT_STATUS, entries: { allowed: "Allowed", stopped: "Not allowed" } };

// Only what really appears in the rows can be chosen.
function choices(rows, value, label, all) {
  const found = new Map(rows.filter(value).map((row) => [value(row), label(row)]));
  return [{ value: "", label: all }, ...[...found].map(([key, text]) => ({ value: key, label: text }))];
}

export default function Records() {
  const { show: wanted, only = "" } = useLocalSearchParams();
  const show = wanted === "entries" ? "entries" : "alerts";
  return (
    <>
      <Stack.Screen options={{ title: show === "alerts" ? "Alerts" : "Entry records" }} />
      <List key={show + only} show={show} only={only} />
    </>
  );
}

function List({ show, only }) {
  const { data, error } = useLoad(show === "alerts" ? api.allAlerts : api.allEntries, 10);
  const [filter, setFilter] = useState({ exam: "", student: "", day: "", decision: only });
  const [count, setCount] = useState(PAGE);

  const set = (name) => (value) => {
    setFilter({ ...filter, [name]: value });
    setCount(PAGE);
  };

  const rows = data ?? [];
  const decision = (row) => (show === "alerts" ? row.status : row.allowed ? "allowed" : "stopped");
  const shown = rows.filter((row) =>
    (!filter.exam || row.examId === filter.exam)
    && (!filter.student || row.studentId === filter.student)
    && (!filter.day || dayOf(row.time) === filter.day)
    && (!filter.decision || decision(row) === filter.decision));

  return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {data && (
        <>
          <Select label="Exam" value={filter.exam} onChange={set("exam")} options={choices(rows, (r) => r.examId, (r) => r.examName, "All exams")} />
          <Select label="Student" value={filter.student} onChange={set("student")} options={choices(rows, (r) => r.studentId, (r) => r.studentName, "All students")} />
          <Select label="Day" value={filter.day} onChange={set("day")} options={choices(rows, (r) => dayOf(r.time), (r) => dayLabel(dayOf(r.time)), "All days")} />
          <Select
            label="Decision" value={filter.decision} onChange={set("decision")}
            options={[{ value: "", label: "All" }, ...Object.entries(DECISIONS[show]).map(([value, label]) => ({ value, label }))]}
          />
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
