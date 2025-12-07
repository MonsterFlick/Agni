const express = require('express');
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const router = express.Router();
const { plan } = require('./ollama');
const { validateAction } = require('./validator');

module.exports = ({ logger, agentUrl, agentKey }) => {
  // Basic API key middleware
  router.use((req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== process.env.API_KEY) return res.status(401).json({ error: 'unauthorized' });
    next();
  });

  router.post('/v1/commands', async (req, res) => {
    const { prompt, action: providedAction } = req.body || {};
    const id = uuidv4();
    const timestamp = Date.now();
    try {
      // 1) If client provided action JSON, validate and forward to agent.
      let action = providedAction;
      const scriptsList = await (async () => {
        // ask agent for scripts list
        try {
          const resp = await axios.get(`${agentUrl}/v1/scripts`, { headers: { 'x-agent-key': agentKey }, timeout: 3000 });
          return resp.data.scripts || [];
        } catch (e) {
          return [];
        }
      })();

      if (!action) {
        // Plan with Ollama
        action = await plan(prompt, scriptsList, null, { timeout: parseInt(process.env.MAX_PLAN_TIME_MS || 10000) });
      }

      // 2) Validate
      const v = validateAction(action);
      if (!v.ok) {
        await logger.insert.run({
          id, timestamp, user_prompt: prompt, action_json: JSON.stringify(action), executed_command: null,
          exit_code: null, stdout: null, stderr: v.reason, status: 'rejected'
        });
        return res.status(400).json({ error: 'invalid_action', reason: v.reason });
      }

      // 3) Forward to agent
      const agentResp = await axios.post(`${agentUrl}/v1/execute`, { action }, { headers: { 'x-agent-key': agentKey }, timeout: 120000 });
      const execResult = agentResp.data;
      await logger.insert.run({
        id, timestamp, user_prompt: prompt, action_json: JSON.stringify(action),
        executed_command: execResult.executed_command || null,
        exit_code: execResult.exit_code ?? null,
        stdout: execResult.stdout ?? null,
        stderr: execResult.stderr ?? null,
        status: execResult.success ? 'success' : 'failed'
      });
      return res.json({ id, action, result: execResult });
    } catch (e) {
      await logger.insert.run({
        id, timestamp, user_prompt: prompt, action_json: providedAction ? JSON.stringify(providedAction) : null,
        executed_command: null, exit_code: null, stdout: null, stderr: e.message, status: 'error'
      });
      return res.status(500).json({ error: 'internal_error', message: e.message });
    }
  });

  router.get('/v1/scripts', async (req, res) => {
    try {
      const resp = await axios.get(`${agentUrl}/v1/scripts`, { headers: { 'x-agent-key': agentKey }, timeout: 5000 });
      res.json(resp.data);
    } catch (e) {
      res.status(500).json({ error: 'agent_unreachable', message: e.message });
    }
  });

  router.get('/v1/logs', (req, res) => {
    const limit = Math.min(parseInt(req.query.limit || 100), 1000);
    const rows = logger.queryAll(limit);
    res.json({ logs: rows });
  });

  return router;
};
