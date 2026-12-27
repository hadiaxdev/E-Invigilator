// Add a student, or change one: /admin/student?studentId=...
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Body, Button, Card, Dialog, ErrorText, Field, Heading, Loading, Screen } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";

export default function StudentPage() {
  const { studentId } = useLocalSearchParams();
  const { data, error } = useLoad(api.students);
  if (!data) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;
  const student = data.find((s) => s.id === studentId);
  if (studentId && !student) return <Screen><ErrorText>This student was not found.</ErrorText></Screen>;
  return <Form student={student} />;
}

function Form({ student }) {
  const router = useRouter();
  const [form, setForm] = useState({
    rollNo: student?.rollNo ?? "", name: student?.name ?? "", section: student?.section ?? "",
  });
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const input = (name) => ({ value: form[name], onChangeText: (text) => setForm({ ...form, [name]: text }) });

  async function run(work) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (reason) {
      setProblem(reason.message);
      setAsking(false);
    }
    setBusy(false);
  }

  const save = () => run(async () => {
    if (student) {
      await api.changeStudent(student.id, form);
      router.back();
    } else {
      const made = await api.addStudent(form);
      router.replace(`/admin/face?studentId=${made.id}`); // the photos come next
    }
  });
  const remove = () => run(async () => {
    await api.deleteStudent(student.id);
    router.back();
  });

  return (
    <Screen>
      <Field label="Roll number" maxLength={50} autoCorrect={false} autoCapitalize="characters" {...input("rollNo")} />
      <Field label="Name" maxLength={80} autoCorrect={false} autoCapitalize="words" {...input("name")} />
      <Field label="Section" maxLength={10} autoCorrect={false} autoCapitalize="characters" {...input("section")} />
      <ErrorText>{problem}</ErrorText>
      <Button
        title={student ? "Save" : "Save and add photos"} kind="main" busy={busy && !asking}
        disabled={!form.rollNo.trim() || !form.name.trim()} onPress={save}
      />
      {student && (
        <>
          <Card>
            <Heading>Face</Heading>
            <Body>{student.faceRegistered ? "The face is registered." : "No face yet, so the check at the door cannot know this student."}</Body>
            <Button
              title={student.faceRegistered ? "Take new photos" : "Add photos"}
              onPress={() => router.push(`/admin/face?studentId=${student.id}`)}
            />
          </Card>
          <Button title="Delete the student" onPress={() => setAsking(true)} />
        </>
      )}
      <Dialog open={asking} title={`Delete ${student?.name}?`} onClose={() => setAsking(false)}>
        <Body>The student and the saved face numbers are removed. This cannot be undone.</Body>
        <Button title="Delete the student" kind="danger" busy={busy} onPress={remove} />
        <Button title="Cancel" disabled={busy} onPress={() => setAsking(false)} />
      </Dialog>
    </Screen>
  );
}
