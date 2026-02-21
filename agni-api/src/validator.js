// validator.js — validate both old action shapes and new intent-derived actions where relevant
const forbiddenPatterns = [
  /\bformat\s+disk\b/i,
  /\bdiskpart\b/i,
  /\bshutdown\b/i,
  /\breboot\b/i,
  /\bdel\s+\/f\b/i,
  /\brmdir\b/i,
  /\brm\s+-rf\b/i,
  /\bremove-*\s+item\b/i,
  /\breg\s+delete\b/i,
  /\bformat\s+c:\b/i,
  /\bshutdown\.exe\b/i,
  /\bsc delete\b/i
];

function isSafeCommand(command) {
  if (!command || typeof command !== 'string') return false;
  for (const p of forbiddenPatterns) {
    if (p.test(command)) return false;
  }
  if (command.length > 20000) return false;
  return true;
}

// Validate pre-built action (what agent expects)
function validateAction(action) {
  if (!action || typeof action !== 'object') return { ok: false, reason: 'invalid_action' };
  const { action_type, lang, command, script_name, script_content } = action;
  if (!['execute', 'execute_script', 'create_script', 'timeout_execute'].includes(action_type)) {
    return { ok: false, reason: 'invalid_action_type' };
  }
  if (action_type === 'execute' && (!lang || !['cmd', 'powershell', 'vbs'].includes(lang))) {
    return { ok: false, reason: 'invalid_lang' };
  }
  if (action_type === 'execute' && !command) return { ok: false, reason: 'missing_command' };
  if ((action_type === 'execute_script' || action_type === 'create_script') && !script_name) return { ok: false, reason: 'missing_script_name' };
  if (action_type === 'create_script' && !script_content) return { ok: false, reason: 'missing_script_content' };
  if (command && !isSafeCommand(command)) return { ok: false, reason: 'unsafe_command' };
  if (script_content && !isSafeCommand(script_content)) return { ok: false, reason: 'unsafe_script_content' };
  return { ok: true };
}

module.exports = { validateAction, isSafeCommand };
