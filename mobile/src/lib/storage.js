// Keeps the login token and the server address on the phone.
// SecureStore encrypts them. A browser has no SecureStore, so there sessionStorage is used.
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const web = Platform.OS === "web";

export const storage = {
  get: async (name) => (web ? sessionStorage.getItem(name) : SecureStore.getItemAsync(name)),
  set: async (name, value) => (web ? sessionStorage.setItem(name, value) : SecureStore.setItemAsync(name, value)),
  remove: async (name) => (web ? sessionStorage.removeItem(name) : SecureStore.deleteItemAsync(name)),
};
