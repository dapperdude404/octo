import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { EventEmitter } from 'node:events';
import { requestPythonAssistantReply } from '../src/python-assistant.js';

function stubSpawn(result) {
  return (_command, args, options) => {
    assert.equal(args[0], '-I');
    assert.ok(args[1].endsWith('python/assistant_service.py'));
    assert.equal(options.env.OPENAI_API_KEY, 'test-secret');
    assert.equal(options.env.OPENAI_MODEL, 'model-test');
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.kill = () => {};
    let input = '';
    child.stdin.on('data', chunk => { input += chunk; });
    child.stdin.on('finish', () => {
      assert.equal(JSON.parse(input).message, 'Hello OCTO');
      process.nextTick(() => {
        child.stdout.write(JSON.stringify(result));
        child.stdout.end();
        child.emit('close', 0);
      });
    });
    return child;
  };
}

test('Python assistant subprocess returns a bounded reply without leaking the model key in request body', async () => {
  const answer = await requestPythonAssistantReply({message: 'Hello OCTO'}, {
    apiKey: 'test-secret', model: 'model-test',
    spawnProcess: stubSpawn({reply: ' Hello from Python '})
  });
  assert.equal(answer, 'Hello from Python');
});

test('Python assistant maps worker errors to HTTP status', async () => {
  await assert.rejects(requestPythonAssistantReply({message: 'Hello OCTO'}, {
    apiKey: 'test-secret', model: 'model-test',
    spawnProcess: stubSpawn({error: 'Rate limit reached.', status: 429})
  }), {status: 429});
});

test('Python engine refuses missing keys and oversized payloads', async () => {
  await assert.rejects(requestPythonAssistantReply({message: 'Hi'}, {apiKey: ''}), {status: 503});
  await assert.rejects(requestPythonAssistantReply({message: 'x'.repeat(24001)}, {apiKey: 'test-secret'}), {status: 400});
});

test('Python service missing from host fails with a controlled error', async () => {
  await assert.rejects(requestPythonAssistantReply({message: 'Hi'}, {
    apiKey: 'test-secret', model: 'model-test', pythonExecutable: 'nonexistent-octo-python-binary'
  }), {status: 503});
});

test('Python assistant logs only vetted diagnostics and keeps client failures identical', async () => {
  const message = 'Assistant model credentials were rejected. Contact the administrator.';
  const logs = [];
  for (const [provider_status, provider_request_id] of [[401, 'req_abc123'], [403, 'req_bad\n']]) {
    await assert.rejects(requestPythonAssistantReply({message: 'Hello OCTO'}, {
      apiKey: 'test-secret', model: 'model-test',
      spawnProcess: stubSpawn({error: message, status: 503, provider_status, provider_request_id, raw: 'secret-provider-body'}),
      warn: (...args) => logs.push(args)
    }), error => error.status === 503 && error.message === message &&
      !('providerStatus' in error) && !('providerRequestId' in error));
  }
  assert.deepEqual(logs, [
    ['OCTO Python assistant: provider rejected request', {providerStatus: 401, providerRequestId: 'req_abc123'}],
    ['OCTO Python assistant: provider rejected request', {providerStatus: 403}]
  ]);
});
