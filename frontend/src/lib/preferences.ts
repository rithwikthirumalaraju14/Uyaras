"use client";
import { useSyncExternalStore } from "react";
let fallback = "";
function readPin() {
  try {
    const value = localStorage.getItem("uyaras.pin") || fallback;
    return /^[1-9][0-9]{5}$/.test(value) ? value : "";
  } catch {
    return fallback;
  }
}
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("uyaras-pin", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("uyaras-pin", callback);
  };
}
export function useSavedPin() {
  return useSyncExternalStore(subscribe, readPin, () => "");
}
export function savePin(value: string) {
  fallback = value;
  try {
    localStorage.setItem("uyaras.pin", value);
  } catch {}
  window.dispatchEvent(new Event("uyaras-pin"));
}
