// Photos of one student -> backend -> AI -> 128 numbers. The photos are used once and not saved.
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, Checkbox, ErrorText, Heading, Loading, Screen, Title, colors, fonts } from "../../components/ui";
import { api } from "../../lib/api";
import { MAX_PHOTOS, forget, photoFromCamera, photosFromGallery, shrink } from "../../lib/photo";
import { useLoad } from "../../lib/useLoad";

export default function Face() {
  const { studentId } = useLocalSearchParams();
  const router = useRouter();
  const { data, error } = useLoad(api.students);
  const [photos, setPhotos] = useState([]);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [saved, setSaved] = useState(null);

  // When the screen closes, the phone forgets the photos.
  const open = useRef(photos);
  open.current = photos;
  useEffect(() => () => open.current.forEach(forget), []);

  const student = data?.find((s) => s.id === studentId);
  if (!student) {
    return <Screen>{error || data ? <ErrorText>{error ?? "This student was not found."}</ErrorText> : <Loading />}</Screen>;
  }

  async function add(pick) {
    setProblem(null);
    try {
      const picked = await pick();
      const room = MAX_PHOTOS - photos.length;
      picked.slice(room).forEach(forget); // some phones let the user pick too many
      setPhotos([...photos, ...picked.slice(0, room)]);
    } catch (reason) {
      setProblem(reason.message);
    }
  }

  function remove(uri) {
    forget(uri);
    setPhotos(photos.filter((photo) => photo !== uri));
  }

  async function save() {
    setBusy(true);
    setProblem(null);
    try {
      const small = [];
      for (const uri of photos) small.push(await shrink(uri, 600));
      setSaved(await api.registerFace(studentId, small));
      photos.forEach(forget);
      setPhotos([]);
    } catch (reason) {
      setProblem(reason.message);
    }
    setBusy(false);
  }

  if (saved) {
    return (
      <Screen>
        <Title>The face of {student.name} is saved</Title>
        <Body>
          {saved.photosUsed} {saved.photosUsed === 1 ? "photo was" : "photos were"} used.
          {saved.skipped > 0 && ` ${saved.skipped} did not show exactly one face and ${saved.skipped === 1 ? "was" : "were"} left out.`}
        </Body>
        <Button title="Done" kind="main" onPress={() => router.back()} />
      </Screen>
    );
  }

  const full = photos.length >= MAX_PHOTOS;
  return (
    <Screen>
      <Title>{student.name}</Title>
      <Card>
        <Heading>Good photos</Heading>
        <Body>
          Take 3 to 5 photos: from the front, a little from the left and from the right.
          Only this student may be in the picture, in good light and without sunglasses.
        </Body>
      </Card>
      {photos.length > 0 && (
        <View style={styles.photos}>
          {photos.map((uri, i) => (
            <View key={uri}>
              <Image source={{ uri }} style={styles.photo} accessibilityLabel={`Photo ${i + 1}`} />
              <Pressable
                accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} disabled={busy} hitSlop={8}
                onPress={() => remove(uri)} style={styles.remove}
              >
                <Text style={styles.cross}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <Button title="Take a photo" disabled={busy || full} onPress={() => add(photoFromCamera)} />
      <Button title="Choose from the gallery" disabled={busy || full} onPress={() => add(() => photosFromGallery(MAX_PHOTOS - photos.length))} />
      <Checkbox checked={agreed} onChange={setAgreed}>
        The student agrees. The photos are used once to make face numbers and are not saved.
      </Checkbox>
      <ErrorText>{problem}</ErrorText>
      <Button title="Save the face" kind="main" busy={busy} disabled={!photos.length || !agreed} onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  photo: { width: 96, height: 128, borderRadius: 8, backgroundColor: colors.pressed },
  remove: {
    position: "absolute", top: 4, right: 4, width: 30, height: 30, borderRadius: 15,
    alignItems: "center", justifyContent: "center", backgroundColor: "rgba(16, 32, 27, 0.75)",
  },
  cross: { color: "#fff", fontSize: 15, fontFamily: fonts.strong },
});
