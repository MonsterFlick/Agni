const axios = require("axios");

// Extract first valid JSON object from text, even if surrounded by extra text
function extractJson(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("no_json_found_in_ai_response");
  }

  let jsonStr = text.slice(start, end + 1);

  // 1) Fix unquoted keys: action_type: → "action_type":
  jsonStr = jsonStr.replace(/(\w+)\s*:/g, '"$1":');

  // 2) Fix single quotes → double quotes
  jsonStr = jsonStr.replace(/'([^']*)'/g, '"$1"');

  // 3) Remove smart quotes
  jsonStr = jsonStr.replace(/[“”]/g, '"');

  // 4) Fix trailing commas before } or ]
  jsonStr = jsonStr.replace(/,\s*([}\]])/g, "$1");

  // 5) *** FIX MISSING COMMAS BETWEEN PROPERTIES ***
  // Turns:
  //   "value"
  //   "nextKey":
  // INTO:
  //   "value",
  //   "nextKey":
  jsonStr = jsonStr.replace(/"\s*\n\s*"/g, '",\n  "');

  // 6) Also fix this variant:
  // "value""nextKey": → "value","nextKey":
  jsonStr = jsonStr.replace(/"\s*"\s*"/g, '","');

  // 7) Clean double newlines
  jsonStr = jsonStr.replace(/\n\s*\n/g, "\n");

  jsonStr = jsonStr.trim();

  try {
    return JSON.parse(jsonStr);
  } catch (err) {
    throw new Error(
      "json_parse_failed_after_repair: " + err.message + "\nRAW=" + jsonStr
    );
  }
}



async function plan(prompt, scriptsList = [], previousErrors = null, config = {}) {
  const system = `
You are Agni's planner. Respond ONLY with a JSON object matching this schema:

{
  "action_type": "execute" | "execute_script" | "create_script" | "timeout_execute",
  "lang": "cmd" | "powershell" | "vbs",
  "command_tokens": [ "string", ... ] (optional),
  "script_name": "string (optional)",
  "script_content": "string (optional)",
  "delay_seconds": number (optional)
}

IMPORTANT RULES:
- DO NOT return a "command" string.
- ALWAYS return "command_tokens" as an array of strings.
- Each token must be a separate array element.
- Tokens MUST NOT include quotes or escape characters.
- For example:
  ["Start-Process", "https://youtube.com/watch?v=abc123"]

No explanation, no extra text, JSON only.
`;


  const url = `${process.env.OLLAMA_URL}/v1/chat/completions`;

  const payload = {
    model: process.env.OLLAMA_MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt }
    ],
    max_tokens: 800,
    temperature: 0.1,
    stream: false
  };

  const resp = await axios.post(url, payload, { timeout: config.timeout || 15000 });

  const text =
    resp.data?.choices?.[0]?.message?.content?.trim() ||
    resp.data?.choices?.[0]?.text ||
    "";

  if (!text) throw new Error("empty_ai_response");

  // This fixes your error
  return extractJson(text);
}

module.exports = { plan };
