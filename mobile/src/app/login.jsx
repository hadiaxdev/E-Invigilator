import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Button, ErrorText, Field, Screen, Small, colors } from "../components/ui";
import { useSession } from "../lib/session";

export default function Login() {
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [server, setServer] = useState(session.server);
  const [showServer, setShowServer] = useState(!session.server);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await session.login(email, password, server);
    } catch (problem) {
      setError(problem.message);
      if (!problem.status) setShowServer(true); // no answer: the address may be wrong
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <StatusBar style="light" />
      <SafeAreaView edges={["top"]} style={styles.board}>
        <Text style={styles.name} accessibilityRole="header">E-Invigilator</Text>
        <Text style={styles.line}>For the invigilator in the exam hall</Text>
      </SafeAreaView>
      <Screen>
        <Field
          label="Email" value={email} onChangeText={setEmail}
          autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address"
        />
        <Field
          label="Password" value={password} onChangeText={setPassword}
          secureTextEntry autoCapitalize="none" autoComplete="current-password" onSubmitEditing={submit}
        />
        {showServer && (
          <>
            <Field
              label="Server address" value={server} onChangeText={setServer} placeholder="http://192.168.1.10:5000"
              autoCapitalize="none" autoCorrect={false} keyboardType="url"
            />
            <Small>The laptop where the backend runs. Phone and laptop must be in the same Wi-Fi.</Small>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <Button title="Log in" kind="main" busy={busy} disabled={!email.trim() || !password} onPress={submit} />
        {!showServer && <Button title="Change the server address" onPress={() => setShowServer(true)} />}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { backgroundColor: colors.board, paddingHorizontal: 20, paddingBottom: 26 },
  name: { marginTop: 36, fontSize: 32, fontWeight: "600", letterSpacing: -0.5, color: colors.chalk },
  line: { marginTop: 4, fontSize: 16, color: "#c3d3cb" },
});
