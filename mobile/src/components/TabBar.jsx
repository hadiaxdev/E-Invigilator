// The four tabs of the invigilator, at the bottom of every screen.
import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import { Icon } from "./SideBar";
import { colors, fonts } from "./theme";

const TABS = [
  ["Exams", "/", require("../../assets/icons/exams.png")],
  ["Door", "/door", require("../../assets/icons/entries.png")],
  ["Live hall", "/hall", require("../../assets/icons/hall.png")],
  ["Alerts", "/alerts", require("../../assets/icons/alerts.png")],
];

// /exam/123/door -> "/door", /exam/123 -> "/"
function tabOf(path, next) {
  if (path.endsWith("/consent")) return next === "hall" ? "/hall" : "/door";
  if (path.startsWith("/alert")) return "/alerts";
  return TABS.find(([, address]) => address !== "/" && path.endsWith(address))?.[1] ?? "/";
}

export function TabBar() {
  const path = usePathname();
  const { next } = useGlobalSearchParams();
  const { newAlerts } = useSession();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const here = tabOf(path, next);

  function go(address) {
    if (address === path) return;
    if (address === here && address !== "/" && address !== "/alerts") return; // this camera is already open
    if (path === "/") router.push(address);
    else router.dismissTo(address); // so "back" leads to the exams
  }

  return (
    <View style={[styles.bar, { paddingBottom: bottom + 6 }]} accessibilityRole="tablist">
      {TABS.map(([title, address, icon]) => {
        const active = address === here;
        const count = address === "/alerts" ? newAlerts.length : 0;
        return (
          <Pressable
            key={address} accessibilityRole="tab" accessibilityState={{ selected: active }}
            accessibilityLabel={count ? `${title}, ${count} to review` : title}
            onPress={() => go(address)} style={[styles.tab, active && { backgroundColor: colors.pressed }]}
          >
            <Icon source={icon} color={active ? colors.primary : colors.soft} />
            <Text style={[styles.text, active && { color: colors.primary, fontFamily: fonts.strong }]}>{title}</Text>
            {count > 0 && <Text style={styles.count}>{count}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row", gap: 4, paddingTop: 6, paddingHorizontal: 8,
    backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.line,
  },
  tab: { flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: 10 },
  text: { fontFamily: fonts.body, fontSize: 13, color: colors.soft },
  count: {
    position: "absolute", top: 3, left: "56%", minWidth: 20, paddingHorizontal: 5, borderRadius: 10, overflow: "hidden",
    textAlign: "center", fontFamily: fonts.strong, fontSize: 12, lineHeight: 20, backgroundColor: colors.bad, color: "#fff",
  },
});
