// ollama.js — intent-only planner with robust JSON extraction
const axios = require('axios');

function extractJson(text) {
  // conservative: find first {...} and try to repair common LLM mistakes for simple intent JSON
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('no_json_found_in_ai_response');
  let jsonStr = text.slice(start, end + 1);

  // Minimal repairs suitable for simple intent objects (no commands included)
  jsonStr = jsonStr
    .replace(/[“”]/g, '"')                // smart quotes
    .replace(/'([^']*)'/g, '"$1"')        // single -> double quotes
    .replace(/,\s*([}\]])/g, '$1')        // trailing commas
    .replace(/"\s*\n\s*"/g, '",\n  "')     // missing commas between properties
    .trim();

  try {
    return JSON.parse(jsonStr);
  } catch (err) {
    throw new Error('json_parse_failed_after_repair: ' + err.message + '\nRAW=' + jsonStr);
  }
}

// Plan an intent from a user prompt. previousError may be null or an object with last attempt info.
async function planIntent(prompt, previousError = null, config = {}) {
  const system = `
You are Agni's intent extractor. Given a user's natural language request, respond ONLY with a JSON object (no explanatory text) using this schema:

{
  "intent": "open_app" | "open_website" | "play_youtube" | "create_script" | "execute_script" | "unknown",
  "target": "string (optional) - app name or short identifier",
  "url": "string (optional) - for open_website",
  "query": "string (optional) - search or video query for play_youtube",
  "script_name": "string (optional)",
  "script_content": "string (optional)",
  "delay": number (optional, seconds)
}

RULES:
- NEVER return raw commands or command syntax.
- Use "unknown" intent if you cannot map the request.
- If previousError is provided, use it to correct the intent (explain nothing; return corrected JSON only).
`;

  const url = `${process.env.OLLAMA_URL}/v1/chat/completions`;
  const payload = {
    model: process.env.OLLAMA_MODEL,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify({ prompt, previousError }) }
    ],
    max_tokens: 400,
    temperature: 0.0,
    stream: false
  };

  const resp = await axios.post(url, payload, { timeout: config.timeout || 15000 });
  const text = resp.data?.choices?.[0]?.message?.content || resp.data?.choices?.[0]?.text || '';

  if (!text) throw new Error('empty_ai_response');
  return extractJson(text);
}

module.exports = { planIntent };
