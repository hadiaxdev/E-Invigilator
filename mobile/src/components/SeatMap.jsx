// All seats at a glance: green = occupied, amber = empty, red = an alert waits for a review.
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { seatLabel } from "../lib/format";
import { colors, fonts } from "./theme";
import { Card, Heading, Mono, Small } from "./ui";

const LOOK = {
  occupied: { back: colors.goodSoft, line: "#9fd9bd", ink: colors.good },
  empty: { back: colors.warnSoft, line: "#eac08a", ink: colors.warn },
  alert: { back: colors.bad, line: colors.bad, ink: "#ffffff" },
};

// seats: from the AI. alerts: the ones of this exam that wait for a review. names: { seat_1: "Ali" }
export default function SeatMap({ seats, alerts, names }) {
  const router = useRouter();
  return (
    <Card>
      <View style={styles.head}>
        <Heading>Seat map</Heading>
        <Mono>{seats.filter((s) => s.occupied).length} of {seats.length} occupied</Mono>
      </View>
      <View style={styles.map}>
        {seats.map(({ seat, occupied, emptySec }) => {
          const alert = alerts.find((a) => a.seat === seat);
          const { back, line, ink } = LOOK[alert ? "alert" : occupied ? "occupied" : "empty"];
          const state = occupied ? "Occupied" : `Empty ${Math.round(emptySec)} s`;
          const reason = alert && (alert.type === "phone_detected" ? "Phone alert" : "Seat alert");
          return (
            <Pressable
              key={seat} disabled={!alert} accessibilityRole={alert ? "button" : "text"}
              accessibilityLabel={[seatLabel(seat), names[seat], reason, state].filter(Boolean).join(", ")}
              onPress={() => router.push(`/alert/${alert.alertId}`)}
              style={[styles.seat, { backgroundColor: back, borderColor: line }]}
            >
              <Text style={[styles.number, { color: ink }]}>{seatLabel(seat)}</Text>
              {names[seat] && <Text numberOfLines={1} style={[styles.text, { color: ink }]}>{names[seat]}</Text>}
              <Text style={[styles.text, { color: ink }]}>{reason ?? state}</Text>
            </Pressable>
          );
        })}
      </View>
      {alerts.some((a) => seats.some((s) => s.seat === a.seat)) && <Small>Tap a red seat to see the alert.</Small>}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
  map: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  seat: { flexGrow: 1, flexBasis: "30%", minHeight: 74, padding: 8, justifyContent: "center", borderRadius: 8, borderWidth: 1 },
  number: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 21 },
  text: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
});
