import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Truck,
  Trash2,
  User,
  Wrench,
} from "lucide-react";
import type { Task, TaskStatus } from "../types";
import { cn } from "../lib/utils";

const COLUMNS: { id: TaskStatus; label: string; tone: string }[] = [
  { id: "new", label: "Novos Pedidos", tone: "from-amber-500/30 to-amber-600/10" },
  { id: "in_progress", label: "Em Preparo", tone: "from-blue-500/30 to-blue-600/10" },
  { id: "ready", label: "Pronto", tone: "from-emerald-500/30 to-emerald-600/10" },
  { id: "delivered", label: "Entregue", tone: "from-zinc-500/30 to-zinc-600/10" },
];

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

interface Props {
  tasks: Task[];
  onAdvance: (task: Task) => void;
  onRetreat: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function Kanban({ tasks, onAdvance, onRetreat, onDelete }: Props) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.id);
        return (
          <div
            key={col.id}
            className={cn(
              "rounded-xl border border-white/10 bg-gradient-to-b p-3 backdrop-blur-sm",
              col.tone,
            )}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-white">
                {col.label}
              </h3>
              <span className="rounded-full bg-black/30 px-2 py-0.5 text-xs text-white/80">
                {colTasks.length}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {colTasks.length === 0 && (
                <div className="rounded-lg border border-dashed border-white/10 p-4 text-center text-xs text-white/40">
                  vazio
                </div>
              )}
              {colTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onAdvance={onAdvance}
                  onRetreat={onRetreat}
                  onDelete={onDelete}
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
  onRetreat: (task: Task) => void;
  onDelete: (task: Task) => void;
}

function TaskCard({ task, onAdvance, onRetreat, onDelete }: CardProps) {
  const [expanded, setExpanded] = useState(false);
  const next = STATUS_FLOW[task.status];
  const prev = STATUS_PREV[task.status];
  const isUrgent = task.prioridade === "alta";
  const Icon = task.categoria === "manutencao" ? Wrench : Package;

  return (
    <div
      className={cn(
        "group rounded-lg border bg-zinc-900/80 p-3 text-white shadow-md transition hover:border-white/30",
        isUrgent ? "border-red-500/60" : "border-white/10",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-white/70" />
          <h4 className="text-sm font-medium leading-tight">{task.titulo}</h4>
        </div>
        {isUrgent && (
          <span className="flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-red-300">
            <AlertTriangle className="h-3 w-3" /> SOS
          </span>
        )}
      </div>

      {task.itens.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-white/80">
          {task.itens.slice(0, expanded ? task.itens.length : 3).map((it, i) => (
            <li key={i} className="flex items-start gap-1">
              <span className="text-white/40">•</span>
              <span>
                <span className="font-semibold">{it.quantidade}x</span> {it.nome}
                {it.observacao ? (
                  <span className="text-white/50"> — {it.observacao}</span>
                ) : null}
              </span>
            </li>
          ))}
          {!expanded && task.itens.length > 3 && (
            <li className="text-[10px] text-white/40">
              +{task.itens.length - 3} mais...
            </li>
          )}
        </ul>
      )}

      {task.endereco && (
        <div className="mt-2 flex items-start gap-1 text-xs text-white/70">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
          <span className="line-clamp-2">{task.endereco}</span>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-white/50">
        <span className="flex items-center gap-1">
          <User className="h-3 w-3" />
          {task.cliente}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {timeAgo(task.created_at)}
        </span>
        {task.pagamento && (
          <span className="rounded bg-white/10 px-1.5 py-0.5">
            {task.pagamento}
          </span>
        )}
      </div>

      {expanded && task.transcricao && (
        <div className="mt-2 rounded bg-black/40 p-2 text-[11px] italic text-white/60">
          “{task.transcricao}”
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="text-[10px] uppercase tracking-wide text-white/50 hover:text-white"
        >
          {expanded ? "menos" : "mais"}
        </button>
        <div className="flex items-center gap-1">
          {prev && (
            <button
              onClick={() => onRetreat(task)}
              className="rounded bg-white/5 px-2 py-1 text-[10px] text-white/70 hover:bg-white/10"
              title="Voltar"
            >
              ←
            </button>
          )}
          {next && (
            <button
              onClick={() => onAdvance(task)}
              className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
              title={`Avançar para ${next}`}
            >
              {next === "in_progress" && "Aceitar"}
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
          )}
          <button
            onClick={() => onDelete(task)}
            className="rounded bg-white/5 px-2 py-1 text-white/40 hover:bg-red-500/20 hover:text-red-300"
            title="Excluir"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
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
