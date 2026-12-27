// The live picture from the hall. The camera is connected to the laptop, not to this phone.
import { useKeepAwake } from "expo-keep-awake";
import { Redirect } from "expo-router";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { ExamHeader } from "../../../components/ExamHeader";
import SeatMap from "../../../components/SeatMap";
import { Body, Button, Card, Choice, ErrorText, Field, Heading, Loading, Mono, Screen, Small, Stepper, colors } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useSession } from "../../../lib/session";
import { useExam } from "../../../lib/useExam";
import { useLoad } from "../../../lib/useLoad";

const SOURCES = { webcam: "Laptop camera", address: "Other camera", video: "Test video" };

function LivePicture({ examId, fps }) {
  const { data: picture } = useLoad(() => api.picture(examId), 1);
  return (
    <View style={styles.frame}>
      <View style={styles.caption}>
        <Heading>Live picture</Heading>
        <Mono>{fps} checks/s</Mono>
      </View>
      <View style={styles.picture}>
        {picture
          ? <Image source={{ uri: picture }} style={StyleSheet.absoluteFill} resizeMode="contain" fadeDuration={0} accessibilityLabel="Live picture of the hall" />
          : <Loading />}
      </View>
    </View>
  );
}

function StartForm({ busy, onStart }) {
  const [kind, setKind] = useState("webcam");
  const [address, setAddress] = useState("http://");
  const [video, setVideo] = useState("videos/video2.mp4");
  const [emptySeconds, setEmptySeconds] = useState(20);
  const [phoneNeeded, setPhoneNeeded] = useState(3);

  const choose = (value) => {
    setKind(value);
    setEmptySeconds(value === "video" ? 3 : 20); // the test videos are only a few seconds long
  };
  const source = { webcam: 0, address: address.trim(), video: video.trim() }[kind];

  return (
    <Card>
      <Heading>Which camera?</Heading>
      <Choice options={SOURCES} value={kind} onChange={choose} />
      {kind === "address" && (
        <Field label="Address of the camera" value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      )}
      {kind === "video" && (
        <Field label="File in the ai folder" value={video} onChangeText={setVideo} autoCapitalize="none" autoCorrect={false} />
      )}
      <Heading>When does it give an alert?</Heading>
      <Stepper
        label="Seat empty, in seconds" value={emptySeconds} onChange={setEmptySeconds}
        min={kind === "video" ? 1 : 5} max={120} step={kind === "video" ? 1 : 5}
      />
      <Stepper label="Phone seen, in 10 pictures" value={phoneNeeded} onChange={setPhoneNeeded} min={1} max={10} />
      <Small>A smaller number alerts sooner, but is wrong more often.</Small>
      <Button title="Start the hall camera" kind="main" busy={busy} onPress={() => onStart({ source, emptySeconds, phoneNeeded })} />
    </Card>
  );
}

export default function Hall() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const { examId, exam, error } = useExam();
  const { hasConsent, newAlerts } = useSession();
  const { data: students } = useLoad(api.students);
  const { data: status, error: statusError, reload } = useLoad(() => api.monitor(examId), 2);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  if (!hasConsent(examId)) return <Redirect href={`/exam/${examId}/consent?next=hall`} />;
  if (!exam) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;
  if (exam.status !== "running") return <Screen><Body>The hall camera works only while the exam is running.</Body></Screen>;

  async function run(work) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      await reload();
    } catch (reason) {
      setProblem(reason.message);
    }
    setBusy(false);
  }

  const names = Object.fromEntries(exam.students.map((s) => [s.seat, students?.find((one) => one.id === s.studentId)?.name]));
  const state = status?.state;
  const active = state === "running" || state === "starting";

  return (
    <Screen>
      <ExamHeader title="Live hall" exam={exam} />
      <ErrorText>{problem ?? error ?? statusError}</ErrorText>
      {!status && !statusError && <Loading />}
      {state === "error" && <ErrorText>The hall camera has stopped. {status.error}</ErrorText>}
      {state === "finished" && <Body>The hall camera has stopped.</Body>}

      {state === "starting" && (
        <Card><Body>The camera is starting. The first time takes up to a minute.</Body><Loading /></Card>
      )}
      {state === "running" && (
        <>
          <LivePicture examId={examId} fps={status.fps} />
          <SeatMap seats={status.seats} alerts={newAlerts.filter((alert) => alert.examId === examId)} names={names} />
        </>
      )}
      {active
        ? <Button title="Stop the hall camera" busy={busy} onPress={() => run(() => api.stopMonitor(examId))} />
        : status && <StartForm busy={busy} onStart={(settings) => run(() => api.startMonitor(examId, settings))} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 12, borderWidth: 1, borderColor: colors.line, overflow: "hidden", backgroundColor: colors.paper },
  caption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 9 },
  picture: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.dark },
});
