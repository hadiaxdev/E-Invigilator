// One exam: start it, see the time, open the cameras and alerts, end it.
import { useKeepAwake } from "expo-keep-awake";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { EntryRow } from "../../../components/rows";
import { Body, Button, Card, Dialog, ErrorText, Heading, Loading, Row, Screen, Small, Tag, Title, colors } from "../../../components/ui";
import { api } from "../../../lib/api";
import { clock, countStudents, duration, examLabel, formatDate, formatTime, lastEntries } from "../../../lib/format";
import { useSession } from "../../../lib/session";
import { useExam } from "../../../lib/useExam";
import { useLoad } from "../../../lib/useLoad";

const QUESTIONS = {
  start: { title: "Start the exam now?", button: "Start" },
  end: {
    title: "End the exam now?", button: "End the exam",
    text: "The hall camera stops, and the exam cannot be started again.",
  },
  delete: { title: "Delete this exam?", button: "Delete the exam", text: "This cannot be undone." },
};

function Time({ exam }) {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true }); // the phone must not sleep, or no alert would ring
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = new Date(exam.endsAt) - now;
  return (
    <Card style={{ backgroundColor: colors.board }}>
      <Text style={styles.dark}>{left >= 0 ? "Time left" : "The planned time is over since"}</Text>
      <Text style={[styles.time, left < 0 && { color: "#ffb48a" }]}>{clock(Math.abs(left))}</Text>
      <Text style={styles.dark}>
        Started {formatTime(exam.startsAt)}, running for {clock(now - new Date(exam.startsAt))}
      </Text>
    </Card>
  );
}

export default function ExamPage() {
  const { examId, exam, error, reload } = useExam();
  const { data } = useLoad(async () => {
    const [entries, alerts] = await Promise.all([api.entries(examId), api.alerts(examId)]);
    return { entries, alerts };
  }, 5);
  const { hasConsent, isAdmin } = useSession();
  const router = useRouter();
  const [question, setQuestion] = useState("start"); // or "end" or "delete"
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  if (!exam) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;

  async function answer() {
    setBusy(true);
    setProblem(null);
    try {
      if (question === "delete") {
        await api.deleteExam(examId);
        router.back();
        return;
      }
      const changed = await (question === "start" ? api.startExam(examId) : api.endExam(examId));
      if (changed.warning) setProblem(`The exam has ended. ${changed.warning}`);
    } catch (reason) {
      setProblem(reason.message);
    }
    await reload();
    setBusy(false);
    setAsking(false);
  }

  const ask = (what) => {
    setQuestion(what);
    setAsking(true);
  };

  // Both cameras open only after the consent screen.
  const camera = (place) =>
    router.push(hasConsent(examId) ? `/exam/${examId}/${place}` : `/exam/${examId}/consent?next=${place}`);

  const entries = data?.entries ?? [];
  const inside = Object.values(lastEntries(entries)).filter((entry) => entry.allowed).length;
  const waiting = (data?.alerts ?? []).filter((alert) => alert.status === "new").length;
  const planned = duration(new Date(exam.endsAt) - new Date(exam.startsAt));

  return (
    <Screen>
      <Title>{examLabel(exam)}</Title>
      <Small>{exam.hall}, {formatDate(exam.startsAt)}, {countStudents(exam)}</Small>
      <ErrorText>{problem ?? error}</ErrorText>

      {exam.status === "scheduled" && (
        <Card>
          <Body>Planned for {formatTime(exam.startsAt)}, {planned}.</Body>
          <Button title="Start the exam" kind="main" onPress={() => ask("start")} />
        </Card>
      )}
      {exam.status === "running" && <Time exam={exam} />}
      {exam.status === "finished" && (
        <Card>
          <Body>Finished. {formatTime(exam.startsAt)} to {formatTime(exam.endsAt)}, {planned}.</Body>
        </Card>
      )}

      {exam.status !== "finished" && (
        <Row title="Check students at the door" detail={`${inside} of ${exam.students.length} are in`} onPress={() => camera("door")} />
      )}
      {exam.status === "running" && (
        <Row title="Hall camera" detail="Live picture and seats" onPress={() => camera("hall")} />
      )}
      <Row
        title="Alerts"
        detail={waiting ? `${waiting} to review` : `${data?.alerts.length ?? 0} in total, none to review`}
        right={waiting > 0 && <Tag text={String(waiting)} color={colors.phone} />}
        onPress={() => router.push(`/exam/${examId}/alerts`)}
      />
      {exam.status === "running" && <Button title="End the exam" kind="danger" onPress={() => ask("end")} />}

      {isAdmin && exam.status === "scheduled" && (
        <>
          <Button title="Change the exam" onPress={() => router.push(`/admin/exam?examId=${examId}`)} />
          <Button title="Delete the exam" onPress={() => ask("delete")} />
        </>
      )}

      {entries.length > 0 && <Heading>At the door</Heading>}
      {entries.map((entry) => <EntryRow key={entry.id} entry={entry} />)}

      <Dialog
        open={asking}
        title={QUESTIONS[question].title}
        onClose={() => setAsking(false)}
      >
        <Body>
          {QUESTIONS[question].text ?? `The time starts now and runs for ${planned}.`}
        </Body>
        <Button
          title={QUESTIONS[question].button} kind={question === "start" ? "main" : "danger"}
          busy={busy} onPress={answer}
        />
        <Button title="Cancel" disabled={busy} onPress={() => setAsking(false)} />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dark: { color: "#c3d3cb", fontSize: 15 },
  time: { color: "#fff", fontSize: 46, fontWeight: "600", fontVariant: ["tabular-nums"], letterSpacing: -1 },
});
