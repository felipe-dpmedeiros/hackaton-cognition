import { AlertTriangle, Wrench, Package, Sparkles } from "lucide-react";
import type { Task } from "../types";
import { cn } from "../lib/utils";

interface Props {
  tasks: Task[];
  onOpen: (task: Task) => void;
}

const STATUS_LABEL: Record<string, string> = {
  new: "Novo",
  in_progress: "Preparando",
  ready: "Pronto",
  delivered: "Entregue",
};

const STATUS_COLOR: Record<string, string> = {
  new: "bg-amber-500/15 text-amber-300",
  in_progress: "bg-blue-500/15 text-blue-300",
  ready: "bg-emerald-500/15 text-emerald-300",
  delivered: "bg-zinc-500/15 text-zinc-400",
};

export function TaskList({ tasks, onOpen }: Props) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 p-12 text-center text-sm text-zinc-500">
        Nenhum pedido ainda. Mande um áudio no Telegram ou simule acima.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-zinc-900/40">
      <table className="w-full text-sm">
        <thead className="bg-white/5 text-left text-[10px] uppercase tracking-wider text-zinc-500">
          <tr>
            <th className="w-8 px-3 py-2.5"></th>
            <th className="px-3 py-2.5">Título</th>
            <th className="px-3 py-2.5">Itens</th>
            <th className="px-3 py-2.5">Cliente</th>
            <th className="px-3 py-2.5">Endereço</th>
            <th className="px-3 py-2.5">Status</th>
            <th className="px-3 py-2.5">Quando</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {tasks.map((task) => {
            const Icon = task.categoria === "manutencao" ? Wrench : Package;
            const responded = (task.messages?.length ?? 0) > 0;
            return (
              <tr
                key={task.id}
                onClick={() => onOpen(task)}
                className={cn(
                  "cursor-pointer text-zinc-200 transition hover:bg-white/5",
                  task.prioridade === "alta" && "bg-rose-500/5",
                )}
              >
                <td className="px-3 py-2.5">
                  {task.prioridade === "alta" ? (
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Icon className="h-4 w-4 text-zinc-500" />
                  )}
                </td>
                <td className="px-3 py-2.5 font-medium">
                  <div className="flex items-center gap-1.5">
                    {task.titulo}
                    {responded && (
                      <Sparkles className="h-3 w-3 text-violet-300" />
                    )}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-zinc-400">
                  {task.itens.length === 0
                    ? "—"
                    : task.itens
                        .map((i) => `${i.quantidade}x ${i.nome}`)
                        .join(", ")
                        .slice(0, 60)}
                </td>
                <td className="px-3 py-2.5 text-zinc-400">{task.cliente}</td>
                <td className="px-3 py-2.5 text-zinc-400">
                  {task.endereco ?? "—"}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      STATUS_COLOR[task.status],
                    )}
                  >
                    {STATUS_LABEL[task.status]}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-xs text-zinc-500">
                  {new Date(task.created_at).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
