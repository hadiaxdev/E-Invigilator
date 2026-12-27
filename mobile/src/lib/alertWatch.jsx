// Asks for new alerts every 5 seconds while somebody is logged in, on every screen.
// Phone in view = alarm: sound, vibration and a window that must be closed.
// Seat left = soft: one short sound and a line at the top that goes away by itself.
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, Vibration } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlarmBox, Body, Button, Small, colors } from "../components/ui";
import { api } from "./api";
import { alertDetail, formatTime, seatLabel } from "./format";

const EVERY = 5000;
const BANNER_TIME = 8000;

export function AlertWatch() {
  const [alarms, setAlarms] = useState([]); // phone alerts that are not closed yet, newest first
  const [banner, setBanner] = useState(null);
  const siren = useAudioPlayer(require("../../assets/siren.wav"));
  const ping = useAudioPlayer(require("../../assets/seat.wav"));
  const known = useRef(null); // ids of the alerts we have already seen
  const router = useRouter();
  const { top } = useSafeAreaInsets();

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    let on = true;
    let timer;
    const look = async () => {
      try {
        const alerts = await api.newAlerts();
        if (!on) return;
        // What was there before the app opened makes no noise. It is in the list of alerts.
        const fresh = known.current ? alerts.filter((a) => !known.current.has(a.alertId)) : [];
        known.current ??= new Set();
        alerts.forEach((a) => known.current.add(a.alertId));
        const high = fresh.filter((a) => a.priority === "high");
        const soft = fresh.filter((a) => a.priority !== "high");
        if (high.length) setAlarms((old) => [...high, ...old]);
        if (soft.length) setBanner(soft[0]);
      } catch {
        // No connection for a moment. The open screen shows it, and we ask again.
      }
      if (on) timer = setTimeout(look, EVERY);
    };
    look();
    return () => { on = false; clearTimeout(timer); };
  }, []);

  const ringing = alarms.length > 0;
  useEffect(() => {
    if (!ringing) return undefined;
    siren.loop = true;
    siren.seekTo(0);
    siren.play();
    Vibration.vibrate([0, 600, 400], true);
    return () => {
      Vibration.cancel();
      try { siren.pause(); } catch { /* the player is already gone after a logout */ }
    };
  }, [ringing, siren]);

  useEffect(() => {
    if (!banner) return undefined;
    ping.seekTo(0);
    ping.play();
    Vibration.vibrate(200);
    const timer = setTimeout(() => setBanner(null), BANNER_TIME);
    return () => clearTimeout(timer);
  }, [banner, ping]);

  const open = (alert) => {
    setAlarms([]);
    setBanner(null);
    router.push(`/alert/${alert.alertId}`);
  };
  const alarm = alarms[0];

  return (
    <>
      {alarm && (
        <AlarmBox title="Phone in view">
          <Body>
            {seatLabel(alarm.seat)}{alarm.studentName ? `, seat of ${alarm.studentName}` : ""}
          </Body>
          <Small>{formatTime(alarm.time)}, {alertDetail(alarm)}. Please check. The camera can be wrong.</Small>
          {alarms.length > 1 && <Small>{alarms.length - 1} more in the list of alerts.</Small>}
          <Button title="Look at the picture" kind="main" onPress={() => open(alarm)} />
          <Button title="Stop the alarm" onPress={() => setAlarms([])} />
        </AlarmBox>
      )}
      {banner && !ringing && (
        <Pressable
          accessibilityRole="button" accessibilityLiveRegion="polite"
          style={[styles.banner, { top: top + 8 }]} onPress={() => open(banner)}
        >
          <Text style={styles.bannerTitle}>{seatLabel(banner.seat)} is empty</Text>
          <Text style={styles.bannerText}>
            {banner.studentName ? `${banner.studentName}. ` : ""}{alertDetail(banner)}. Tap to look.
          </Text>
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute", left: 12, right: 12, maxWidth: 536, marginHorizontal: "auto",
    padding: 14, borderRadius: 10, backgroundColor: colors.seat,
    boxShadow: "0 4px 14px rgba(0, 0, 0, 0.25)",
  },
  bannerTitle: { color: "#fff", fontSize: 16, fontWeight: "600" },
  bannerText: { color: "#fff", fontSize: 14, marginTop: 2 },
});
