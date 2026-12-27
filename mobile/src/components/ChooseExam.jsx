// The tabs "Door" and "Live hall" need an exam. With one possible exam it opens at once, otherwise there is a list.
import { Redirect, useRouter } from "expo-router";
import { api } from "../lib/api";
import { examLabel, formatDate, formatTime } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";
import { Body, Button, Card, ErrorText, Heading, Loading, Screen, Small } from "./ui";

// place: "door" or "hall"
export default function ChooseExam({ place }) {
  const { data, error } = useLoad(api.exams, 10);
  const { lastExam } = useSession();
  const router = useRouter();
  if (!data) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;

  const running = data.filter((exam) => exam.status === "running");
  // The door is open before the start too, the hall camera is not.
  const possible = place === "door" ? [...running, ...data.filter((exam) => exam.status === "scheduled").reverse()] : running;
  const only = possible.find((exam) => exam.id === lastExam)
    ?? (running.length === 1 ? running[0] : possible.length === 1 ? possible[0] : null);
  if (only) return <Redirect href={`/exam/${only.id}/${place}`} />;

  if (!possible.length) {
    return (
      <Screen>
        <Card>
          <Heading>{place === "hall" ? "No exam is running" : "No exam is open"}</Heading>
          <Body>{place === "hall" ? "Start an exam first. Then the hall camera can be opened here." : "The admin plans the exams. Then students can be checked here."}</Body>
          <Button title="Show my exams" kind="main" onPress={() => router.dismissTo("/")} />
        </Card>
      </Screen>
    );
  }
  return (
    <Screen>
      <Heading>Which exam?</Heading>
      {possible.map((exam) => (
        <Card key={exam.id}>
          <Heading>{examLabel(exam)}</Heading>
          <Small>{exam.hall}, {formatDate(exam.startsAt)}, {formatTime(exam.startsAt)}</Small>
          <Button title="Open" onPress={() => router.replace(`/exam/${exam.id}/${place}`)} />
        </Card>
      ))}
    </Screen>
  );
}
