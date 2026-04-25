import { CheckCircle2, Clock, Package, Zap } from "lucide-react";
import type { Task } from "../types";

export function Stats({ tasks }: { tasks: Task[] }) {
  const total = tasks.length;
  const open = tasks.filter((t) => t.status !== "delivered").length;
  const urgent = tasks.filter((t) => t.prioridade === "alta").length;
  const ready = tasks.filter((t) => t.status === "ready").length;

  const cards = [
    { label: "Pedidos hoje", value: total, icon: Package, tone: "text-white" },
    { label: "Em aberto", value: open, icon: Clock, tone: "text-amber-300" },
    { label: "Prontos", value: ready, icon: CheckCircle2, tone: "text-emerald-300" },
    { label: "Urgentes", value: urgent, icon: Zap, tone: "text-red-300" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="rounded-lg border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wide text-white/50">
                {c.label}
              </span>
              <Icon className={`h-4 w-4 ${c.tone}`} />
            </div>
            <div className={`mt-2 text-3xl font-bold ${c.tone}`}>{c.value}</div>
          </div>
        );
      })}
    </div>
  );
}
