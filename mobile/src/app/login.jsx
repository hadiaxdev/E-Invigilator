import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "../components/SideBar";
import { Button, Card, ErrorText, Field, Heading, Screen, Small, Title, colors } from "../components/ui";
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
    <Screen>
      <SafeAreaView edges={["top"]} style={styles.brand}>
        <View style={styles.logo}><Icon source={require("../../assets/icons/eye.png")} /></View>
        <View style={{ flex: 1 }}>
          <Title>E-Invigilator</Title>
          <Small>A second pair of eyes in the exam hall</Small>
        </View>
      </SafeAreaView>
      <Card style={{ gap: 14 }}>
        <Heading>Log in</Heading>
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
      </Card>
      <Small style={{ textAlign: "center" }}>The camera only points to a moment. You decide what it means.</Small>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 40, marginBottom: 20 },
  logo: { width: 52, height: 52, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
});
