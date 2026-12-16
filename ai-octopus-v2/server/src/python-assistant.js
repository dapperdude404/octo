import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../python/assistant_service.py', import.meta.url));

/**
 * Run the Python provider bridge inside the backend process boundary.
 * Only the already-authenticated Node API invokes this. Do not expose Python
 * as an unauthenticated network service or send server credentials to Android.
 */
export async function requestPythonAssistantReply(input, {
  apiKey, model, pythonExecutable = 'python3', spawnProcess = spawn, timeoutMs = 34000, warn = console.warn
} = {}) {
  if (!apiKey) throw Object.assign(Error('Connected AI needs a model key on the server.'), {status: 503});
  const payload = JSON.stringify(input);
  if (Buffer.byteLength(payload, 'utf8') > 24000) {
    throw Object.assign(Error('Assistant request is too large.'), {status: 400});
  }
  return await new Promise((resolve, reject) => {
    let settled = false;
    let stdout = '';
    let timer;
    const finish = (error, reply) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(reply);
    };
    const failure = (message, status = 502) => Object.assign(Error(message), {status});
    let child;
    try {
      child = spawnProcess(pythonExecutable, ['-I', script], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {...process.env, OPENAI_API_KEY: apiKey, OPENAI_MODEL: model}
      });
    } catch {
      finish(failure('The Python assistant service could not start.', 503));
      return;
    }
    timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish(failure('The Python assistant timed out. Try again.', 504));
    }, timeoutMs);
    child.on('error', () => finish(failure('The Python assistant service is unavailable.', 503)));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      stdout += chunk;
      if (Buffer.byteLength(stdout, 'utf8') > 65536) {
        child.kill('SIGKILL');
        finish(failure('Python assistant returned too much data.'));
      }
    });
    child.on('close', code => {
      if (settled) return;
      if (code !== 0) return finish(failure('The Python assistant process exited unexpectedly.'));
      let result;
      try { result = JSON.parse(stdout); } catch {
        return finish(failure('The Python assistant returned an invalid response.'));
      }
      if (typeof result.error === 'string') {
        if (result.status === 503 && (result.provider_status === 401 || result.provider_status === 403)) {
          // Never log worker output, headers, prompts, or credentials.
          const diagnostic = {providerStatus: result.provider_status};
          if (typeof result.provider_request_id === 'string' &&
              /^req_[A-Za-z0-9]{1,96}$/.test(result.provider_request_id) &&
              !/[\r\n]/.test(result.provider_request_id)) {
            diagnostic.providerRequestId = result.provider_request_id;
          }
          warn('OCTO Python assistant: provider rejected request', diagnostic);
        }
        const allowed = [400, 429, 502, 503, 504];
        return finish(failure(result.error, allowed.includes(result.status) ? result.status : 502));
      }
      if (typeof result.reply !== 'string' || !result.reply.trim()) {
        return finish(failure('The assistant provider returned an empty reply.'));
      }
      finish(null, result.reply.trim().slice(0, 16000));
    });
    child.stdin.on('error', () => {}); // Reported by close/error; prevent EPIPE crash.
    child.stdin.end(payload + '\n');
  });
}
