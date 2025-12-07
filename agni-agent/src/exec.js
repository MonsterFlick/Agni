// Responsible for executing safe commands on Windows.
// IMPORTANT SAFETY NOTE:
// - This file enforces a conservative blacklist: disk formatting, diskpart, registry delete, rm -rf, shutdown, sc delete, etc.
// - If you need to add allowed commands, do it deliberately.
// - The agent runs as the user that starts it — avoid running as Admin/System unless you know the implications.

const { spawn } = require('child_process');
const path = require('path');

const forbidden = [
  /\bformat\b/i,
  /\bdiskpart\b/i,
  /\bshutdown\b/i,
  /\breboot\b/i,
  /\brm\s+-rf\b/i,
  /\bdel\s+\/f\b/i,
  /\breg\s+delete\b/i,
  /\bsc\s+delete\b/i,
  /\bshutdown\.exe\b/i,
  /\bpowercfg\s+\/hibernate\b/i
];

function isSafe(text) {
  if (!text) return false;
  for (const p of forbidden) if (p.test(text)) return false;
  if (text.length > 10000) return false;
  return true;
}

function runCommandWindows(lang, command, timeoutMs, cwd, cb) {
  if (!isSafe(command)) return cb(new Error('unsafe_command_detected'));
  // lang: cmd | powershell | vbs
  if (lang === 'vbs') {
    // write to temp file and run cscript
    const tmp = path.join(cwd || process.cwd(), `agni_vbs_${Date.now()}.vbs`);
    require('fs').writeFileSync(tmp, command, 'utf8');
    const child = spawn('cscript', ['//Nologo', tmp], { windowsHide: true });
    handleChild(child, tmp, timeoutMs, cb);
    return;
  }
  if (lang === 'powershell') {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { windowsHide: true });
    handleChild(child, null, timeoutMs, cb);
    return;
  }
  // default cmd
  const child = spawn('cmd.exe', ['/c', command], { windowsHide: true });
  handleChild(child, null, timeoutMs, cb);
}

function handleChild(child, tempFile, timeoutMs, cb) {
  let stdout = '';
  let stderr = '';
  let finished = false;
  const killTimer = setTimeout(() => {
    try { child.kill('SIGKILL'); } catch (_) {}
    if (!finished) {
      finished = true;
      if (tempFile) try { require('fs').unlinkSync(tempFile); } catch (_) {}
      cb(null, { success: false, exit_code: null, stdout, stderr: (stderr || '') + '\n[killed:timeout]' });
    }
  }, timeoutMs || 60000);

  child.stdout.on('data', (d) => { stdout += d.toString(); if (stdout.length > 200000) stdout = stdout.slice(-200000); });
  child.stderr.on('data', (d) => { stderr += d.toString(); if (stderr.length > 200000) stderr = stderr.slice(-200000); });

  child.on('error', (err) => {
    if (finished) return;
    finished = true;
    clearTimeout(killTimer);
    if (tempFile) try { require('fs').unlinkSync(tempFile); } catch (_) {}
    cb(err);
  });

  child.on('close', (code) => {
    if (finished) return;
    finished = true;
    clearTimeout(killTimer);
    if (tempFile) try { require('fs').unlinkSync(tempFile); } catch (_) {}
    cb(null, { success: code === 0, exit_code: code, stdout, stderr });
  });
}

module.exports = { runCommandWindows };
