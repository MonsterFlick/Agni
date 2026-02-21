// intent.js — validate intent objects returned from the LLM
const allowedIntents = new Set([
  'open_app', 'open_website', 'play_youtube',
  'create_script', 'execute_script', 'unknown'
]);

function validateIntent(intent) {
  if (!intent || typeof intent !== 'object') return { ok: false, reason: 'invalid_intent' };
  if (!intent.intent || typeof intent.intent !== 'string') return { ok: false, reason: 'missing_intent' };
  if (!allowedIntents.has(intent.intent)) return { ok: false, reason: 'invalid_intent_type' };

  // Basic checks per intent
  switch (intent.intent) {
    case 'open_app':
      if (!intent.target) return { ok: false, reason: 'missing_target' };
      break;
    case 'open_website':
      if (!intent.url) return { ok: false, reason: 'missing_url' };
      break;
    case 'play_youtube':
      if (!intent.query) return { ok: false, reason: 'missing_query' };
      break;
    case 'create_script':
      if (!intent.script_name || !intent.script_content) return { ok: false, reason: 'missing_script' };
      break;
    case 'execute_script':
      if (!intent.script_name) return { ok: false, reason: 'missing_script_name' };
      break;
    case 'unknown':
      // allowed, no extra fields required
      break;
    default:
      return { ok: false, reason: 'unsupported_intent' };
  }

  if (intent.delay && (typeof intent.delay !== 'number' || intent.delay < 0 || intent.delay > 3600)) {
    return { ok: false, reason: 'invalid_delay' };
  }

  return { ok: true };
}

module.exports = { validateIntent, allowedIntents };
