import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, List, Mic, Wifi, WifiOff } from "lucide-react";
import {
  apiBase,
  checkHealth,
  deleteTask,
  fetchTasks,
  updateTaskStatus,
  wsUrl,
} from "./lib/api";
import type { Task, TaskStatus, WSEvent } from "./types";
import { Kanban } from "./components/Kanban";
import { TaskList } from "./components/TaskList";
import { Stats } from "./components/Stats";
import { SimulateBox } from "./components/SimulateBox";
import { cn } from "./lib/utils";

const STATUS_FLOW: Record<TaskStatus, TaskStatus | null> = {
  new: "in_progress",
  in_progress: "ready",
  ready: "delivered",
  delivered: null,
};
const STATUS_PREV: Record<TaskStatus, TaskStatus | null> = {
  new: null,
  in_progress: "new",
  ready: "in_progress",
  delivered: "ready",
};

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [connected, setConnected] = useState(false);
  const [health, setHealth] = useState<{
    telegram_enabled: boolean;
    gemini_enabled: boolean;
  } | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    fetchTasks().then(setTasks).catch(console.error);
    checkHealth()
      .then((h) =>
        setHealth({
          telegram_enabled: h.telegram_enabled,
          gemini_enabled: h.gemini_enabled,
        }),
      )
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    let stop = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (stop) return;
      const ws = new WebSocket(wsUrl());
      wsRef.current = ws;
      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (!stop) retryTimer = setTimeout(connect, 2000);
      };
      ws.onerror = () => ws.close();
      ws.onmessage = (ev) => {
        const evt: WSEvent = JSON.parse(ev.data);
        if (evt.type === "snapshot") setTasks(evt.tasks);
        else if (evt.type === "task_created")
          setTasks((cur) => [evt.task, ...cur.filter((t) => t.id !== evt.task.id)]);
        else if (evt.type === "task_updated")
          setTasks((cur) =>
            cur.map((t) => (t.id === evt.task.id ? evt.task : t)),
          );
        else if (evt.type === "task_deleted")
          setTasks((cur) => cur.filter((t) => t.id !== evt.task_id));
      };
    };
    connect();

    return () => {
      stop = true;
      if (retryTimer) clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, []);

  const sortedTasks = useMemo(
    () =>
      [...tasks].sort((a, b) => {
        if (a.prioridade !== b.prioridade) return a.prioridade === "alta" ? -1 : 1;
        return b.created_at.localeCompare(a.created_at);
      }),
    [tasks],
  );

  const advance = async (task: Task) => {
    const next = STATUS_FLOW[task.status];
    if (next) await updateTaskStatus(task.id, next);
  };
  const retreat = async (task: Task) => {
    const prev = STATUS_PREV[task.status];
    if (prev) await updateTaskStatus(task.id, prev);
  };
  const remove = async (task: Task) => {
    await deleteTask(task.id);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-violet-950 text-white">
      <div className="mx-auto max-w-7xl p-6">
        <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Mic className="h-6 w-6 text-violet-400" />
              <h1 className="text-2xl font-bold">VozPedido</h1>
              <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-300">
                MVP
              </span>
            </div>
            <p className="mt-1 text-sm text-white/60">
              Pedidos por voz no Telegram → dashboard estruturado pro lojista.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StatusPill label="Telegram" ok={!!health?.telegram_enabled} />
            <StatusPill label="Gemini" ok={!!health?.gemini_enabled} />
            <StatusPill
              label={connected ? "live" : "off"}
              ok={connected}
              icon={connected ? Wifi : WifiOff}
            />
            <div className="flex rounded-lg border border-white/10 bg-white/5 p-0.5">
              <button
                onClick={() => setView("kanban")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-xs",
                  view === "kanban"
                    ? "bg-white/15 text-white"
                    : "text-white/50 hover:text-white",
                )}
              >
                <LayoutGrid className="h-3 w-3" /> Kanban
              </button>
              <button
                onClick={() => setView("list")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-xs",
                  view === "list"
                    ? "bg-white/15 text-white"
                    : "text-white/50 hover:text-white",
                )}
              >
                <List className="h-3 w-3" /> Lista
              </button>
            </div>
          </div>
        </header>

        <div className="mb-4">
          <Stats tasks={tasks} />
        </div>

        <div className="mb-6">
          <SimulateBox />
        </div>

        {view === "kanban" ? (
          <Kanban
            tasks={sortedTasks}
            onAdvance={advance}
            onRetreat={retreat}
            onDelete={remove}
          />
        ) : (
          <TaskList tasks={sortedTasks} />
        )}

        <footer className="mt-10 text-center text-[11px] text-white/30">
          API: {apiBase}
        </footer>
      </div>
    </div>
  );
}

function StatusPill({
  label,
  ok,
  icon: Icon,
}: {
  label: string;
  ok: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        ok
          ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
          : "border-zinc-500/40 bg-zinc-500/10 text-zinc-400",
      )}
    >
      {Icon && <Icon className="h-3 w-3" />}
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          ok ? "bg-emerald-400" : "bg-zinc-500",
        )}
      />
      {label}
    </span>
  );
}
