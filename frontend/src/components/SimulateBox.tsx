import { useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { simulateText } from "../lib/api";

const EXAMPLES = [
  "Oi, quero uma pizza meia mussarela meia calabresa pra entregar na rua das Flores 123, pago no pix",
  "Manda dois X-burger e uma coca grande, vou buscar em 20 minutos",
  "Socorro! O chuveiro elétrico tá soltando faísca, preciso de um eletricista urgente na avenida Brasil 500",
];

export function SimulateBox() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (msg?: string) => {
    const finalMsg = (msg ?? text).trim();
    if (!finalMsg) return;
    setLoading(true);
    setError(null);
    try {
      await simulateText(finalMsg);
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-violet-300" />
        <h3 className="text-sm font-semibold uppercase tracking-wide text-white/80">
          Simular pedido (sem Telegram)
        </h3>
      </div>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Digite o que o cliente falaria..."
          className="flex-1 rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-violet-400 focus:outline-none"
        />
        <button
          onClick={() => submit()}
          disabled={loading || !text.trim()}
          className="flex items-center gap-1 rounded-md bg-violet-500 px-3 py-2 text-sm font-medium text-white hover:bg-violet-600 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {loading ? "Processando..." : "Enviar"}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {EXAMPLES.map((ex, i) => (
          <button
            key={i}
            onClick={() => submit(ex)}
            disabled={loading}
            className="rounded-full border border-white/10 bg-black/20 px-2 py-1 text-[11px] text-white/60 hover:border-violet-400 hover:text-white disabled:opacity-50"
          >
            {ex.slice(0, 50)}{ex.length > 50 ? "..." : ""}
          </button>
        ))}
      </div>
      {error && (
        <div className="mt-2 text-xs text-red-300">{error}</div>
      )}
    </div>
  );
}
