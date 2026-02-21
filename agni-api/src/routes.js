// routes.js — updated to use intent-based planner + retry loop
const express = require('express');
const router = express.Router();
const { runWithRetries } = require('./retry-runner');

module.exports = ({ logger, agentUrl, agentKey }) => {
  // Basic API key middleware
  router.use((req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== process.env.API_KEY) return res.status(401).json({ error: 'unauthorized' });
    next();
  });

  router.post('/v1/commands', async (req, res) => {
    const { prompt, action: providedAction } = req.body || {};
    if (!prompt && !providedAction) return res.status(400).json({ error: 'missing_prompt_or_action' });

    try {
      // If client provided a full action (legacy), forward it directly after validation.
      if (providedAction) {
        const { validateAction } = require('./validator');
        const v = validateAction(providedAction);
        if (!v.ok) return res.status(400).json({ error: 'invalid_action', reason: v.reason });
        // forward to agent
        const axios = require('axios');
        const agentResp = await axios.post(`${agentUrl}/v1/execute`, { action: providedAction }, { headers: { 'x-agent-key': agentKey }, timeout: 120000 });
        const execResult = agentResp.data;
        // log
        await logger.insert.run({
          id: require('uuid').v4(),
          timestamp: Date.now(),
          user_prompt: prompt || '[direct-action]',
          action_json: JSON.stringify(providedAction),
          executed_command: execResult.executed_command || null,
          exit_code: execResult.exit_code ?? null,
          stdout: execResult.stdout ?? null,
          stderr: execResult.stderr ?? null,
          status: execResult.success ? 'success' : 'failed'
        });
        return res.json({ action: providedAction, result: execResult });
      }

      // Intent-based flow with retries
      const result = await runWithRetries(prompt, logger, agentUrl, agentKey);
      return res.json({ id: require('uuid').v4(), result });
    } catch (e) {
      // last-resort error log
      await logger.insert.run({
        id: require('uuid').v4(),
        timestamp: Date.now(),
        user_prompt: prompt || null,
        action_json: null,
        executed_command: null,
        exit_code: null,
        stdout: null,
        stderr: e.message,
        status: 'error'
      });
      return res.status(500).json({ error: 'internal_error', message: e.message });
    }
  });

  router.get('/v1/scripts', async (req, res) => {
    const axios = require('axios');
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
