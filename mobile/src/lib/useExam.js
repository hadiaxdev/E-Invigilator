import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { api } from "./api";
import { useSession } from "./session";
import { useLoad } from "./useLoad";

// The exam of this screen. Its id is in the address: /exam/<examId>/...
export function useExam() {
  const { examId } = useLocalSearchParams();
  const { setLastExam } = useSession();
  useEffect(() => setLastExam(examId), [examId]);
  const { data, error, reload } = useLoad(api.exams, 10);
  const exam = data?.find((e) => e.id === examId) ?? null;
  return { examId, exam, reload, error: error ?? (data && !exam ? "This exam was not found." : null) };
}
