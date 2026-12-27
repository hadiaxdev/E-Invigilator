// The menu of the admin. It slides in from the left, over every screen.
import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../lib/session";
import { colors, fonts } from "./theme";

const WIDTH = 290;
const SECTIONS = [
  ["Overview", "/", require("../../assets/icons/overview.png")],
  ["Alerts", "/admin/records?show=alerts", require("../../assets/icons/alerts.png")],
  ["Exams", "/admin/exams", require("../../assets/icons/exams.png")],
  ["Entry records", "/admin/records?show=entries", require("../../assets/icons/entries.png")],
  ["Students", "/admin/students", require("../../assets/icons/students.png")],
  ["Charts", "/admin/charts", require("../../assets/icons/charts.png")],
  ["Invigilators", "/admin/invigilators", require("../../assets/icons/invigilators.png")],
];

// The pictures are white. tintColor gives them the colour of the text.
export const Icon = ({ source, color = colors.onPrimary }) => (
  <Image source={source} tintColor={color} style={styles.icon} accessible={false} />
);

// Three lines, the button that opens the menu.
export const MenuButton = ({ onPress }) => (
  <Pressable accessibilityRole="button" accessibilityLabel="Open the menu" onPress={onPress} hitSlop={8} style={styles.menuButton}>
    {[0, 1, 2].map((line) => <View key={line} style={styles.menuLine} />)}
  </Pressable>
);

export function SideBar({ open, onClose }) {
  const { user, logout, newAlerts } = useSession();
  const router = useRouter();
  const path = usePathname();
  const { show } = useGlobalSearchParams();
  const { top, bottom } = useSafeAreaInsets();
  const [visible, setVisible] = useState(open); // stays true until it has moved out
  const place = useRef(new Animated.Value(0)).current; // 0 = outside, 1 = open

  useEffect(() => {
    if (open) setVisible(true);
    Animated.timing(place, { toValue: open ? 1 : 0, duration: 200, useNativeDriver: Platform.OS !== "web" })
      .start(({ finished }) => { if (finished && !open) setVisible(false); });
  }, [open, place]);

  // The back button of Android closes the menu first.
  useEffect(() => {
    if (!open) return undefined;
    const back = BackHandler.addEventListener("hardwareBackPress", () => { onClose(); return true; });
    return () => back.remove();
  }, [open, onClose]);

  if (!visible) return null;

  const here = path === "/admin/records" ? `${path}?show=${show === "entries" ? "entries" : "alerts"}` : path;

  function go(address) {
    onClose();
    if (address === here) return;
    if (address === "/") router.dismissTo("/");
    else if (path === "/") router.push(address);
    else router.replace(address); // so "back" always leads to the overview
  }

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, { opacity: place }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close the menu" style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[styles.bar, { paddingTop: top + 22, paddingBottom: bottom + 16 }, {
          transform: [{ translateX: place.interpolate({ inputRange: [0, 1], outputRange: [-WIDTH, 0] }) }],
        }]}
      >
        <Text style={styles.brand}>E-Invigilator</Text>
        <ScrollView>
          {SECTIONS.map(([title, address, icon]) => {
            const active = address === here;
            return (
              <Pressable
                key={title} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => go(address)}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.primarySoft }, active && { backgroundColor: colors.onPrimary }]}
              >
                <Icon source={icon} color={active ? colors.primary : colors.onPrimary} />
                <Text style={[styles.itemText, active && { color: colors.primary, fontFamily: fonts.strong }]}>{title}</Text>
                {title === "Alerts" && newAlerts.length > 0 && <Text style={styles.count}>{newAlerts.length}</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.account}>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.role}>Admin</Text>
          <Pressable accessibilityRole="button" onPress={() => { onClose(); logout(); }} style={styles.logout}>
            <Icon source={require("../../assets/icons/logout.png")} />
            <Text style={styles.itemText}>Log out</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  menuButton: { width: 44, height: 44, justifyContent: "center", alignItems: "center", gap: 5 },
  menuLine: { width: 22, height: 2, borderRadius: 1, backgroundColor: colors.ink },
  shade: { backgroundColor: "rgba(16, 32, 27, 0.6)" },
  bar: { position: "absolute", top: 0, bottom: 0, left: 0, width: WIDTH, paddingHorizontal: 12, backgroundColor: colors.primary },
  brand: { paddingHorizontal: 12, paddingBottom: 20, fontSize: 21, fontFamily: fonts.heading, color: "#fff" },
  icon: { width: 24, height: 24 },
  item: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 48, paddingHorizontal: 12, borderRadius: 6 },
  itemText: { flex: 1, fontFamily: fonts.body, fontSize: 17, color: colors.onPrimary },
  count: {
    minWidth: 26, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, overflow: "hidden", textAlign: "center",
    fontSize: 14, fontFamily: fonts.strong, backgroundColor: colors.rustSoft, color: colors.rust,
  },
  account: { paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.primarySoft },
  name: { paddingHorizontal: 12, fontSize: 16, fontFamily: fonts.strong, color: "#fff" },
  role: { paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 14, color: colors.mint },
  logout: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 48, paddingHorizontal: 12, marginTop: 4 },
});
