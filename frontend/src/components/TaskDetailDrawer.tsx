import { useEffect, useRef, useState } from "react";
import {
  X,
  Mic,
  Square,
  Send,
  Sparkles,
  Volume2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  User,
  Clock,
  Wrench,
  Package,
  MessageSquare,
  Wand2,
  Loader2,
} from "lucide-react";
import type { Task, TaskMessage } from "../types";
import { cn } from "../lib/utils";
import { respondToClient, transcribeAudio, deleteTask } from "../lib/api";

interface Props {
  task: Task | null;
  onClose: () => void;
}

type Tab = "auto" | "text" | "voice";

export function TaskDetailDrawer({ task, onClose }: Props) {
  const [tab, setTab] = useState<Tab>("auto");
  const [instruction, setInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    setInstruction("");
    setError(null);
    setRecordedBlob(null);
    setRecordedUrl((u) => {
      if (u) URL.revokeObjectURL(u);
      return null;
    });
    setTab("auto");
  }, [task?.id]);

  if (!task) return null;

  const Icon = task.categoria === "manutencao" ? Wrench : Package;
  const isUrgent = task.prioridade === "alta";

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorderRef.current = mr;
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setRecordedBlob(blob);
        setRecordedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      setRecording(true);
    } catch (e) {
      setError("Não foi possível acessar o microfone");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const transcribeAndFill = async () => {
    if (!recordedBlob) return;
    setTranscribing(true);
    setError(null);
    try {
      const text = await transcribeAudio(recordedBlob);
      setInstruction(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro");
    } finally {
      setTranscribing(false);
    }
  };

  const submit = async (mode: Tab) => {
    setLoading(true);
    setError(null);
    try {
      if (mode === "voice" && recordedBlob && !instruction.trim()) {
        const text = await transcribeAudio(recordedBlob);
        setInstruction(text);
        await respondToClient(task.id, text, true);
      } else {
        await respondToClient(
          task.id,
          mode === "auto" ? undefined : instruction.trim() || undefined,
          true,
        );
      }
      setInstruction("");
      setRecordedBlob(null);
      setRecordedUrl((u) => {
        if (u) URL.revokeObjectURL(u);
        return null;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro");
    } finally {
      setLoading(false);
    }
  };

  const messages: TaskMessage[] = task.messages ?? [];

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-white/10 bg-zinc-950 text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-zinc-400" />
              <h2 className="truncate text-lg font-semibold">{task.titulo}</h2>
              {isUrgent && (
                <span className="flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-300">
                  <AlertTriangle className="h-3 w-3" /> SOS
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {task.cliente}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {timeAgo(task.created_at)}
              </span>
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px]">
                {task.status}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Items */}
          {task.itens.length > 0 && (
            <Section title="Itens">
              <ul className="space-y-1 text-sm">
                {task.itens.map((it, i) => (
                  <li
                    key={i}
                    className="flex items-baseline justify-between rounded-md border border-white/5 bg-white/5 px-3 py-2"
                  >
                    <span>
                      <span className="font-semibold text-zinc-100">
                        {it.quantidade}x
                      </span>{" "}
                      {it.nome}
                    </span>
                    {it.observacao && (
                      <span className="text-xs text-zinc-500">
                        {it.observacao}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {/* Address */}
          {task.endereco && (
            <Section title="Endereço">
              <div className="flex items-start gap-2 rounded-md border border-white/5 bg-white/5 px-3 py-2 text-sm">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                {task.endereco}
              </div>
            </Section>
          )}

          {task.pagamento && (
            <Section title="Pagamento">
              <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-zinc-300">
                {task.pagamento}
              </span>
            </Section>
          )}

          {/* Original transcription */}
          <Section title="Transcrição original">
            <div className="rounded-md border border-white/5 bg-black/40 px-3 py-2 text-sm italic text-zinc-400">
              "{task.transcricao || "(sem transcrição)"}"
            </div>
          </Section>

          {/* Messages history */}
          <Section
            title="Mensagens enviadas"
            right={
              <span className="text-[10px] text-zinc-500">
                {messages.length}
              </span>
            }
          >
            {messages.length === 0 ? (
              <div className="rounded-md border border-dashed border-white/10 px-3 py-3 text-center text-xs text-zinc-500">
                Nenhuma mensagem enviada ao cliente ainda
              </div>
            ) : (
              <div className="space-y-2">
                {messages.map((m) => (
                  <MessageBubble key={m.id} m={m} />
                ))}
              </div>
            )}
          </Section>
        </div>

        {/* Action panel */}
        <div className="border-t border-white/10 bg-zinc-950 p-4">
          <div className="mb-3 flex gap-1 rounded-md border border-white/10 bg-white/5 p-1">
            <TabBtn active={tab === "auto"} onClick={() => setTab("auto")}>
              <Sparkles className="h-3 w-3" /> IA Automática
            </TabBtn>
            <TabBtn active={tab === "text"} onClick={() => setTab("text")}>
              <MessageSquare className="h-3 w-3" /> Texto
            </TabBtn>
            <TabBtn active={tab === "voice"} onClick={() => setTab("voice")}>
              <Mic className="h-3 w-3" /> Voz
            </TabBtn>
          </div>

          {tab === "auto" && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-400">
                A IA vai gerar uma resposta de confirmação simpática e enviar
                via Telegram para{" "}
                <span className="text-zinc-200">{task.cliente}</span>.
              </p>
              <button
                onClick={() => submit("auto")}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-violet-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-600 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Aceitar e responder ao cliente
              </button>
            </div>
          )}

          {tab === "text" && (
            <div className="space-y-2">
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Sua mensagem para o cliente (a IA pode polir e enviar)..."
                rows={3}
                className="w-full resize-none rounded-md border border-white/10 bg-black/30 p-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => submit("text")}
                  disabled={loading || !instruction.trim()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-md bg-violet-500 px-3 py-2 text-sm font-medium text-white hover:bg-violet-600 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wand2 className="h-4 w-4" />
                  )}
                  Polir com IA e enviar
                </button>
              </div>
            </div>
          )}

          {tab === "voice" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                {!recording ? (
                  <button
                    onClick={startRecording}
                    className="flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-200 hover:bg-white/10"
                  >
                    <Mic className="h-4 w-4 text-rose-400" /> Gravar
                  </button>
                ) : (
                  <button
                    onClick={stopRecording}
                    className="flex items-center gap-2 rounded-md bg-rose-500/20 px-3 py-2 text-sm text-rose-200 hover:bg-rose-500/30"
                  >
                    <Square className="h-4 w-4 fill-current" /> Parar
                    <span className="ml-1 inline-flex h-2 w-2 animate-pulse rounded-full bg-rose-400" />
                  </button>
                )}
                {recordedUrl && (
                  <>
                    <audio
                      src={recordedUrl}
                      controls
                      className="h-8 flex-1 rounded"
                    />
                    <button
                      onClick={() => {
                        setRecordedBlob(null);
                        setRecordedUrl((u) => {
                          if (u) URL.revokeObjectURL(u);
                          return null;
                        });
                        setInstruction("");
                      }}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-white/5 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
              {recordedBlob && (
                <div className="flex gap-2">
                  <button
                    onClick={transcribeAndFill}
                    disabled={transcribing}
                    className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-white/10 disabled:opacity-50"
                  >
                    {transcribing ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    Transcrever
                  </button>
                </div>
              )}
              {instruction && (
                <textarea
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  rows={2}
                  className="w-full resize-none rounded-md border border-white/10 bg-black/30 p-2 text-xs text-white placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              )}
              <button
                onClick={() => submit("voice")}
                disabled={loading || (!instruction.trim() && !recordedBlob)}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-violet-500 px-3 py-2 text-sm font-medium text-white hover:bg-violet-600 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                IA processa e responde
              </button>
            </div>
          )}

          {error && (
            <div className="mt-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            onClick={async () => {
              if (confirm("Excluir este pedido?")) {
                await deleteTask(task.id);
                onClose();
              }
            }}
            className="mt-3 flex w-full items-center justify-center gap-1 text-[11px] text-zinc-500 hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" /> excluir pedido
          </button>
        </div>
      </aside>
    </>
  );
}

function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          {title}
        </h3>
        {right}
      </div>
      {children}
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-1 rounded px-2 py-1.5 text-[11px] font-medium",
        active
          ? "bg-white/10 text-white"
          : "text-zinc-400 hover:text-white",
      )}
    >
      {children}
    </button>
  );
}

function MessageBubble({ m }: { m: TaskMessage }) {
  const audioSrc = m.audio_base64
    ? `data:audio/mpeg;base64,${m.audio_base64}`
    : null;
  return (
    <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-2.5">
      <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-500">
        <span className="flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-violet-300" />
          IA → cliente
        </span>
        <span>
          {timeAgo(m.created_at)}
          {m.sent_to_telegram && (
            <span className="ml-1 text-emerald-400">✓ Telegram</span>
          )}
        </span>
      </div>
      <p className="text-sm text-zinc-100">{m.text}</p>
      {audioSrc && (
        <div className="mt-2 flex items-center gap-2">
          <Volume2 className="h-3.5 w-3.5 text-violet-300" />
          <audio src={audioSrc} controls className="h-7 flex-1" />
        </div>
      )}
      {m.instruction && (
        <div className="mt-1.5 rounded bg-black/30 px-2 py-1 text-[10px] italic text-zinc-500">
          instrução do lojista: "{m.instruction}"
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
