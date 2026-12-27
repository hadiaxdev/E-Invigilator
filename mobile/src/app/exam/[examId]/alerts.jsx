// The alerts of one exam.
import { useLocalSearchParams } from "expo-router";
import AlertList from "../../../components/AlertList";
import { api } from "../../../lib/api";

export default function ExamAlerts() {
  const { examId } = useLocalSearchParams();
  return <AlertList load={() => api.alerts(examId)} />;
}
