require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const { init } = require('./logger');
const createRoutes = require('./routes');
const path = require('path'); 

const PORT = process.env.PORT || 3000;
const AGENT_URL = process.env.AGENT_URL || 'http://localhost:4000';
const AGENT_KEY = process.env.AGENT_KEY || 'agent_key';

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'agni.db');

const logger = init(dbPath, path.join(__dirname, '..', 'migrations'));

const app = express();
app.use(bodyParser.json({ limit: '1mb' }));



// Serve ChatGPT Action files
app.get('/.well-known/ai-plugin.json', (req, res) => {
  res.sendFile(path.join(__dirname, '..', '.well-known', 'ai-plugin.json'));
});

app.get('/.well-known/openapi.yaml', (req, res) => {
  res.sendFile(path.join(__dirname, '..', '.well-known', 'openapi.yaml'));
});

app.use((req, res, next) => {
  // Basic API info endpoint
  if (req.path === '/') return res.json({ service: 'agni-api', version: '1.0.0' });
  next();
});

app.use(async (req, res, next) => {
  // quick health check for agent
  res.setHeader('x-agni-api', '1');
  next();
});

app.use('/', createRoutes({ logger, agentUrl: AGENT_URL, agentKey: AGENT_KEY }));

app.listen(PORT, () => {
  console.log(`Agni API listening on ${PORT}`);
  console.log(`Using agent at ${AGENT_URL}`);
});
