CREATE TABLE IF NOT EXISTS logs (
  id TEXT PRIMARY KEY,
  timestamp INTEGER,
  user_prompt TEXT,
  action_json TEXT,
  executed_command TEXT,
  exit_code INTEGER,
  stdout TEXT,
  stderr TEXT,
  status TEXT
);
