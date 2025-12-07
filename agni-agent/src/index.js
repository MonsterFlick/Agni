require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const { listScripts, readScript, createScript, ensureDir } = require('./scripts');
const { runCommandWindows } = require('./exec');
const path = require('path');
const fs = require('fs');

const PORT = process.env.PORT || 4000;
const AGENT_KEY = process.env.AGENT_KEY || 'agent_key';
const SCRIPTS_DIR = process.env.SCRIPTS_DIR || 'C:\\Agni_scripts';
const EXEC_TIMEOUT_MS = parseInt(process.env.EXEC_TIMEOUT_MS || '60000');

ensureDir(SCRIPTS_DIR);

const app = express();
app.use(bodyParser.json({ limit: '2mb' }));

// auth
app.use((req, res, next) => {
  const key = req.headers['x-agent-key'];
  if (!key || key !== AGENT_KEY) return res.status(401).json({ error: 'unauthorized' });
  next();
});

app.get('/', (req, res) => res.json({ service: 'agni-agent', version: '1.0.0' }));

app.get('/v1/scripts', (req, res) => {
  try {
    const files = listScripts(SCRIPTS_DIR);
    res.json({ scripts: files });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/v1/execute', async (req, res) => {
  const { action } = req.body;
  if (!action) return res.status(400).json({ error: 'missing_action' });
  try {
    if (action.action_type === 'create_script') {
      const name = createScript(SCRIPTS_DIR, action.script_name, action.script_content);
      return res.json({ success: true, message: 'created', script_name: name });
    }

    if (action.action_type === 'execute_script') {
      const scriptName = action.script_name;
      const content = readScript(SCRIPTS_DIR, scriptName);
      // infer language by extension if not provided
      const ext = path.extname(scriptName).toLowerCase();
      const lang = action.lang || (ext === '.ps1' ? 'powershell' : ext === '.vbs' ? 'vbs' : 'cmd');
      const delay = action.delay_seconds || 0;
      setTimeout(() => {
        runCommandWindows(lang, content, EXEC_TIMEOUT_MS, SCRIPTS_DIR, (err, r) => {
          if (err) return res.json({ success: false, error: err.message });
          return res.json({ success: r.success, exit_code: r.exit_code, stdout: r.stdout, stderr: r.stderr, executed_command: `script:${scriptName}` });
        });
      }, delay * 1000);
      return; // response will be sent inside callback
    }

    // execute or timeout_execute
    const lang = action.lang || 'cmd';
    const cmd = action.command;
    const delay = action.delay_seconds || 0;
    setTimeout(() => {
      runCommandWindows(lang, cmd, EXEC_TIMEOUT_MS, SCRIPTS_DIR, (err, r) => {
        if (err) return res.json({ success: false, error: err.message });
        return res.json({ success: r.success, exit_code: r.exit_code, stdout: r.stdout, stderr: r.stderr, executed_command: cmd });
      });
    }, delay * 1000);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`Agni Agent listening on ${PORT}`);
  console.log(`Scripts dir: ${SCRIPTS_DIR}`);
});
