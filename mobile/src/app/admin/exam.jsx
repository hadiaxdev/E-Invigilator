// Make an exam, or change one that has not started: /admin/exam?examId=...
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Body, Button, Card, Checkbox, ErrorText, Field, Heading, Loading, Screen, Select, Small } from "../../components/ui";
import { api } from "../../lib/api";
import { seatLabel } from "../../lib/format";
import { SEATS, dayOf, dayOptions, freeSeat, lengthOptions, timeOf, timeOptions, toTimes } from "../../lib/plan";
import { useLoad } from "../../lib/useLoad";

const SEAT_OPTIONS = [{ value: "", label: "No seat" }, ...SEATS.map((seat) => ({ value: seat, label: seatLabel(seat) }))];

export default function ExamPage() {
  const { examId } = useLocalSearchParams();
  const { data, error } = useLoad(() => Promise.all([api.students(), api.users(), api.exams()]));
  if (!data) return <Screen>{error ? <ErrorText>{error}</ErrorText> : <Loading />}</Screen>;

  const [students, users, exams] = data;
  const exam = exams.find((e) => e.id === examId);
  if (examId && exam?.status !== "scheduled") {
    return <Screen><ErrorText>Only an exam that has not started can be changed.</ErrorText></Screen>;
  }
  const invigilators = users.filter((u) => u.role === "invigilator" && (u.active || u.id === exam?.invigilatorId));
  return <Form exam={exam} students={students} invigilators={invigilators} />;
}

function Form({ exam, students, invigilators }) {
  const router = useRouter();
  const [form, setForm] = useState({
    course: exam?.course ?? "", title: exam?.title ?? "", hall: exam?.hall ?? "",
    invigilatorId: exam?.invigilatorId ?? (invigilators.length === 1 ? invigilators[0].id : ""),
    day: dayOf(exam?.startsAt ?? new Date()), time: exam ? timeOf(exam.startsAt) : "09:00",
    minutes: exam ? Math.round((new Date(exam.endsAt) - new Date(exam.startsAt)) / 60000) : 90,
  });
  // { studentId: "seat_1" }. A student who is a key in this object is authorized.
  const [seats, setSeats] = useState(Object.fromEntries((exam?.students ?? []).map((s) => [s.studentId, s.seat])));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const set = (name) => (value) => setForm((old) => ({ ...old, [name]: value }));
  const chosen = Object.keys(seats).length;

  function toggle(studentId) {
    const next = { ...seats };
    if (studentId in next) delete next[studentId];
    else next[studentId] = freeSeat(seats);
    setSeats(next);
  }

  async function save() {
    const { course, title, hall, invigilatorId, day, time, minutes } = form;
    if (!course.trim() || !title.trim() || !hall.trim()) return setProblem("Course, title and hall are needed.");
    if (!invigilatorId) return setProblem("Choose an invigilator.");
    if (!chosen) return setProblem("Choose at least one student.");
    setBusy(true);
    setProblem(null);
    const plan = {
      course, title, hall, invigilatorId, ...toTimes(day, time, minutes),
      students: Object.entries(seats).map(([studentId, seat]) => ({ studentId, seat })),
    };
    try {
      await (exam ? api.changeExam(exam.id, plan) : api.addExam(plan));
      router.back();
    } catch (reason) {
      setProblem(reason.message);
      setBusy(false);
    }
    return undefined;
  }

  return (
    <Screen>
      <Field label="Course" value={form.course} onChangeText={set("course")} maxLength={80} autoCorrect={false} />
      <Field label="Title, for example Midterm" value={form.title} onChangeText={set("title")} maxLength={80} autoCorrect={false} />
      <Field label="Hall" value={form.hall} onChangeText={set("hall")} maxLength={40} autoCorrect={false} />
      <Select
        label="Invigilator" value={form.invigilatorId} onChange={set("invigilatorId")}
        options={invigilators.map((u) => ({ value: u.id, label: u.name }))}
        placeholder={invigilators.length ? "Choose…" : "Add an invigilator first"}
      />
      <Select label="Day" value={form.day} onChange={set("day")} options={dayOptions(form.day)} />
      <Select label="Start" value={form.time} onChange={set("time")} options={timeOptions(form.time)} />
      <Select
        label="Length" value={String(form.minutes)} options={lengthOptions(form.minutes)}
        onChange={(value) => set("minutes")(Number(value))}
      />

      <Heading>Authorized students ({chosen} of {students.length})</Heading>
      <Small>Only these students pass the check at the door. The seat links an alert to a student.</Small>
      {students.length === 0 && <Body>Add students first.</Body>}
      {students.map((s) => (
        <Card key={s.id} style={{ paddingVertical: 6 }}>
          <Checkbox checked={s.id in seats} onChange={() => toggle(s.id)}>
            <Body>{s.name}</Body>
            <Small>{s.rollNo}{s.faceRegistered ? "" : ", no face registered"}</Small>
          </Checkbox>
          {s.id in seats && (
            <Select label={`Seat of ${s.name}`} value={seats[s.id]} options={SEAT_OPTIONS} onChange={(seat) => setSeats({ ...seats, [s.id]: seat })} />
          )}
        </Card>
      ))}
      <ErrorText>{problem}</ErrorText>
      <Button title="Save the exam" kind="main" busy={busy} onPress={save} />
    </Screen>
  );
}
