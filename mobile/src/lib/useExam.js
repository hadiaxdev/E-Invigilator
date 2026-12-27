import { useLocalSearchParams } from "expo-router";
import { api } from "./api";
import { useLoad } from "./useLoad";

// The exam of this screen. Its id is in the address: /exam/<examId>/...
export function useExam() {
  const { examId } = useLocalSearchParams();
  const { data, error, reload } = useLoad(api.exams, 10);
  const exam = data?.find((e) => e.id === examId) ?? null;
  return { examId, exam, reload, error: error ?? (data && !exam ? "This exam was not found." : null) };
}
