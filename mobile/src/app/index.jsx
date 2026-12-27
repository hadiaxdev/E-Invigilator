// The exams of this invigilator: running, coming up, and past sessions.
import { Stack, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { ErrorText, Heading, Loading, Row, Screen, Small, Tag, Title, colors } from "../components/ui";
import { api } from "../lib/api";
import { EXAM_STATUS, duration, examLabel, formatDate, formatTime } from "../lib/format";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

const length = (exam) => new Date(exam.endsAt) - new Date(exam.startsAt);

function Group({ title, exams }) {
  const router = useRouter();
  if (!exams.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Heading>{title}</Heading>
      {exams.map((exam) => (
        <Row
          key={exam.id}
          title={examLabel(exam)}
          detail={`${formatDate(exam.startsAt)}, ${formatTime(exam.startsAt)}, ${duration(length(exam))}\n`
            + `${exam.hall}, ${exam.students.length} students`}
          right={exam.status === "running" && <Tag text={EXAM_STATUS.running} color={colors.green} />}
          onPress={() => router.push(`/exam/${exam.id}`)}
        />
      ))}
    </View>
  );
}

export default function Exams() {
  const { user, logout } = useSession();
  const { data: exams, error } = useLoad(api.exams, 10);
  const having = (status) => (exams ?? []).filter((exam) => exam.status === status);

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={logout} hitSlop={12} style={{ paddingHorizontal: 12 }}>
              <Text style={{ color: colors.chalk, fontSize: 16 }}>Log out</Text>
            </Pressable>
          ),
        }}
      />
      <Title>{user?.name}</Title>
      <ErrorText>{error}</ErrorText>
      {!exams && !error && <Loading />}
      {exams?.length === 0 && <Small>You have no exams yet. The admin adds them in the web dashboard.</Small>}
      <Group title="Now" exams={having("running")} />
      {/* The backend sends the latest exam first. Here the next one is on top. */}
      <Group title="Coming up" exams={having("scheduled").reverse()} />
      <Group title="Past sessions" exams={having("finished")} />
    </Screen>
  );
}
