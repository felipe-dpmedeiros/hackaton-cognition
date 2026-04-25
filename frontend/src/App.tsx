import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, List, Mic, Wifi, WifiOff } from "lucide-react";
import {
  apiBase,
  checkHealth,
  fetchTasks,
  updateTaskStatus,
  wsUrl,
} from "./lib/api";
import type { Task, TaskStatus, WSEvent } from "./types";
import { Kanban } from "./components/Kanban";
import { TaskList } from "./components/TaskList";
import { Stats } from "./components/Stats";
import { SimulateBox } from "./components/SimulateBox";
import { TaskDetailDrawer } from "./components/TaskDetailDrawer";
import { cn } from "./lib/utils";

const STATUS_FLOW: Record<TaskStatus, TaskStatus | null> = {
  new: "in_progress",
  in_progress: "ready",
  ready: "delivered",
  delivered: null,
};

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [connected, setConnected] = useState(false);
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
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
          setTasks((cur) => [
            evt.task,
            ...cur.filter((t) => t.id !== evt.task.id),
          ]);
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

  const openTask = tasks.find((t) => t.id === openTaskId) ?? null;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
      {/* Subtle radial accent */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60%_40%_at_50%_0%,rgba(139,92,246,0.10),transparent)]" />

      <div className="mx-auto max-w-[1400px] p-6">
        <header className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-md bg-violet-500/15 ring-1 ring-violet-400/30">
                <Mic className="h-4 w-4 text-violet-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold tracking-tight">
                    VozPedido
                  </h1>
                  <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-violet-300">
                    Live
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Pedidos por voz → dashboard estruturado pro lojista
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill label="Telegram" ok={!!health?.telegram_enabled} />
            <StatusPill label="Gemini" ok={!!health?.gemini_enabled} />
            <StatusPill
              label={connected ? "online" : "offline"}
              ok={connected}
              icon={connected ? Wifi : WifiOff}
            />
            <div className="ml-1 flex rounded-md border border-white/10 bg-white/5 p-0.5">
              <button
                onClick={() => setView("kanban")}
                className={cn(
                  "flex items-center gap-1 rounded-sm px-2 py-1 text-[11px]",
                  view === "kanban"
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-white",
                )}
              >
                <LayoutGrid className="h-3 w-3" /> Kanban
              </button>
              <button
                onClick={() => setView("list")}
                className={cn(
                  "flex items-center gap-1 rounded-sm px-2 py-1 text-[11px]",
                  view === "list"
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-white",
                )}
              >
                <List className="h-3 w-3" /> Lista
              </button>
            </div>
          </div>
        </header>

        <div className="mb-5">
          <Stats tasks={tasks} />
        </div>

        <div className="mb-5">
          <SimulateBox />
        </div>

        {view === "kanban" ? (
          <Kanban
            tasks={sortedTasks}
            onAdvance={advance}
            onOpen={(t) => setOpenTaskId(t.id)}
          />
        ) : (
          <TaskList tasks={sortedTasks} onOpen={(t) => setOpenTaskId(t.id)} />
        )}

        <footer className="mt-10 text-center text-[10px] text-zinc-700">
          API: {apiBase}
        </footer>
      </div>

      <TaskDetailDrawer task={openTask} onClose={() => setOpenTaskId(null)} />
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
        "flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium",
        ok
          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
          : "border-zinc-600/40 bg-zinc-800/40 text-zinc-500",
      )}
    >
      {Icon && <Icon className="h-2.5 w-2.5" />}
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          ok ? "bg-emerald-400" : "bg-zinc-600",
        )}
      />
      {label}
    </span>
  );
}
