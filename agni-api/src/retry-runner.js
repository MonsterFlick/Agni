// retry-runner.js
const { planIntent } = require('./ollama');
const { validateIntent } = require('./intent');
const { intentToAction } = require('./commander');
const axios = require('axios');

const MAX_ATTEMPTS = 3;

async function executeActionOnAgent(action, agentUrl, agentKey) {
  const resp = await axios.post(`${agentUrl}/v1/execute`, { action }, { headers: { 'x-agent-key': agentKey }, timeout: 120000 });
  return resp.data;
}

// runWithRetries: prompt = user prompt string; logger to write logs; agentUrl/agentKey info.
// logger expected to have insert.run prepared statement.
async function runWithRetries(prompt, logger, agentUrl, agentKey) {
  let attempts = 0;
  let lastErrorContext = null;
  let finalResult = null;
  let lastIntent = null;
  const id = require('uuid').v4();
  const timestamp = Date.now();

  while (attempts < MAX_ATTEMPTS) {
    attempts++;
    // Ask AI for intent (give previous error if exists)
    let intent;
    try {
      intent = await planIntent(prompt, lastErrorContext, { timeout: 15000 });
    } catch (e) {
      // planning failed
      await logger.insert.run({
        id: id + '-plan-' + attempts,
        timestamp: Date.now(),
        user_prompt: prompt,
        action_json: null,
        executed_command: null,
        exit_code: null,
        stdout: null,
        stderr: 'plan_error:' + e.message,
        status: 'plan_error'
      });
      lastErrorContext = { error: 'plan_error', message: e.message };
      continue; // try again up to MAX_ATTEMPTS
    }

    // Validate intent
    const v = validateIntent(intent);
    if (!v.ok) {
      await logger.insert.run({
        id: id + '-invalidintent-' + attempts,
        timestamp: Date.now(),
        user_prompt: prompt,
        action_json: JSON.stringify(intent),
        executed_command: null,
        exit_code: null,
        stdout: null,
        stderr: 'invalid_intent:' + v.reason,
        status: 'invalid_intent'
      });
      lastErrorContext = { error: 'invalid_intent', reason: v.reason, intent };
      continue;
    }

    lastIntent = intent;

    // Convert intent -> action
    let action;
    try {
      action = intentToAction(intent);
    } catch (e) {
      await logger.insert.run({
        id: id + '-convert-' + attempts,
        timestamp: Date.now(),
        user_prompt: prompt,
        action_json: JSON.stringify(intent),
        executed_command: null,
        exit_code: null,
        stdout: null,
        stderr: 'convert_error:' + e.message,
        status: 'convert_error'
      });
      lastErrorContext = { error: 'convert_error', message: e.message, intent };
      continue;
    }

    // Log planned action before execution
    await logger.insert.run({
      id: id + '-planlog-' + attempts,
      timestamp: Date.now(),
      user_prompt: prompt,
      action_json: JSON.stringify({ intent, action }),
      executed_command: null,
      exit_code: null,
      stdout: null,
      stderr: null,
      status: 'planned'
    });

    // Execute on agent
    try {
      const execResult = await executeActionOnAgent(action, agentUrl, agentKey);

      // Log execution
      await logger.insert.run({
        id: id + '-exec-' + attempts,
        timestamp: Date.now(),
        user_prompt: prompt,
        action_json: JSON.stringify({ intent, action }),
        executed_command: execResult.executed_command || (action.command || null),
        exit_code: execResult.exit_code ?? null,
        stdout: execResult.stdout ?? null,
        stderr: execResult.stderr ?? null,
        status: execResult.success ? 'success' : 'failed'
      });

      if (execResult.success) {
        finalResult = { attempts, intent, action, execResult, success: true };
        break;
      } else {
        // Prepare failure context to send back to AI for repair next round
        lastErrorContext = {
          attempt: attempts,
          intent,
          action,
          execResult
        };
        // continue to next attempt
      }
    } catch (e) {
      await logger.insert.run({
        id: id + '-execerror-' + attempts,
        timestamp: Date.now(),
        user_prompt: prompt,
        action_json: JSON.stringify({ intent, action }),
        executed_command: action.command || null,
        exit_code: null,
        stdout: null,
        stderr: 'agent_comm_error:' + e.message,
        status: 'agent_error'
      });
      lastErrorContext = { error: 'agent_comm_error', message: e.message, intent, action };
      // try again
    }
  } // end attempts

  if (!finalResult) {
    // exhausted attempts
    finalResult = { attempts, intent: lastIntent, success: false, lastErrorContext };
  }

  return finalResult;
}

module.exports = { runWithRetries };
