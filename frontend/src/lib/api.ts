import type { Task, TaskStatus } from "../types";

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

export const apiBase = API_BASE;

export async function fetchTasks(): Promise<Task[]> {
  const res = await fetch(`${API_BASE}/api/tasks`);
  if (!res.ok) throw new Error("Failed to fetch tasks");
  return res.json();
}

export async function updateTaskStatus(
  id: string,
  status: TaskStatus,
): Promise<Task> {
  const res = await fetch(`${API_BASE}/api/tasks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error("Failed to update");
  return res.json();
}

export async function deleteTask(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/tasks/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete");
}

export async function simulateText(text: string): Promise<Task> {
  const res = await fetch(`${API_BASE}/api/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Failed to simulate: ${detail}`);
  }
  return res.json();
}

export function wsUrl(): string {
  const url = new URL(API_BASE);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  return url.toString();
}

export async function checkHealth(): Promise<{
  ok: boolean;
  telegram_enabled: boolean;
  gemini_enabled: boolean;
}> {
  const res = await fetch(`${API_BASE}/api/health`);
  return res.json();
}

export async function respondToClient(
  taskId: string,
  instruction?: string,
  sendTelegram: boolean = true,
): Promise<{ task: Task; message: { text: string; audio_base64?: string | null } }> {
  const res = await fetch(`${API_BASE}/api/tasks/${taskId}/respond`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ instruction: instruction ?? null, send_telegram: sendTelegram }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Failed to respond: ${detail}`);
  }
  return res.json();
}

export async function transcribeAudio(blob: Blob): Promise<string> {
  const fd = new FormData();
  fd.append("audio", blob, "input.webm");
  const res = await fetch(`${API_BASE}/api/transcribe`, {
    method: "POST",
    body: fd,
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Failed to transcribe: ${detail}`);
  }
  const data = await res.json();
  return data.text as string;
}
