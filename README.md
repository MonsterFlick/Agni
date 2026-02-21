# **Agni – Local Automation Agent for Windows**

Agni is a local automation system that lets you control your Windows machine using natural language.
You send a simple text request, the system interprets your intent using a local AI model (Ollama), plans the action, executes it through a secure local agent, and returns structured logs.

Agni is designed for **offline automation**, **script execution**, and **safe natural-language control** of Windows systems.

---

## 🌟 **Core Features**

### **1. Natural Language → Windows Actions**

Agni converts user text into structured AI intent and turns that into safe executable commands.

Example:

```
"open notepad"
"play raftaar rap on youtube"
"run backup script"
```

### **2. Local Execution (Offline)**

All commands are executed by the **Agni Agent**, running locally on the machine.
No cloud calls. No external services.

### **3. Secure Command Pipeline**

* Commands validated before execution
* Blocked dangerous operations (format, diskpart, reg delete, rm -rf, shutdown)
* Script creation limited to a controlled folder
* Mandatory API key and agent key

### **4. Script Library**

Agni can create, save, and execute scripts stored in:

```
C:\Agni_scripts
```

Scripts may be CMD, PowerShell (`.ps1`), or VBS.

### **5. Error Recovery (AI Repair Loop)**

If a command fails, Agni can send the error back to the AI for intent correction and retry (up to 3 times).

### **6. Full Logging**

All executions are logged with timestamp, inputs, outputs, exit code, and status.

---

## 📂 **Project Structure**

```
C:\Agni
│   README.md
│   .gitignore
│
├── agni-api          # API server + AI planning + logging
│   ├── src
│   ├── package.json
│   └── .env
│
├── agni-agent        # Windows execution agent
│   ├── src
│   ├── package.json
│   └── .env
│
└── Agni_scripts      # Auto-created scripts folder
```

---

## 🚀 **How It Works (Architecture)**

```
User Request
     ↓
Agni API → AI Planner (Ollama) → Intent JSON
     ↓
Command Generator (safe conversion)
     ↓
Agni Agent (executes locally)
     ↓
Logs + Result → Back to User
```

Agni uses a deterministic command generator to avoid unsafe or malformed commands from the LLM.

---

## 🛠️ **Setup Instructions**

### **1. Install Prerequisites**

* Node.js **20 LTS**
* Ollama installed locally
* A supported model (e.g. `mistral:latest`)

### **2. Install dependencies**

API:

```
cd C:\Agni\agni-api
npm install
```

Agent:

```
cd C:\Agni\agni-agent
npm install
```

### **3. Configure `.env` files**

**agni-api/.env**

```
PORT=3000
API_KEY=your_api_key_here
AGENT_URL=http://localhost:4000
AGENT_KEY=agent_key_here
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=mistral:latest
DB_PATH=./agni.db
```

**agni-agent/.env**

```
PORT=4000
AGENT_KEY=agent_key_here
SCRIPTS_DIR=C:\\Agni_scripts
EXEC_TIMEOUT_MS=60000
```

### **4. Start the services**

Agent:

```
cd C:\Agni\agni-agent
npm start
```

API:

```
cd C:\Agni\agni-api
npm start
```

---

## 📡 **Example API Calls**

### **Open Notepad**

```
curl -X POST http://localhost:3000/v1/commands ^
 -H "x-api-key: yourkey" ^
 -H "Content-Type: application/json" ^
 -d "{\"prompt\":\"open notepad\"}"
```

### **Play YouTube video**

```
curl -X POST http://localhost:3000/v1/commands ^
 -H "x-api-key: yourkey" ^
 -H "Content-Type: application/json" ^
 -d "{\"prompt\":\"play raftaar rap on youtube\"}"
```

### **List scripts**

```
curl -H "x-api-key: yourkey" ^
 http://localhost:3000/v1/scripts
```

### **View logs**

```
curl -H "x-api-key: yourkey" ^
 http://localhost:3000/v1/logs
```

---

## 🔐 **Security**

Agni enforces strong safeguards:

* No destructive commands allowed
* Script execution limited to `C:\Agni_scripts`
* Mandatory API key + agent key
* AI never allowed to generate raw commands (intent-only mode recommended)

---

## 🧭 **Roadmap**

Planned improvements:

* Full intent-based planner
* Tool/function-calling AI
* Multi-agent workflow
* Windows Tray UI
* Voice activation
* Script descriptions and metadata
* Sandbox execution

---

## 📃 **License**

MIT License (recommended unless you specify otherwise).

---

## ✨ **Short GitHub Description**

Use this as your GitHub project tagline:

> **Agni is a local AI-powered automation assistant for Windows that converts natural language into safe, executable actions. Fully offline, secure, and scriptable.**




powershell -ExecutionPolicy Bypass -File C:\Agni\start-agni.ps1
