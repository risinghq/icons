import type { Layers } from "./layers";

function index<T>(selector: string) {
  const entries: Record<string, T | string> = JSON.parse(
    document.querySelector(selector)!.textContent!,
  );
  const chunks = new Map<string, Promise<Record<string, T>>>();

  async function read(path: string) {
    const response = await fetch(path);
    if (!response.ok)
      throw new Error(
        response.status === 401
          ? "Session expired. Save your recipe and sign in again."
          : "Cannot load drawings",
      );
    return response.json();
  }

  async function get(id: string): Promise<T> {
    const value = entries[id];
    if (typeof value !== "string" || !value.startsWith("/")) return value as T;
    if (!chunks.has(value)) chunks.set(value, read(value));
    try {
      return (await chunks.get(value)!)[id];
    } catch (error) {
      chunks.delete(value);
      throw error;
    }
  }
  return { ids: Object.keys(entries), get };
}

export const drawings = index<Layers>("#library");
export const previews = index<string>("#previews");

export function drawingGroup(id: string) {
  return /^\d/.test(id) ? "original" : id.startsWith("logo") ? "logo" : "app";
}
