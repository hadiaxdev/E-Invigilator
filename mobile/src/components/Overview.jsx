// The first screen of the admin: what needs attention now. The numbers are the same as in the dashboard.
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import { ExamGroup } from "./exams";
import { ErrorText, Loading, Screen, Small, colors } from "./ui";

// mark: the colour at the side when the number is not 0 and somebody has to do something
function Tile({ label, number, address, mark }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${label}: ${number}`} onPress={() => router.push(address)}
      style={({ pressed }) => [
        styles.tile, mark && number > 0 && { borderLeftColor: mark }, pressed && { backgroundColor: "#ebf0eb" },
      ]}
    >
      <Text style={styles.number}>{number}</Text>
      <Small>{label}</Small>
    </Pressable>
  );
}

export default function Overview() {
  const { data, error } = useLoad(() => Promise.all([api.exams(), api.allAlerts(), api.allEntries()]), 10);
  if (!data) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;

  const [exams, alerts, entries] = data;
  const running = exams.filter((exam) => exam.status === "running");
  const next = exams.filter((exam) => exam.status === "scheduled").reverse(); // the soonest first
  const having = (status) => alerts.filter((alert) => alert.status === status).length;

  return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      <View style={styles.tiles}>
        <Tile label="Alerts to review" number={having("new")} address="/admin/records?show=alerts&only=new" mark={colors.phone} />
        <Tile label="Need follow-up" number={having("follow_up")} address="/admin/records?show=alerts&only=follow_up" mark={colors.phone} />
        <Tile label="Exams running now" number={running.length} address="/admin/exams" />
        <Tile
          label="Not allowed at entry" number={entries.filter((entry) => !entry.allowed).length}
          address="/admin/records?show=entries&only=stopped"
        />
      </View>
      <ExamGroup title="Running now" exams={running} />
      <ExamGroup title="Coming up" exams={next.slice(0, 5)} />
      {running.length + next.length === 0 && <Small>No exam is running or planned.</Small>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    flexGrow: 1, flexBasis: "45%", minHeight: 92, padding: 14, justifyContent: "center",
    backgroundColor: colors.paper, borderRadius: 8, borderLeftWidth: 5, borderLeftColor: colors.paper,
  },
  number: { fontSize: 32, lineHeight: 38, fontWeight: "600", color: colors.ink, fontVariant: ["tabular-nums"] },
});
