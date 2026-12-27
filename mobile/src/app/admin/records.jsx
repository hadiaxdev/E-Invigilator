// The alerts or the entry records of all exams, with filters: /admin/records?show=alerts or entries
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { AlertRow, EntryRow } from "../../components/rows";
import { Body, Button, ErrorText, Loading, Screen, Select, Small } from "../../components/ui";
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
  const show = useLocalSearchParams().show === "entries" ? "entries" : "alerts";
  return (
    <>
      <Stack.Screen options={{ title: show === "alerts" ? "Alerts" : "Entry records" }} />
      <List key={show} show={show} />
    </>
  );
}

function List({ show }) {
  const { data, error } = useLoad(show === "alerts" ? api.allAlerts : api.allEntries, 10);
  const [filter, setFilter] = useState(NONE);
  const [count, setCount] = useState(PAGE);

  const set = (name) => (value) => {
    setFilter({ ...filter, [name]: value });
    setCount(PAGE);
  };

  const rows = data ?? [];
  const shown = rows.filter((row) =>
    (!filter.exam || row.examId === filter.exam)
    && (!filter.student || row.studentId === filter.student)
    && (!filter.day || dayOf(row.time) === filter.day)
    && (!filter.status || row.status === filter.status));

  return (
    <Screen>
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
