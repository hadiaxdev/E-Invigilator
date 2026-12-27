// The exams: running, coming up, and past sessions.
// An invigilator sees only their own. An admin sees all, and the menu for the admin work.
import { Stack, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Button, ErrorText, Heading, Loading, Row, Screen, Small, Tag, Title, colors } from "../components/ui";
import { api } from "../lib/api";
import { EXAM_STATUS, countStudents, duration, examLabel, formatDate, formatTime } from "../lib/format";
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
            + `${exam.hall}, ${countStudents(exam)}`}
          right={exam.status === "running" && <Tag text={EXAM_STATUS.running} color={colors.green} />}
          onPress={() => router.push(`/exam/${exam.id}`)}
        />
      ))}
    </View>
  );
}

const MENU = [
  ["Students", "/admin/students"], ["Invigilators", "/admin/invigilators"],
  ["Alerts", "/admin/records?show=alerts"], ["Entry records", "/admin/records?show=entries"],
  ["Charts", "/admin/charts"], ["New exam", "/admin/exam"],
];

function AdminMenu() {
  const router = useRouter();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {MENU.map(([title, address]) => (
        <Button key={title} title={title} onPress={() => router.push(address)} style={{ flexGrow: 1, flexBasis: "45%" }} />
      ))}
    </View>
  );
}

export default function Exams() {
  const { user, isAdmin, logout } = useSession();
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
      {isAdmin && <AdminMenu />}
      <ErrorText>{error}</ErrorText>
      {!exams && !error && <Loading />}
      {exams?.length === 0 && (
        <Small>{isAdmin ? "No exams yet. Add students first, then make an exam." : "You have no exams yet. The admin adds them."}</Small>
      )}
      <Group title="Now" exams={having("running")} />
      {/* The backend sends the latest exam first. Here the next one is on top. */}
      <Group title="Coming up" exams={having("scheduled").reverse()} />
      <Group title="Past sessions" exams={having("finished")} />
    </Screen>
  );
}
