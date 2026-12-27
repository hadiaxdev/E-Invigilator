// One alert with its picture. The invigilator dismisses or confirms it.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Image, StyleSheet } from "react-native";
import { Body, Button, Card, ErrorText, Field, Loading, Screen, Small, Title } from "../../components/ui";
import { api } from "../../lib/api";
import { ALERT_STATUS, ALERT_TYPES, alertDetail, formatDate, formatTime, seatLabel } from "../../lib/format";
import { useLoad } from "../../lib/useLoad";

export default function AlertPage() {
  const { alertId } = useLocalSearchParams();
  const { data: alert, error } = useLoad(() => api.alert(alertId));
  const router = useRouter();
  const [typed, setTyped] = useState(null); // null = the note was not touched
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState(null);

  if (!alert) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;

  async function review(status) {
    setBusy(status);
    setProblem(null);
    try {
      await api.reviewAlert(alertId, status, typed ?? alert.note);
      if (router.canGoBack()) router.back();
      else router.replace("/");
    } catch (reason) {
      setProblem(reason.message);
      setBusy(null);
    }
  }

  return (
    <Screen>
      <Title>{ALERT_TYPES[alert.type]}</Title>
      {alert.snapshot
        ? <Image source={{ uri: alert.snapshot }} style={styles.picture} resizeMode="contain" accessibilityLabel="Picture from the hall camera" />
        : <Small>There is no picture any more.</Small>}
      <Card>
        <Body>{seatLabel(alert.seat)}{alert.studentName ? `, seat of ${alert.studentName}` : ""}</Body>
        <Small>{formatDate(alert.time)}, {formatTime(alert.time)}. {alertDetail(alert)}.</Small>
        <Small>{alert.examName}</Small>
        {alert.status !== "new" && <Body>Your decision: {ALERT_STATUS[alert.status]}</Body>}
      </Card>
      <Field label="Note (not needed)" value={typed ?? alert.note} onChangeText={setTyped} maxLength={2000} />
      <ErrorText>{problem}</ErrorText>
      <Button title="Confirm, needs follow-up" kind="main" busy={busy === "follow_up"} disabled={busy !== null} onPress={() => review("follow_up")} />
      <Button title="Dismiss" busy={busy === "ignored"} disabled={busy !== null} onPress={() => review("ignored")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  picture: { width: "100%", aspectRatio: 16 / 9, borderRadius: 10, backgroundColor: "#0d1a16" },
});
