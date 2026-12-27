// The frame around every screen. Without a login only the login screen exists.
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Loading, colors } from "../components/ui";
import { AlertWatch } from "../lib/alertWatch";
import { SessionProvider, useSession } from "../lib/session";

function Screens() {
  const { ready, user } = useSession();
  if (!ready) return <Loading />;
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.board }, headerTintColor: colors.chalk,
          headerBackButtonDisplayMode: "minimal", contentStyle: { backgroundColor: colors.page },
        }}
      >
        <Stack.Protected guard={!user}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(user)}>
          <Stack.Screen name="index" options={{ title: "My exams" }} />
          <Stack.Screen name="exam/[examId]/index" options={{ title: "Exam" }} />
          <Stack.Screen name="exam/[examId]/consent" options={{ title: "Before the camera" }} />
          <Stack.Screen name="exam/[examId]/door" options={{ title: "Check at the door" }} />
          <Stack.Screen name="exam/[examId]/hall" options={{ title: "Hall camera" }} />
          <Stack.Screen name="exam/[examId]/alerts" options={{ title: "Alerts" }} />
          <Stack.Screen name="alert/[alertId]" options={{ title: "Alert" }} />
        </Stack.Protected>
      </Stack>
      {user && <AlertWatch key={user.id} />}
    </>
  );
}

export default function Layout() {
  return <SessionProvider><Screens /></SessionProvider>;
}
