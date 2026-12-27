import { useRouter } from "expo-router";
import { ExamList } from "../../components/exams";
import { Button, Screen } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";

export default function Exams() {
  const { data: exams, error } = useLoad(api.exams, 10);
  const router = useRouter();
  return (
    <Screen>
      <Button title="New exam" kind="main" onPress={() => router.push("/admin/exam")} />
      <ExamList exams={exams} error={error} empty="No exams yet. Add students first, then make an exam." />
    </Screen>
  );
}
