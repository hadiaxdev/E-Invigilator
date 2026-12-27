// The frame around every screen. Without a login only the login screen exists.
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { MenuButton, SideBar } from "../components/SideBar";
import { TabBar } from "../components/TabBar";
import { colors, fonts } from "../components/theme";
import { Loading } from "../components/ui";
import { AlertWatch } from "../lib/alertWatch";
import { SessionProvider, useSession } from "../lib/session";

function Screens() {
  const { ready, user, isAdmin } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const menu = () => <MenuButton onPress={() => setMenuOpen(true)} />;
  const [fontsReady, fontError] = useFonts({
    [fonts.heading]: require("../../assets/fonts/PlusJakartaSans_700Bold.ttf"),
    [fonts.body]: require("../../assets/fonts/Lato_400Regular.ttf"),
    [fonts.strong]: require("../../assets/fonts/Lato_700Bold.ttf"),
    [fonts.mono]: require("../../assets/fonts/SplineSansMono_500Medium.ttf"),
  });
  if (!ready || (!fontsReady && !fontError)) return <Loading />;

  // The invigilator changes screens with the tabs at the bottom, so these have no arrow and do not slide.
  const tab = isAdmin ? {} : { headerBackVisible: false, headerLeft: () => null, animation: "none" };
  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <StatusBar style={menuOpen ? "light" : "dark"} />
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.paper }, headerTintColor: colors.ink,
            headerTitleStyle: { fontFamily: fonts.heading, fontSize: 18 },
            headerBackButtonDisplayMode: "minimal", contentStyle: { backgroundColor: colors.page },
          }}
        >
          <Stack.Protected guard={!user}>
            <Stack.Screen name="login" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected guard={Boolean(user)}>
            <Stack.Screen name="index" options={{ title: isAdmin ? "Overview" : "My exams", headerLeft: isAdmin ? menu : undefined }} />
            <Stack.Screen name="exam/[examId]/index" options={{ title: "Exam" }} />
            <Stack.Screen name="exam/[examId]/consent" options={{ title: "Before the camera" }} />
            <Stack.Screen name="exam/[examId]/door" options={{ title: "Door check", ...tab }} />
            <Stack.Screen name="exam/[examId]/hall" options={{ title: "Live hall", ...tab }} />
            <Stack.Screen name="exam/[examId]/alerts" options={{ title: "Alerts" }} />
            <Stack.Screen name="door" options={{ title: "Door check", ...tab }} />
            <Stack.Screen name="hall" options={{ title: "Live hall", ...tab }} />
            <Stack.Screen name="alerts" options={{ title: "Alerts", ...tab }} />
            <Stack.Screen name="alert/[alertId]" options={{ title: "Alert" }} />
          </Stack.Protected>
          <Stack.Protected guard={isAdmin}>
            <Stack.Screen name="admin/exams" options={{ title: "Exams", headerLeft: menu }} />
            <Stack.Screen name="admin/students" options={{ title: "Students", headerLeft: menu }} />
            <Stack.Screen name="admin/student" options={{ title: "Student" }} />
            <Stack.Screen name="admin/face" options={{ title: "Register the face" }} />
            <Stack.Screen name="admin/exam" options={{ title: "Plan an exam" }} />
            <Stack.Screen name="admin/invigilators" options={{ title: "Invigilators", headerLeft: menu }} />
            <Stack.Screen name="admin/invigilator" options={{ title: "New invigilator" }} />
            <Stack.Screen name="admin/records" options={{ title: "Records", headerLeft: menu }} />
            <Stack.Screen name="admin/charts" options={{ title: "Charts", headerLeft: menu }} />
          </Stack.Protected>
        </Stack>
      </View>
      {user && !isAdmin && <TabBar />}
      {isAdmin && <SideBar open={menuOpen} onClose={closeMenu} />}
      {user && <AlertWatch key={user.id} />}
    </View>
  );
}

export default function Layout() {
  return <SessionProvider><Screens /></SessionProvider>;
}
