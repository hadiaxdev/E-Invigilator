// The face check at the door. The AI suggests, the invigilator can always decide otherwise.
import { CameraView, useCameraPermissions } from "expo-camera";
import { Redirect } from "expo-router";
import { useRef, useState } from "react";
import { Linking, StyleSheet, View, useWindowDimensions } from "react-native";
import { ExamHeader } from "../../../components/ExamHeader";
import { Body, Button, Card, Choice, ErrorText, Heading, Loading, Row, Screen, Small, Tag, Title, colors } from "../../../components/ui";
import { api } from "../../../lib/api";
import { ENTRY_RESULTS, formatTime, lastEntries, percent, seatLabel } from "../../../lib/format";
import { takePhoto } from "../../../lib/photo";
import { useSession } from "../../../lib/session";
import { useExam } from "../../../lib/useExam";
import { useLoad } from "../../../lib/useLoad";

const RESULT_COLORS = { AUTHORIZED: colors.good, NOT_ON_LIST: colors.bad, NO_FACE: colors.warn };
const ADVICE = {
  NOT_ON_LIST: "Try again, or look at the student card and choose the student by hand.",
  NO_FACE: "Move closer, look into the camera, and make sure there is enough light.",
};

export default function Door() {
  const { examId, exam, error } = useExam();
  const { hasConsent } = useSession();
  const { data, error: listError, reload } = useLoad(async () => {
    const [students, entries] = await Promise.all([api.students(), api.entries(examId)]);
    return { students, entries };
  }, 10);
  const [permission, askPermission] = useCameraPermissions();
  const { height } = useWindowDimensions();
  const camera = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [facing, setFacing] = useState("back");
  const [entry, setEntry] = useState(null); // the answer of the last check
  const [earlier, setEarlier] = useState(null); // an older entry of the same student
  const [byHand, setByHand] = useState(false); // the list of students is open
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  if (!hasConsent(examId)) return <Redirect href={`/exam/${examId}/consent?next=door`} />;
  if (!exam || !data || !permission) {
    return <Screen>{error || listError ? <ErrorText>{error || listError}</ErrorText> : <Loading />}</Screen>;
  }
  if (exam.status === "finished") return <Screen><Body>This exam is finished.</Body></Screen>;

  const seats = Object.fromEntries(exam.students.map((s) => [s.studentId, s.seat]));
  const students = data.students.filter((s) => s.id in seats);
  const last = lastEntries(data.entries);

  async function run(work) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      reload();
    } catch (reason) {
      setProblem(reason.message);
    }
    setBusy(false);
  }

  const check = () => run(async () => {
    setEntry(null);
    const answer = await api.checkFace(examId, await takePhoto(camera.current));
    const before = last[answer.studentId];
    setEarlier(before?.allowed ? before : null);
    setEntry(answer);
  });

  // Corrects the last check. Without one (the AI is off) it makes a new entry.
  const decide = (studentId, allowed) => run(async () => {
    const answer = entry
      ? await api.changeEntry(examId, entry.id, { allowed, studentId: studentId ?? undefined })
      : await api.addEntry(examId, { studentId, allowed });
    setEarlier(null);
    setEntry(answer);
    setByHand(false);
  });

  const next = () => {
    setEntry(null);
    setEarlier(null);
    setProblem(null);
  };

  const inside = students.filter((student) => last[student.id]?.allowed).length;
  function change(way) {
    // A check that is already decided must not be changed by the next choice from the list.
    if (entry?.allowed || entry?.manualOverride) next();
    setByHand(way === "hand");
  }
  const top = (
    <>
      <ExamHeader title={`Door check, ${inside} of ${exam.students.length} in`} exam={exam} />
      <Choice options={{ face: "Face check", hand: "By hand" }} value={byHand ? "hand" : "face"} onChange={busy ? () => {} : change} />
    </>
  );

  if (byHand) {
    return (
      <Screen>
        {top}
        <Body>Compare the student card with the person. Your choice is saved as decided by the invigilator.</Body>
        <ErrorText>{problem}</ErrorText>
        {students.map((student) => (
          <Row
            key={student.id}
            title={student.name}
            detail={`${student.rollNo}, ${seatLabel(seats[student.id])}`}
            right={last[student.id]?.allowed && <Tag text="Already in" tone="good" />}
            disabled={busy}
            onPress={() => decide(student.id, true)}
          />
        ))}
      </Screen>
    );
  }

  return (
    <Screen>
      {top}
      {permission.granted ? (
        // Small after a check, so that the answer and the buttons are seen without scrolling.
        <View style={[styles.camera, { maxHeight: height * (entry ? 0.2 : 0.45) }]}>
          <CameraView
            ref={camera} style={StyleSheet.absoluteFill} facing={facing} active={!entry}
            onCameraReady={() => setCameraReady(true)}
            onMountError={({ message }) => setProblem(`The camera cannot be opened. ${message}`)}
          />
        </View>
      ) : (
        <Card>
          <Body>The app needs the camera to check the faces.</Body>
          <Button
            title={permission.canAskAgain ? "Allow the camera" : "Open the phone settings"} kind="main"
            onPress={() => (permission.canAskAgain ? askPermission() : Linking.openSettings())}
          />
        </Card>
      )}
      <ErrorText>{problem ?? error ?? listError}</ErrorText>

      {!entry && permission.granted && (
        <>
          <Button title="Check the face" kind="main" busy={busy} disabled={!cameraReady} onPress={check} />
          <Button
            title={facing === "back" ? "Use the front camera" : "Use the back camera"} disabled={busy}
            onPress={() => setFacing(facing === "back" ? "front" : "back")}
          />
        </>
      )}
      {entry && (
        <>
          <Card style={{ borderLeftWidth: 6, borderLeftColor: entry.allowed ? colors.good : RESULT_COLORS[entry.result] }}>
            {entry.manualOverride ? (
              <Heading>{entry.allowed ? "Allowed by you" : "Not allowed by you"}</Heading>
            ) : (
              <Heading>{ENTRY_RESULTS[entry.result]}</Heading>
            )}
            {entry.studentName && <Title>{entry.studentName}</Title>}
            {entry.studentId && <Body>{seatLabel(seats[entry.studentId])}</Body>}
            {entry.confidence != null && !entry.manualOverride && <Small>Confidence {percent(entry.confidence)}</Small>}
            {earlier && <Body style={{ color: colors.bad }}>This student already came in at {formatTime(earlier.time)}.</Body>}
            {!entry.manualOverride && ADVICE[entry.result] && <Body>{ADVICE[entry.result]}</Body>}
          </Card>
          <Button title={entry.allowed || entry.manualOverride ? "Next student" : "Try again"} kind="main" disabled={busy} onPress={next} />
          {entry.allowed && <Button title="Do not allow" busy={busy} onPress={() => decide(null, false)} />}
        </>
      )}
      {entry && !entry.allowed && !entry.manualOverride && (
        <Button title="Choose the student by hand" disabled={busy} onPress={() => change("hand")} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  camera: { width: "100%", aspectRatio: 3 / 4, borderRadius: 10, overflow: "hidden", backgroundColor: colors.dark },
});
