"""Text-to-speech using Microsoft Edge TTS (free, no API key)."""
from __future__ import annotations

import edge_tts


DEFAULT_VOICE = "pt-BR-FranciscaNeural"


async def synthesize(text: str, voice: str = DEFAULT_VOICE) -> bytes:
    """Synthesize text to MP3 bytes using edge-tts."""
    communicate = edge_tts.Communicate(text, voice)
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            chunks.append(chunk["data"])
    return b"".join(chunks)
