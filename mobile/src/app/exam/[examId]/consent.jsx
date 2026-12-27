// Shown before a camera is used for the first time in an exam.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Body, Button, Card, Checkbox, Heading, Screen, Title } from "../../../components/ui";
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
      <Checkbox checked={agreed} onChange={setAgreed}>
        The students know about the camera and agree. A student who does not agree is checked by hand.
      </Checkbox>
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
