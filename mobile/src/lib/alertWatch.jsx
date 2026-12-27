// Asks for new alerts every 5 seconds while somebody is logged in, on every screen.
// Phone in view = alarm: sound, vibration and a red box at the top that must be closed.
// Seat left = soft: one short sound and a line at the top that goes away by itself.
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "../components/theme";
import { api } from "./api";
import { alertDetail, formatTime, seatLabel } from "./format";
import { useSession } from "./session";

const EVERY = 5000;
const BANNER_TIME = 8000;

export function AlertWatch() {
  const [alarms, setAlarms] = useState([]); // phone alerts that are not closed yet, newest first
  const [banner, setBanner] = useState(null);
  const siren = useAudioPlayer(require("../../assets/siren.wav"));
  const ping = useAudioPlayer(require("../../assets/seat.wav"));
  const { setNewAlerts } = useSession();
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
        setNewAlerts(alerts);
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
        <View style={[styles.box, styles.alarm, { top: top + 8 }]} accessibilityLiveRegion="assertive">
          <Text style={styles.alarmTitle} accessibilityRole="header">Phone in view, {seatLabel(alarm.seat)}</Text>
          <Text style={styles.alarmText}>
            {alarm.studentName ? `Seat of ${alarm.studentName}. ` : ""}{formatTime(alarm.time)}, {alertDetail(alarm)}.
            Please check, the camera can be wrong.
            {alarms.length > 1 ? ` ${alarms.length - 1} more in the list of alerts.` : ""}
          </Text>
          <View style={styles.buttons}>
            <Pressable accessibilityRole="button" onPress={() => open(alarm)} style={[styles.button, styles.look]}>
              <Text style={[styles.buttonText, { color: colors.bad }]}>Look at the picture</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setAlarms([])} style={styles.button}>
              <Text style={styles.buttonText}>Stop the alarm</Text>
            </Pressable>
          </View>
        </View>
      )}
      {banner && !ringing && (
        <Pressable
          accessibilityRole="button" accessibilityLiveRegion="polite"
          style={[styles.box, styles.banner, { top: top + 8 }]} onPress={() => open(banner)}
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
  box: {
    position: "absolute", left: 12, right: 12, maxWidth: 536, marginHorizontal: "auto", padding: 14, borderRadius: 12,
    boxShadow: "0 6px 20px rgba(20, 32, 28, 0.3)",
  },
  alarm: { backgroundColor: colors.bad, gap: 6 },
  alarmTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 25, color: "#fff" },
  alarmText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: "#fff" },
  buttons: { flexDirection: "row", gap: 8, marginTop: 6 },
  button: {
    flexGrow: 1, minHeight: 48, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: "#fff",
    alignItems: "center", justifyContent: "center",
  },
  look: { backgroundColor: "#fff" },
  buttonText: { fontFamily: fonts.strong, fontSize: 15, color: "#fff" },
  banner: { backgroundColor: colors.warnSoft, borderWidth: 1, borderColor: colors.chartSeat },
  bannerTitle: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 22, color: colors.warn },
  bannerText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: 2 },
});
