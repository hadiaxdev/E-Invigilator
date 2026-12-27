import { useRouter } from "expo-router";
import { useState } from "react";
import { Body, Button, ErrorText, Field, Loading, Row, Screen, Tag, colors } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";

export default function Students() {
  const { data, error } = useLoad(api.students);
  const [search, setSearch] = useState("");
  const router = useRouter();
  const text = search.trim().toLowerCase();
  const shown = data?.filter((s) => `${s.rollNo} ${s.name} ${s.section}`.toLowerCase().includes(text));

  return (
    <Screen>
      <Button title="Add a student" kind="main" onPress={() => router.push("/admin/student")} />
      <Field label="Search by name, roll number or section" value={search} onChangeText={setSearch} autoCorrect={false} />
      <ErrorText>{error}</ErrorText>
      {!data && !error && <Loading />}
      {shown?.length === 0 && <Body>{data.length ? "No student found." : "No students yet."}</Body>}
      {shown?.map((s) => (
        <Row
          key={s.id}
          title={s.name}
          detail={[s.rollNo, s.section].filter(Boolean).join(", ")}
          right={<Tag text={s.faceRegistered ? "Face saved" : "No face"} color={s.faceRegistered ? colors.green : colors.phone} />}
          onPress={() => router.push(`/admin/student?studentId=${s.id}`)}
        />
      ))}
    </Screen>
  );
}
