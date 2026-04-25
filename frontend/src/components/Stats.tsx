import { CheckCircle2, Clock, Package, Zap, TrendingUp } from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import type { Task } from "../types";

const STATUS_LABEL: Record<string, string> = {
  new: "Novos",
  in_progress: "Preparo",
  ready: "Prontos",
  delivered: "Entregues",
};

const STATUS_COLOR: Record<string, string> = {
  new: "#f59e0b",
  in_progress: "#3b82f6",
  ready: "#10b981",
  delivered: "#71717a",
};

const CATEGORY_LABEL: Record<string, string> = {
  pedido: "Pedidos",
  manutencao: "Manutenção",
  outro: "Outros",
};

const CATEGORY_COLOR: Record<string, string> = {
  pedido: "#a78bfa",
  manutencao: "#f43f5e",
  outro: "#64748b",
};

export function Stats({ tasks }: { tasks: Task[] }) {
  const total = tasks.length;
  const open = tasks.filter((t) => t.status !== "delivered").length;
  const urgent = tasks.filter((t) => t.prioridade === "alta").length;
  const ready = tasks.filter((t) => t.status === "ready").length;

  const cards = [
    { label: "Total", value: total, icon: Package, accent: "text-zinc-100" },
    { label: "Em aberto", value: open, icon: Clock, accent: "text-amber-300" },
    { label: "Prontos", value: ready, icon: CheckCircle2, accent: "text-emerald-300" },
    { label: "Urgentes", value: urgent, icon: Zap, accent: "text-rose-300" },
  ];

  const statusData = (["new", "in_progress", "ready", "delivered"] as const)
    .map((s) => ({
      name: STATUS_LABEL[s],
      key: s,
      value: tasks.filter((t) => t.status === s).length,
    }))
    .filter((d) => d.value > 0);

  const categoryData = (["pedido", "manutencao", "outro"] as const)
    .map((c) => ({
      name: CATEGORY_LABEL[c],
      key: c,
      value: tasks.filter((t) => t.categoria === c).length,
    }))
    .filter((d) => d.value > 0);

  // Hourly trend (last 24h)
  const now = Date.now();
  const buckets = Array.from({ length: 12 }, (_, i) => {
    const hourEnd = now - (11 - i) * 2 * 3600 * 1000;
    const hourStart = hourEnd - 2 * 3600 * 1000;
    const count = tasks.filter((t) => {
      const ts = new Date(t.created_at).getTime();
      return ts >= hourStart && ts < hourEnd;
    }).length;
    const d = new Date(hourEnd);
    return {
      h: `${d.getHours().toString().padStart(2, "0")}h`,
      v: count,
    };
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* KPI cards */}
      <div className="lg:col-span-5 grid grid-cols-2 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-xl border border-white/10 bg-zinc-900/50 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                  {c.label}
                </span>
                <Icon className={`h-4 w-4 ${c.accent}`} />
              </div>
              <div className={`mt-2 text-3xl font-semibold tracking-tight ${c.accent}`}>
                {c.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Status pie */}
      <div className="lg:col-span-3 rounded-xl border border-white/10 bg-zinc-900/50 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">
            Status
          </span>
          <span className="text-[10px] text-zinc-600">Distribuição</span>
        </div>
        <div className="h-[140px]">
          {statusData.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={statusData}
                  innerRadius={36}
                  outerRadius={60}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {statusData.map((d) => (
                    <Cell key={d.key} fill={STATUS_COLOR[d.key]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{ color: "#e4e4e7" }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
        <Legend
          items={statusData.map((d) => ({
            label: d.name,
            color: STATUS_COLOR[d.key],
            value: d.value,
          }))}
        />
      </div>

      {/* Category pie */}
      <div className="lg:col-span-2 rounded-xl border border-white/10 bg-zinc-900/50 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">
            Categoria
          </span>
        </div>
        <div className="h-[140px]">
          {categoryData.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={categoryData}
                  innerRadius={28}
                  outerRadius={56}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {categoryData.map((d) => (
                    <Cell key={d.key} fill={CATEGORY_COLOR[d.key]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  itemStyle={{ color: "#e4e4e7" }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
        <Legend
          items={categoryData.map((d) => ({
            label: d.name,
            color: CATEGORY_COLOR[d.key],
            value: d.value,
          }))}
        />
      </div>

      {/* Trend bar */}
      <div className="lg:col-span-2 rounded-xl border border-white/10 bg-zinc-900/50 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">
            Volume 24h
          </span>
          <TrendingUp className="h-3.5 w-3.5 text-violet-300" />
        </div>
        <div className="h-[140px]">
          <ResponsiveContainer>
            <BarChart data={buckets} margin={{ top: 4, right: 0, bottom: 0, left: -28 }}>
              <CartesianGrid stroke="#27272a" vertical={false} />
              <XAxis
                dataKey="h"
                tick={{ fontSize: 9, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
                interval={1}
              />
              <YAxis
                tick={{ fontSize: 9, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip cursor={{ fill: "#3f3f46aa" }} contentStyle={tooltipStyle} />
              <Bar dataKey="v" fill="#a78bfa" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="text-[10px] text-zinc-600">a cada 2h</div>
      </div>
    </div>
  );
}

const tooltipStyle = {
  background: "#18181b",
  border: "1px solid #3f3f46",
  borderRadius: 8,
  fontSize: 11,
};

function Empty() {
  return (
    <div className="flex h-full items-center justify-center text-[11px] text-zinc-600">
      sem dados
    </div>
  );
}

function Legend({
  items,
}: {
  items: { label: string; color: string; value: number }[];
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
      {items.map((it) => (
        <div key={it.label} className="flex items-center gap-1 text-[10px] text-zinc-400">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: it.color }}
          />
          <span>{it.label}</span>
          <span className="text-zinc-600">{it.value}</span>
        </div>
      ))}
    </div>
  );
}
