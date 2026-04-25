export type TaskStatus = "new" | "in_progress" | "ready" | "delivered";

export interface OrderItem {
  nome: string;
  quantidade: number;
  observacao?: string | null;
}

export interface TaskMessage {
  id: string;
  from: "operator" | "client";
  text: string;
  instruction?: string | null;
  audio_base64?: string | null;
  sent_to_telegram?: boolean;
  created_at: string;
}

export interface Task {
  id: string;
  status: TaskStatus;
  titulo: string;
  itens: OrderItem[];
  endereco?: string | null;
  pagamento?: string | null;
  prioridade: "alta" | "normal";
  categoria: "pedido" | "manutencao" | "outro";
  transcricao: string;
  resposta_cliente?: string | null;
  cliente: string;
  telegram_chat_id?: number | null;
  messages?: TaskMessage[];
  created_at: string;
  updated_at: string;
}

export type WSEvent =
  | { type: "snapshot"; tasks: Task[] }
  | { type: "task_created"; task: Task }
  | { type: "task_updated"; task: Task }
  | { type: "task_deleted"; task_id: string };
