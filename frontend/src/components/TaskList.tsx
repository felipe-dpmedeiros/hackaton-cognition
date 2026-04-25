import { AlertTriangle, Wrench, Package } from "lucide-react";
import type { Task } from "../types";
import { cn } from "../lib/utils";

interface Props {
  tasks: Task[];
}

const STATUS_LABEL: Record<string, string> = {
  new: "Novo",
  in_progress: "Preparando",
  ready: "Pronto",
  delivered: "Entregue",
};

const STATUS_COLOR: Record<string, string> = {
  new: "bg-amber-500/20 text-amber-300",
  in_progress: "bg-blue-500/20 text-blue-300",
  ready: "bg-emerald-500/20 text-emerald-300",
  delivered: "bg-zinc-500/20 text-zinc-300",
};

export function TaskList({ tasks }: Props) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-white/10 p-12 text-center text-sm text-white/40">
        Nenhum pedido ainda. Mande um áudio no Telegram para o bot!
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-white/10">
      <table className="w-full text-sm">
        <thead className="bg-white/5 text-left text-xs uppercase tracking-wide text-white/50">
          <tr>
            <th className="px-3 py-2"></th>
            <th className="px-3 py-2">Título</th>
            <th className="px-3 py-2">Itens</th>
            <th className="px-3 py-2">Cliente</th>
            <th className="px-3 py-2">Endereço</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Quando</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {tasks.map((task) => {
            const Icon = task.categoria === "manutencao" ? Wrench : Package;
            return (
              <tr
                key={task.id}
                className={cn(
                  "text-white/85 hover:bg-white/5",
                  task.prioridade === "alta" && "bg-red-500/5",
                )}
              >
                <td className="px-3 py-2">
                  {task.prioridade === "alta" ? (
                    <AlertTriangle className="h-4 w-4 text-red-400" />
                  ) : (
                    <Icon className="h-4 w-4 text-white/40" />
                  )}
                </td>
                <td className="px-3 py-2 font-medium">{task.titulo}</td>
                <td className="px-3 py-2 text-white/70">
                  {task.itens.length === 0
                    ? "—"
                    : task.itens
                        .map((i) => `${i.quantidade}x ${i.nome}`)
                        .join(", ")}
                </td>
                <td className="px-3 py-2 text-white/70">{task.cliente}</td>
                <td className="px-3 py-2 text-white/70">{task.endereco ?? "—"}</td>
                <td className="px-3 py-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      STATUS_COLOR[task.status],
                    )}
                  >
                    {STATUS_LABEL[task.status]}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs text-white/50">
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
