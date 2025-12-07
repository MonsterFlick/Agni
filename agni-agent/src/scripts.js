// operations to list, create, check script files.
const fs = require('fs');
const path = require('path');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function listScripts(scriptsDir) {
  ensureDir(scriptsDir);
  return fs.readdirSync(scriptsDir).filter(f => fs.statSync(path.join(scriptsDir, f)).isFile());
}

function readScript(scriptsDir, name) {
  const full = path.join(scriptsDir, name);
  if (!fs.existsSync(full)) throw new Error('script_not_found');
  return fs.readFileSync(full, 'utf8');
}

function createScript(scriptsDir, name, content) {
  ensureDir(scriptsDir);
  const safeName = name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const full = path.join(scriptsDir, safeName);
  if (fs.existsSync(full)) throw new Error('script_exists');
  fs.writeFileSync(full, content, { encoding: 'utf8', mode: 0o755 });
  return safeName;
}

module.exports = { listScripts, readScript, createScript, ensureDir };
