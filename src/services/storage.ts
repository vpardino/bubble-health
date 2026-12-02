import * as SecureStore from "expo-secure-store";
import {randomUUID} from "expo-crypto";
import {Platform} from "react-native";
import {secureAuthStorage,authPrefix} from "./auth-storage";
export const storage = Platform.OS==="web" ? {
  async getItem(key:string){return sessionStorage.getItem(authPrefix+key)},
  async setItem(key:string,value:string){sessionStorage.setItem(authPrefix+key,value)},
  async removeItem(key:string){sessionStorage.removeItem(authPrefix+key)}
}:secureAuthStorage(SecureStore,randomUUID);
