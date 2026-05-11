import anthropic

# usar settings global (no duplicar)
from main import settings

_client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

MODEL = "claude-sonnet-4-6"


def chat_with_context(user_message: str, db_context: str) -> str:
    system = f"""Eres el asistente de cocina de un restaurante colombiano.
Responde siempre en español colombiano, de forma concisa y práctica.

Contexto actual del restaurante:
{db_context}
"""
    message = _client.messages.create(
        model=MODEL,
        max_tokens=512,
        system=system,
        messages=[{"role": "user", "content": user_message}],
    )
    return message.content[0].text