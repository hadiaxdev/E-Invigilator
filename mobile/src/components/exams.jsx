// The list of exams. Used by the invigilator, the admin and the overview.
import { useRouter } from "expo-router";
import { View } from "react-native";
import { EXAM_STATUS, countStudents, duration, examLabel, formatDate, formatTime } from "../lib/format";
import { ErrorText, Heading, Loading, Row, Small, Tag, colors } from "./ui";

const length = (exam) => new Date(exam.endsAt) - new Date(exam.startsAt);

export function ExamGroup({ title, exams }) {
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

// exams: null while they are loading. empty: the text when there are none.
export function ExamList({ exams, error, empty }) {
  const having = (status) => (exams ?? []).filter((exam) => exam.status === status);
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {!exams && !error && <Loading />}
      {exams?.length === 0 && <Small>{empty}</Small>}
      <ExamGroup title="Now" exams={having("running")} />
      {/* The backend sends the latest exam first. Here the next one is on top. */}
      <ExamGroup title="Coming up" exams={having("scheduled").reverse()} />
      <ExamGroup title="Past sessions" exams={having("finished")} />
    </>
  );
}
