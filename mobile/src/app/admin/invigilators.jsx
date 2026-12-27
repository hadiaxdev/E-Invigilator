import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Body, Button, Card, ErrorText, Loading, Screen, Small } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";

export default function Invigilators() {
  const { data, error, reload } = useLoad(api.users);
  const [busy, setBusy] = useState(null); // id of the account that is changing
  const [problem, setProblem] = useState(null);
  const router = useRouter();
  const invigilators = data?.filter((user) => user.role === "invigilator");

  async function change(user) {
    setBusy(user.id);
    setProblem(null);
    try {
      await api.switchUser(user.id, !user.active);
      await reload();
    } catch (reason) {
      setProblem(reason.message);
    }
    setBusy(null);
  }

  return (
    <Screen>
      <Button title="Add an invigilator" kind="main" onPress={() => router.push("/admin/invigilator")} />
      <ErrorText>{problem ?? error}</ErrorText>
      {!data && !error && <Loading />}
      {invigilators?.length === 0 && <Body>No invigilators yet.</Body>}
      {invigilators?.map((user) => (
        <Card key={user.id} style={styles.line}>
          <View style={{ flex: 1 }}>
            <Body>{user.name}</Body>
            <Small>{user.email}{user.active ? "" : "\nSwitched off, cannot log in"}</Small>
          </View>
          <Button title={user.active ? "Switch off" : "Switch on"} busy={busy === user.id} disabled={busy !== null} onPress={() => change(user)} />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ line: { flexDirection: "row", alignItems: "center" } });
