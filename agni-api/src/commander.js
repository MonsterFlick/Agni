// commander.js — converts validated intent -> executable action JSON that agent understands
// action JSON schema expected by agent:
// {
//   action_type: "execute" | "execute_script" | "create_script" | "timeout_execute",
//   lang: "cmd" | "powershell" | "vbs",
//   command: "string" (for execute),
//   script_name: "...", script_content: "...", delay_seconds: number
// }

function safeEscapePowerShellArg(s) {
  // wrap in double-quotes and escape inner double-quotes
  if (typeof s !== 'string') return '""';
  return `"${s.replace(/"/g, '\\"')}"`;
}

function intentToAction(intent) {
  if (!intent || typeof intent !== 'object') throw new Error('invalid_intent');

  switch (intent.intent) {
    case 'open_app': {
      const target = intent.target;
      // simple mapping: start <target>
      return {
        action_type: 'execute',
        lang: 'cmd',
        command: `start ${target}`,
        delay_seconds: intent.delay || 0
      };
    }

    case 'open_website': {
      const url = intent.url;
      return {
        action_type: 'execute',
        lang: 'powershell',
        command: `Start-Process ${safeEscapePowerShellArg(url)}`,
        delay_seconds: intent.delay || 0
      };
    }

    case 'play_youtube': {
    const q = intent.query.trim();

    // If the query LOOKS like a direct YouTube video ID, open the video directly
    const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;

    let url;
    if (videoIdPattern.test(q)) {
      // direct video
      url = `https://www.youtube.com/watch?v=${q}`;
    } else {
      // search query
      const encoded = encodeURIComponent(q);
      url = `https://www.youtube.com/results?search_query=${encoded}`;
    }

    return {
      action_type: 'execute',
      lang: 'powershell',
      command: `Start-Process ${safeEscapePowerShellArg(url)}`,
      delay_seconds: intent.delay || 0
    };
}


    case 'create_script': {
      return {
        action_type: 'create_script',
        lang: intent.lang || 'powershell',
        script_name: intent.script_name,
        script_content: intent.script_content
      };
    }

    case 'execute_script': {
      return {
        action_type: 'execute_script',
        lang: intent.lang || 'powershell',
        script_name: intent.script_name,
        delay_seconds: intent.delay || 0
      };
    }
    

    case 'unknown':
    default:
      // fallback: echo the original prompt using cmd
      return {
        action_type: 'execute',
        lang: 'cmd',
        command: `echo Unknown request`,
        delay_seconds: 0
      };
  }
}

module.exports = { intentToAction };
