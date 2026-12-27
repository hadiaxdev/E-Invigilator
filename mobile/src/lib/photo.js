// Small photos for the AI: one for the check at the door, some to register a face.
// The app keeps no copy on the phone.
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

export const MAX_PHOTOS = 10;

// Deletes a file only from the app's own temporary folder, so never a photo in the gallery.
export function forget(uri) {
  if (Platform.OS === "web" || !uri?.startsWith(Paths.cache.uri)) return; // a browser saves no file
  try {
    new File(uri).delete();
  } catch (error) {
    console.warn("The photo was not deleted:", error.message);
  }
}

// Photo file -> small JPG as base64 text
export async function shrink(uri, width) {
  const picture = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  const small = await picture.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  forget(small.uri);
  return small.base64.replace(/^data:[^,]*,/, "");
}

// At the door
export async function takePhoto(camera) {
  const photo = await camera.takePictureAsync({ quality: 0.8, shutterSound: false });
  try {
    return await shrink(photo.uri, 900);
  } finally {
    forget(photo.uri);
  }
}

const addresses = (answer) => (answer.canceled ? [] : answer.assets.map((photo) => photo.uri));

// To register a face: with the camera of the phone ...
export async function photoFromCamera() {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) throw new Error("The app may not use the camera. Allow it in the phone settings.");
  return addresses(await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 }));
}

// ... or from the gallery. The system shows only the photos that the user picks.
export async function photosFromGallery(limit) {
  return addresses(await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"], quality: 0.8, allowsMultipleSelection: true, selectionLimit: limit,
  }));
}
