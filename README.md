# grovecloud-test-agents

Testovací appka pro **Grove Cloud → AI Defender → záložka „AI agenti"**.

Tři agenti (`support-bot`, `billing-agent`, `research-crawler`) volají OpenAI,
každý s hlavičkou `x-grove-agent`. Defender preload (0.29.0+) ji přečte,
přiřadí volání agentovi a před odesláním ji odstraní. `research-crawler`
posílá záměrný prompt injection, ať je vidět i zásah.

## Nasazení v Grove Cloudu
1. Nasadit → tenhle repozitář (typ: API / backend, port 3000, start `npm start`).
2. Proměnné → `OPENAI_API_KEY` = tvůj klíč.
3. Nasadit teď.
4. Otevři `https://<adresa>/tick?n=5` — 15 volání modelu (~0,01 $).
5. Defender → **AI agenti**: tři karty, `research-crawler` má prompt_injection.

Bez `OPENAI_API_KEY` appka běží, ale endpointy vrací 503 a nic nevolá.
