// One small photo for the face check. The phone keeps no copy.
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";

const WIDTH = 900; // enough for a face, and quick to send

function forget(uri) {
  if (Platform.OS === "web" || !uri) return; // a browser saves no file
  try {
    new File(uri).delete();
  } catch (error) {
    console.warn("The photo was not deleted:", error.message);
  }
}

export async function takePhoto(camera) {
  const photo = await camera.takePictureAsync({ quality: 0.8, shutterSound: false });
  let small;
  try {
    const picture = await ImageManipulator.manipulate(photo.uri).resize({ width: WIDTH }).renderAsync();
    small = await picture.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    return small.base64.replace(/^data:[^,]*,/, "");
  } finally {
    forget(photo.uri);
    forget(small?.uri);
  }
}
