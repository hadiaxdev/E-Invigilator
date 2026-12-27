// Shown before a camera is used for the first time in an exam.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, Heading, Screen, Title, colors } from "../../../components/ui";
import { useSession } from "../../../lib/session";

const FACTS = [
  ["At the door", "One photo of each student is compared with the exam list. The photo is not saved."],
  ["In the hall", "The camera looks for phones and empty seats. The video is not recorded."],
  ["Alerts", "Each alert keeps one small picture for the review. It is deleted after some time, normally 30 days."],
  ["Decisions", "The camera can be wrong. It only points to a moment. You decide what it means."],
];

export default function Consent() {
  const { examId, next } = useLocalSearchParams();
  const { giveConsent } = useSession();
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);

  return (
    <Screen>
      <Title>Tell the students first</Title>
      <Card>
        {FACTS.map(([title, text]) => (
          <View key={title}>
            <Heading>{title}</Heading>
            <Body>{text}</Body>
          </View>
        ))}
      </Card>
      <Pressable
        accessibilityRole="checkbox" accessibilityState={{ checked: agreed }}
        onPress={() => setAgreed(!agreed)} style={styles.check}
      >
        <View style={[styles.box, agreed && { backgroundColor: colors.green, borderColor: colors.green }]}>
          {agreed && <Text style={styles.tick}>✓</Text>}
        </View>
        <Body style={{ flex: 1 }}>The students know about the camera and agree. A student who does not agree is checked by hand.</Body>
      </Pressable>
      <Button
        title="Continue to the camera" kind="main" disabled={!agreed}
        onPress={() => {
          giveConsent(examId);
          router.replace(`/exam/${examId}/${next === "hall" ? "hall" : "door"}`);
        }}
      />
      <Button title="Back" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 6 },
  box: {
    width: 28, height: 28, borderRadius: 6, borderWidth: 2, borderColor: "#8b9a92",
    backgroundColor: colors.paper, alignItems: "center", justifyContent: "center",
  },
  tick: { color: "#fff", fontSize: 18, fontWeight: "700", lineHeight: 22 },
});
