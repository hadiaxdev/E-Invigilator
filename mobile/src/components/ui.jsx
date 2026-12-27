// The building blocks of every screen.
import { useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "./theme";

export { colors, fonts };

export function Screen({ children }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, { paddingBottom: bottom + 24 }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  );
}

export const Title = ({ children }) => <Text style={styles.title} accessibilityRole="header">{children}</Text>;
export const Heading = ({ children }) => <Text style={styles.heading} accessibilityRole="header">{children}</Text>;
export const Body = ({ children, style }) => <Text style={[styles.body, style]}>{children}</Text>;
export const Small = ({ children, style }) => <Text style={[styles.small, style]}>{children}</Text>;
export const Card = ({ children, style }) => <View style={[styles.card, style]}>{children}</View>;

// kind: "main" (green), "danger" (red) or nothing (grey)
export function Button({ title, onPress, kind, busy, disabled, style }) {
  const filled = kind === "main" || kind === "danger";
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(busy) }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, filled && { backgroundColor: kind === "main" ? colors.primary : colors.bad, borderColor: "transparent" },
        (pressed || off) && { opacity: 0.6 }, style,
      ]}
    >
      {busy
        ? <ActivityIndicator color={filled ? "#fff" : colors.primary} />
        : <Text style={[styles.buttonText, filled && { color: "#fff" }]}>{title}</Text>}
    </Pressable>
  );
}

// A line in a list that opens something.
export function Row({ title, detail, right, onPress, disabled }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: "#f4f1ec" }, disabled && { opacity: 0.5 }]}
    >
      <View style={styles.grow}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Small>{detail}</Small> : null}
      </View>
      {right}
    </Pressable>
  );
}

// tone: "good" (green), "warn" (amber), "bad" (red) or nothing (grey)
const TONES = {
  good: { color: colors.good, backgroundColor: colors.goodSoft },
  warn: { color: colors.warn, backgroundColor: colors.warnSoft },
  bad: { color: colors.bad, backgroundColor: colors.badSoft },
};
export const Tag = ({ text, tone }) => <Text style={[styles.tag, TONES[tone]]}>{text}</Text>;
export const Mono = ({ children, style }) => <Text style={[styles.mono, style]}>{children}</Text>;

export const Field = ({ label, ...input }) => (
  <View>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor="#707974" style={styles.input} {...input} />
  </View>
);

// One of a few choices. options: { value: "label" }
export function Choice({ options, value, onChange }) {
  return (
    <View style={styles.choice}>
      {Object.entries(options).map(([key, label]) => (
        <Pressable
          key={key}
          accessibilityRole="radio"
          accessibilityState={{ checked: key === value }}
          onPress={() => onChange(key)}
          style={[styles.option, key === value && { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.optionText, key === value && { color: "#fff" }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// A number with - and +
export function Stepper({ label, value, onChange, min, max, step = 1 }) {
  const set = (n) => onChange(Math.min(max, Math.max(min, n)));
  return (
    <View style={styles.stepper}>
      <Body style={styles.grow}>{label}</Body>
      <Button title="−" onPress={() => set(value - step)} disabled={value <= min} style={styles.stepButton} />
      <Text style={styles.stepValue}>{value}</Text>
      <Button title="+" onPress={() => set(value + step)} disabled={value >= max} style={styles.stepButton} />
    </View>
  );
}

export function Checkbox({ checked, onChange, children, style }) {
  return (
    <Pressable
      accessibilityRole="checkbox" accessibilityState={{ checked }}
      onPress={() => onChange(!checked)} style={[styles.check, style]}
    >
      <View style={[styles.box, checked && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {checked && <Text style={styles.tick}>✓</Text>}
      </View>
      <View style={styles.grow}>{typeof children === "string" ? <Body>{children}</Body> : children}</View>
    </Pressable>
  );
}

// Opens a list to choose from. options: [{ value, label }]
export function Select({ label, value, options, onChange, placeholder = "Choose…" }) {
  const [open, setOpen] = useState(false);
  const { bottom } = useSafeAreaInsets();
  const at = options.findIndex((option) => option.value === value);
  const shown = options[at]?.label ?? placeholder;
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${label}: ${shown}`}
        onPress={() => setOpen(true)} style={[styles.input, styles.select]}
      >
        <Text style={styles.selectText} numberOfLines={1}>{shown}</Text>
        <Text style={{ color: colors.soft }}>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.sheetShade}>
          <Pressable accessibilityLabel="Close the list" style={styles.grow} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: bottom + 8 }]} accessibilityViewIsModal>
            <View style={styles.sheetTitle}><Heading>{label}</Heading></View>
            <FlatList
              data={options}
              keyExtractor={(option) => option.value}
              initialScrollIndex={Math.max(0, at - 2)}
              getItemLayout={(_, index) => ({ length: OPTION, offset: OPTION * index, index })}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button" accessibilityState={{ selected: item.value === value }}
                  onPress={() => { onChange(item.value); setOpen(false); }}
                  style={[styles.sheetOption, item.value === value && { backgroundColor: colors.goodSoft }]}
                >
                  <Text style={styles.selectText} numberOfLines={1}>{item.label}</Text>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export const ErrorText = ({ children }) =>
  children ? <Text accessibilityRole="alert" style={styles.error}>{children}</Text> : null;

export const Loading = () => <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />;

// A question on top of the screen.
export const Dialog = ({ open, title, onClose, children }) => (
  <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.shade}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <Heading>{title}</Heading>
        {children}
      </View>
    </View>
  </Modal>
);

const OPTION = 52; // height of one line in a list to choose from

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  content: { padding: 16, gap: 14, width: "100%", maxWidth: 560, alignSelf: "center" },
  title: { fontSize: 24, lineHeight: 31, fontFamily: fonts.heading, color: colors.ink, letterSpacing: -0.3 },
  heading: { fontSize: 17, lineHeight: 24, fontFamily: fonts.heading, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.soft },
  mono: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: colors.soft },
  card: { backgroundColor: colors.paper, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  button: {
    minHeight: 48, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.muted, borderWidth: 1, borderColor: colors.line,
  },
  buttonText: { fontSize: 16, fontFamily: fonts.strong, color: colors.ink, textAlign: "center" },
  row: {
    flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, padding: 14,
    backgroundColor: colors.paper, borderRadius: 12, borderWidth: 1, borderColor: colors.line,
  },
  rowTitle: { fontSize: 16, lineHeight: 22, fontFamily: fonts.heading, color: colors.ink },
  grow: { flex: 1 },
  tag: {
    fontFamily: fonts.strong, fontSize: 13, lineHeight: 18, color: colors.ink, backgroundColor: colors.pressed,
    borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, overflow: "hidden",
  },
  label: { fontFamily: fonts.strong, fontSize: 14, color: colors.ink, marginBottom: 5 },
  input: {
    minHeight: 48, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 16, color: colors.ink,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line, borderRadius: 8,
  },
  check: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48 },
  box: {
    width: 28, height: 28, borderRadius: 6, borderWidth: 2, borderColor: colors.outline,
    backgroundColor: colors.paper, alignItems: "center", justifyContent: "center",
  },
  tick: { color: "#fff", fontSize: 18, fontFamily: fonts.strong, lineHeight: 22 },
  select: { flexDirection: "row", alignItems: "center", gap: 8 },
  selectText: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  sheetShade: { flex: 1, backgroundColor: "rgba(20, 32, 28, 0.6)" },
  sheet: {
    width: "100%", maxWidth: 560, maxHeight: "70%", alignSelf: "center",
    backgroundColor: colors.paper, borderTopLeftRadius: 14, borderTopRightRadius: 14, overflow: "hidden",
  },
  sheetTitle: { padding: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  sheetOption: { height: OPTION, paddingHorizontal: 16, flexDirection: "row", alignItems: "center" },
  choice: { flexDirection: "row", backgroundColor: colors.muted, borderRadius: 8, padding: 4, borderWidth: 1, borderColor: colors.line },
  option: { flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 6, paddingHorizontal: 4 },
  optionText: { fontSize: 14, fontFamily: fonts.strong, color: colors.ink, textAlign: "center" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepButton: { width: 48, paddingHorizontal: 0 },
  stepValue: { minWidth: 38, textAlign: "center", fontSize: 18, fontFamily: fonts.mono, color: colors.ink },
  error: { padding: 12, borderRadius: 8, backgroundColor: colors.badSoft, color: "#7a0f0f", fontFamily: fonts.body, fontSize: 15, lineHeight: 21, overflow: "hidden" },
  shade: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "rgba(20, 32, 28, 0.6)" },
  dialog: { width: "100%", maxWidth: 440, alignSelf: "center", padding: 20, gap: 14, borderRadius: 12, backgroundColor: colors.paper },
});
