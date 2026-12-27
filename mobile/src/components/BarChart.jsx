// A simple bar chart made of boxes, no chart library.
// rows: [{ label: "Midterm", phone: 2, seat: 4 }, ...]
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, Heading, Small, colors, fonts } from "./ui";

const SERIES = [
  { key: "phone", name: "Phone in view", color: colors.chartPhone },
  { key: "seat", name: "Seat left", color: colors.chartSeat },
];
const total = (row) => row.phone + row.seat;

export default function BarChart({ title, note, rows, split = true }) {
  const max = Math.max(1, ...rows.map(total));
  return (
    <Card>
      <Heading>{title}</Heading>
      {note && <Small>{note}</Small>}
      {rows.length === 0 && <Body>No alerts yet.</Body>}
      {split && rows.length > 0 && (
        <View style={styles.legend}>
          {SERIES.map((s) => (
            <View key={s.key} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: s.color }]} />
              <Small>{s.name}</Small>
            </View>
          ))}
        </View>
      )}
      {rows.map((row, i) => (
        <View key={`${row.label}-${i}`} accessible accessibilityLabel={`${row.label}: ${row.phone} phone in view, ${row.seat} seat left`}>
          <View style={styles.head}>
            <Text style={styles.label}>{row.label}</Text>
            {/* The numbers are written out, because a phone has no mouse to point at a bar. */}
            <Small>{split && total(row) > 0 ? `${row.phone} phone, ${row.seat} seat` : total(row)}</Small>
          </View>
          <View style={styles.track}>
            {/* The length of each part is its share of the biggest bar. */}
            {SERIES.filter((s) => row[s.key] > 0).map((s, n, shown) => (
              <View
                key={s.key}
                style={[
                  { width: `${(row[s.key] / max) * 98}%`, backgroundColor: s.color },
                  n === shown.length - 1 && styles.end,
                ]}
              />
            ))}
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  head: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  label: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  track: { flexDirection: "row", gap: 2, height: 16, marginTop: 4, borderLeftWidth: 1, borderLeftColor: colors.outline },
  end: { borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
