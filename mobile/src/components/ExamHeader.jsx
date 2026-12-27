// The top of the camera screens: what this is, and for which exam.
import { Stack } from "expo-router";
import { Text, View } from "react-native";
import { colors, fonts } from "./theme";

export function ExamHeader({ title, exam }) {
  return (
    <Stack.Screen
      options={{
        headerTitle: () => (
          <View>
            <Text style={{ fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, color: colors.ink }}>{title}</Text>
            <Text numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 18, color: colors.soft }}>
              {exam.course}, {exam.hall}
            </Text>
          </View>
        ),
      }}
    />
  );
}
