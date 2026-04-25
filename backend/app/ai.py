"""Gemini-based audio understanding with tool calling.

Uses Gemini multimodal: it can take audio bytes directly and produce a
structured task via a function/tool call. We use a simple JSON schema and
the responseSchema feature for reliability.
"""
from __future__ import annotations

import json
import logging
import os
from typing import Any

from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = """Você é um assistente que ouve áudios de clientes em português \
brasileiro enviados a uma lojinha/lanchonete/prestador de serviço e EXTRAI um pedido \
estruturado para o lojista.

Sempre responda chamando a função `criar_pedido` com:
- titulo: resumo curto do pedido (ex: "Pizza meia mussarela meia calabresa")
- itens: lista de itens, cada um com nome, quantidade e observacao opcional
- endereco: endereço de entrega se mencionado, senão null
- pagamento: forma de pagamento se mencionada (dinheiro/pix/cartão), senão null
- prioridade: "alta" se for urgência/emergência (ex: SOS manutenção), \
"normal" caso contrário
- categoria: "pedido" para lanchonete/loja, "manutencao" para chamado técnico/SOS, \
"outro" para o resto
- transcricao: a transcrição literal do áudio
- resposta_cliente: uma resposta curta, simpática e humana para enviar de volta ao \
cliente confirmando o pedido em até 1 frase

Se o áudio estiver inaudível ou não fizer sentido, ainda assim chame a função com \
transcricao="(áudio inaudível)" e prioridade="normal".
"""

_TOOL = types.Tool(
    function_declarations=[
        types.FunctionDeclaration(
            name="criar_pedido",
            description="Cria um pedido/tarefa estruturada a partir do áudio do cliente.",
            parameters=types.Schema(
                type="OBJECT",
                properties={
                    "titulo": types.Schema(type="STRING"),
                    "itens": types.Schema(
                        type="ARRAY",
                        items=types.Schema(
                            type="OBJECT",
                            properties={
                                "nome": types.Schema(type="STRING"),
                                "quantidade": types.Schema(type="NUMBER"),
                                "observacao": types.Schema(type="STRING"),
                            },
                            required=["nome", "quantidade"],
                        ),
                    ),
                    "endereco": types.Schema(type="STRING", nullable=True),
                    "pagamento": types.Schema(type="STRING", nullable=True),
                    "prioridade": types.Schema(
                        type="STRING",
                        enum=["alta", "normal"],
                    ),
                    "categoria": types.Schema(
                        type="STRING",
                        enum=["pedido", "manutencao", "outro"],
                    ),
                    "transcricao": types.Schema(type="STRING"),
                    "resposta_cliente": types.Schema(type="STRING"),
                },
                required=[
                    "titulo",
                    "itens",
                    "prioridade",
                    "categoria",
                    "transcricao",
                    "resposta_cliente",
                ],
            ),
        )
    ]
)


def _client() -> genai.Client:
    api_key = os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        raise RuntimeError("GOOGLE_API_KEY not set")
    return genai.Client(api_key=api_key)


def _model() -> str:
    return os.environ.get("GEMINI_MODEL", "gemini-2.5-flash-lite")


async def extract_order_from_audio(
    audio_bytes: bytes, mime_type: str = "audio/ogg"
) -> dict[str, Any]:
    """Send audio to Gemini and force a `criar_pedido` tool call.

    Returns the parsed function-call args dict.
    """
    client = _client()
    contents = [
        types.Content(
            role="user",
            parts=[
                types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
                types.Part.from_text(
                    text="Ouça o áudio do cliente e crie o pedido estruturado."
                ),
            ],
        )
    ]
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        tools=[_TOOL],
        tool_config=types.ToolConfig(
            function_calling_config=types.FunctionCallingConfig(
                mode="ANY",
                allowed_function_names=["criar_pedido"],
            )
        ),
        temperature=0.2,
    )
    response = await client.aio.models.generate_content(
        model=_model(),
        contents=contents,
        config=config,
    )
    return _parse_tool_call(response)


async def extract_order_from_text(text: str) -> dict[str, Any]:
    """Same as extract_order_from_audio but from a text message."""
    client = _client()
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_INSTRUCTION,
        tools=[_TOOL],
        tool_config=types.ToolConfig(
            function_calling_config=types.FunctionCallingConfig(
                mode="ANY",
                allowed_function_names=["criar_pedido"],
            )
        ),
        temperature=0.2,
    )
    response = await client.aio.models.generate_content(
        model=_model(),
        contents=text,
        config=config,
    )
    return _parse_tool_call(response)


async def transcribe_audio(audio_bytes: bytes, mime_type: str = "audio/webm") -> str:
    """Transcribe audio to text using Gemini multimodal."""
    client = _client()
    contents = [
        types.Content(
            role="user",
            parts=[
                types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
                types.Part.from_text(
                    text="Transcreva literalmente o áudio em português brasileiro. Responda APENAS com a transcrição, sem comentários."
                ),
            ],
        )
    ]
    config = types.GenerateContentConfig(temperature=0.0)
    response = await client.aio.models.generate_content(
        model=_model(),
        contents=contents,
        config=config,
    )
    text = getattr(response, "text", None) or ""
    return text.strip()


async def generate_response_message(
    task: dict[str, Any], operator_instruction: str | None = None
) -> str:
    """Generate a friendly customer-facing reply for a given task.

    If operator_instruction is provided (text or transcribed voice from the operator),
    the AI rewrites it into a polished, friendly message addressed to the customer,
    keeping the operator's intent.
    """
    client = _client()

    itens_txt = "\n".join(
        f"- {it.get('quantidade', 1)}x {it.get('nome', '')}"
        + (f" ({it.get('observacao')})" if it.get("observacao") else "")
        for it in (task.get("itens") or [])
    ) or "(nenhum item estruturado)"

    contexto = f"""Pedido do cliente:
Título: {task.get('titulo')}
Cliente: {task.get('cliente')}
Categoria: {task.get('categoria')}
Prioridade: {task.get('prioridade')}
Endereço: {task.get('endereco') or '-'}
Pagamento: {task.get('pagamento') or '-'}
Itens:
{itens_txt}
Transcrição original do cliente: "{task.get('transcricao')}"
Status atual: {task.get('status')}
"""

    if operator_instruction:
        prompt = f"""{contexto}

O lojista quer responder ao cliente. Mensagem/instrução do lojista (pode estar em linguagem informal, transcrita de voz):
\"\"\"{operator_instruction}\"\"\"

Reescreva isso como uma resposta curta (1-3 frases), educada, em português brasileiro, em primeira pessoa do lojista, falando diretamente com o cliente. Mantenha a intenção original. Retorne APENAS o texto da mensagem, sem aspas, sem prefixos."""
    else:
        prompt = f"""{contexto}

Escreva uma resposta curta (1-2 frases), educada e simpática, em português brasileiro, confirmando para o cliente que o pedido foi recebido e está sendo preparado. Inclua um tempo estimado plausível se fizer sentido. Retorne APENAS o texto da mensagem, sem aspas, sem prefixos."""

    config = types.GenerateContentConfig(temperature=0.4)
    response = await client.aio.models.generate_content(
        model=_model(),
        contents=prompt,
        config=config,
    )
    text = getattr(response, "text", None) or ""
    return text.strip().strip('"').strip("'")


def _parse_tool_call(response: Any) -> dict[str, Any]:
    candidates = getattr(response, "candidates", None) or []
    for cand in candidates:
        content = getattr(cand, "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            fc = getattr(part, "function_call", None)
            if fc and fc.name == "criar_pedido":
                args = fc.args
                if isinstance(args, str):
                    args = json.loads(args)
                return dict(args)
    logger.warning("No criar_pedido tool call in Gemini response: %s", response)
    return {
        "titulo": "Pedido (não estruturado)",
        "itens": [],
        "endereco": None,
        "pagamento": None,
        "prioridade": "normal",
        "categoria": "outro",
        "transcricao": "(falha ao interpretar)",
        "resposta_cliente": "Recebido! Vou verificar e te respondo já já.",
    }
