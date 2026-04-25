import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Sparkles,
  Truck,
  User,
  Wrench,
  MessageCircle,
} from "lucide-react";
import type { Task, TaskStatus } from "../types";
import { cn } from "../lib/utils";

const COLUMNS: { id: TaskStatus; label: string; dot: string }[] = [
  { id: "new", label: "Novos", dot: "bg-amber-400" },
  { id: "in_progress", label: "Em preparo", dot: "bg-blue-400" },
  { id: "ready", label: "Prontos", dot: "bg-emerald-400" },
  { id: "delivered", label: "Entregues", dot: "bg-zinc-500" },
];

const STATUS_FLOW: Record<TaskStatus, TaskStatus | null> = {
  new: "in_progress",
  in_progress: "ready",
  ready: "delivered",
  delivered: null,
};

interface Props {
  tasks: Task[];
  onAdvance: (task: Task) => void;
  onOpen: (task: Task) => void;
}

export function Kanban({ tasks, onAdvance, onOpen }: Props) {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.id);
        return (
          <div
            key={col.id}
            className="rounded-xl border border-white/10 bg-zinc-900/40 p-3"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className={cn("h-1.5 w-1.5 rounded-full", col.dot)} />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  {col.label}
                </h3>
              </div>
              <span className="rounded-full border border-white/10 bg-black/30 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                {colTasks.length}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {colTasks.length === 0 && (
                <div className="rounded-lg border border-dashed border-white/5 p-4 text-center text-[11px] text-zinc-600">
                  vazio
                </div>
              )}
              {colTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onAdvance={onAdvance}
                  onOpen={onOpen}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface CardProps {
  task: Task;
  onAdvance: (task: Task) => void;
  onOpen: (task: Task) => void;
}

function TaskCard({ task, onAdvance, onOpen }: CardProps) {
  const next = STATUS_FLOW[task.status];
  const isUrgent = task.prioridade === "alta";
  const Icon = task.categoria === "manutencao" ? Wrench : Package;
  const responded = (task.messages?.length ?? 0) > 0;

  return (
    <div
      onClick={() => onOpen(task)}
      className={cn(
        "group cursor-pointer rounded-lg border bg-zinc-950/60 p-3 transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-zinc-900",
        isUrgent ? "border-rose-500/40" : "border-white/5",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <h4 className="truncate text-sm font-medium text-zinc-100">
            {task.titulo}
          </h4>
        </div>
        <div className="flex items-center gap-1">
          {responded && (
            <span title="Respondido" className="text-violet-300">
              <Sparkles className="h-3 w-3" />
            </span>
          )}
          {isUrgent && (
            <span className="flex items-center gap-0.5 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-rose-300">
              <AlertTriangle className="h-2.5 w-2.5" /> SOS
            </span>
          )}
        </div>
      </div>

      {task.itens.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-[11px] text-zinc-400">
          {task.itens.slice(0, 3).map((it, i) => (
            <li key={i} className="truncate">
              <span className="font-semibold text-zinc-300">
                {it.quantidade}x
              </span>{" "}
              {it.nome}
            </li>
          ))}
          {task.itens.length > 3 && (
            <li className="text-[10px] text-zinc-600">
              +{task.itens.length - 3} mais...
            </li>
          )}
        </ul>
      )}

      {task.endereco && (
        <div className="mt-2 flex items-start gap-1 text-[11px] text-zinc-400">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
          <span className="line-clamp-1">{task.endereco}</span>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
        <span className="flex items-center gap-0.5">
          <User className="h-3 w-3" />
          <span className="max-w-[110px] truncate">{task.cliente}</span>
        </span>
        <span className="flex items-center gap-0.5">
          <Clock className="h-3 w-3" />
          {timeAgo(task.created_at)}
        </span>
        {task.pagamento && (
          <span className="rounded bg-white/5 px-1 py-0.5">{task.pagamento}</span>
        )}
      </div>

      {next && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/5 pt-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpen(task);
            }}
            className="flex items-center gap-1 text-[10px] text-zinc-500 hover:text-violet-300"
          >
            <MessageCircle className="h-3 w-3" /> Responder
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAdvance(task);
            }}
            className="flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-1 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/25"
          >
            {next === "in_progress" && "Aceitar →"}
            {next === "ready" && (
              <>
                <CheckCircle2 className="h-3 w-3" /> Pronto
              </>
            )}
            {next === "delivered" && (
              <>
                <Truck className="h-3 w-3" /> Entregar
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return `${Math.floor(diff)}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}
