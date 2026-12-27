// The first screen after the login: the overview for an admin, the own exams for an invigilator.
import { Stack } from "expo-router";
import { Pressable, Text } from "react-native";
import { ExamList } from "../components/exams";
import Overview from "../components/Overview";
import { Screen, Small, colors, fonts } from "../components/ui";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { useLoad } from "../lib/useLoad";

export default function Home() {
  const { isAdmin } = useSession();
  return isAdmin ? <Overview /> : <MyExams />;
}

function MyExams() {
  const { user, logout } = useSession();
  const { data: exams, error } = useLoad(api.exams, 10);
  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={logout} hitSlop={12} style={{ paddingHorizontal: 12 }}>
              <Text style={{ color: colors.primary, fontFamily: fonts.strong, fontSize: 16 }}>Log out</Text>
            </Pressable>
          ),
        }}
      />
      <ExamList exams={exams} error={error} empty="You have no exams yet. The admin adds them." />
      <Small style={{ textAlign: "center" }}>Logged in as {user?.name}</Small>
    </Screen>
  );
}
