import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, ErrorText, Field, Screen, Small } from "../../components/ui";
import { api } from "../../lib/api";

export default function NewInvigilator() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const input = (name) => ({ value: form[name], onChangeText: (text) => setForm({ ...form, [name]: text }) });

  async function save() {
    setBusy(true);
    setProblem(null);
    try {
      await api.addInvigilator(form);
      router.back();
    } catch (reason) {
      setProblem(reason.message);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Field label="Name" maxLength={80} autoCorrect={false} autoCapitalize="words" {...input("name")} />
      <Field label="Email" autoCapitalize="none" autoCorrect={false} autoComplete="off" keyboardType="email-address" {...input("email")} />
      <Field label="Password, at least 8 characters" autoCapitalize="none" autoCorrect={false} autoComplete="off" {...input("password")} />
      <Small>Give the email and the password to the invigilator. The password is not shown again.</Small>
      <ErrorText>{problem}</ErrorText>
      <Button
        title="Save the invigilator" kind="main" busy={busy}
        disabled={!form.name.trim() || !form.email.trim() || form.password.length < 8} onPress={save}
      />
    </Screen>
  );
}
