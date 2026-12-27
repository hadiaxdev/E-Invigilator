// The list of exams. Used by the invigilator, the admin and the overview.
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { EXAM_STATUS, clock, countStudents, duration, examLabel, formatDate, formatTime } from "../lib/format";
import { useSession } from "../lib/session";
import { useNow } from "../lib/useNow";
import { Button, Card, Choice, ErrorText, Heading, Loading, Mono, Row, Small, Tag, colors } from "./ui";

const length = (exam) => new Date(exam.endsAt) - new Date(exam.startsAt);

// The exam that runs now: the time, the alerts, and the quick way to both cameras.
function RunningExam({ exam }) {
  const router = useRouter();
  const { newAlerts } = useSession();
  const left = new Date(exam.endsAt) - useNow();
  const waiting = newAlerts.filter((alert) => alert.examId === exam.id).length;
  const open = (place) => router.push(`/exam/${exam.id}${place}`);
  return (
    <Card>
      <Pressable accessibilityRole="button" onPress={() => open("")} style={({ pressed }) => [styles.head, pressed && { opacity: 0.6 }]}>
        <View style={{ flex: 1 }}>
          <Heading>{examLabel(exam)}</Heading>
          <Small>{exam.hall}, {countStudents(exam)}</Small>
        </View>
        <Tag text={EXAM_STATUS.running} tone="good" />
      </Pressable>
      <View style={styles.facts}>
        <View>
          <Small>{left >= 0 ? "Time left" : "Over since"}</Small>
          <Mono style={[styles.fact, left < 0 && { color: colors.bad }]}>{clock(Math.abs(left))}</Mono>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Small>Alerts</Small>
          <Mono style={[styles.fact, waiting > 0 && { color: colors.bad }]}>{waiting} to review</Mono>
        </View>
      </View>
      <View style={styles.buttons}>
        <Button title="Live hall" kind="main" onPress={() => open("/hall")} style={{ flex: 1 }} />
        <Button title="Door check" onPress={() => open("/door")} style={{ flex: 1 }} />
      </View>
      <Button title="Exam details" onPress={() => open("")} />
    </Card>
  );
}

export function ExamGroup({ title, exams }) {
  const router = useRouter();
  if (!exams.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Heading>{title}</Heading>
      {exams.map((exam) => (exam.status === "running" ? <RunningExam key={exam.id} exam={exam} /> : (
        <Row
          key={exam.id}
          title={examLabel(exam)}
          detail={`${formatDate(exam.startsAt)}, ${formatTime(exam.startsAt)}, ${duration(length(exam))}\n`
            + `${exam.hall}, ${countStudents(exam)}`}
          right={<Tag text={EXAM_STATUS[exam.status]} />}
          onPress={() => router.push(`/exam/${exam.id}`)}
        />
      )))}
    </View>
  );
}

// exams: null while they are loading. empty: the text when there are none.
export function ExamList({ exams, error, empty }) {
  const [show, setShow] = useState("now");
  const having = (status) => (exams ?? []).filter((exam) => exam.status === status);
  const past = having("finished");
  const open = (exams?.length ?? 0) - past.length;
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {!exams && !error && <Loading />}
      {exams?.length === 0 && <Small>{empty}</Small>}
      {exams?.length > 0 && (
        <Choice options={{ now: `Now and next (${open})`, past: `Past (${past.length})` }} value={show} onChange={setShow} />
      )}
      {show === "now" && (
        <>
          <ExamGroup title="Running now" exams={having("running")} />
          {/* The backend sends the latest exam first. Here the next one is on top. */}
          <ExamGroup title="Coming up" exams={having("scheduled").reverse()} />
          {past.length > 0 && open === 0 && <Small>No exam is running or planned.</Small>}
        </>
      )}
      {show === "past" && <ExamGroup title="Past sessions" exams={past} />}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  facts: { flexDirection: "row", justifyContent: "space-between", padding: 12, borderRadius: 8, backgroundColor: colors.muted },
  fact: { fontSize: 17, lineHeight: 24, color: colors.ink },
  buttons: { flexDirection: "row", gap: 8 },
});
