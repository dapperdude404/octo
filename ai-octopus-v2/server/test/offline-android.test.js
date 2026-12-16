import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = path => readFileSync(resolve(root, path), 'utf8');

test('Android offline chatbot is registered as a native Capacitor plugin', () => {
  const main = read('ai-octopus-v2/native/android-src/MainActivity.java');
  const setup = read('ai-octopus-v2/scripts/android-icon.js');
  const native = read('ai-octopus-v2/native/android-src/OctoOfflinePlugin.kt');
  assert.match(main, /registerPlugin\(OctoOfflinePlugin\.class\)/);
  assert.match(setup, /OctoOfflinePlugin\.kt/);
  assert.match(setup, /litertlm-android:0\.18\.0/);
  for (const entry of ['fun status(', 'fun selectModel(', 'fun chat(', 'fun clearChat(']) assert.ok(native.includes(entry));
  assert.match(native, /Backend\.CPU\(\)/);
  assert.match(native, /createConversation/);
  assert.match(native, /sendMessage\(message\)/);
  assert.doesNotMatch(native, /https?:\/\/|OPENAI_API_KEY|fetch\(/);
});

test('offline mode is part of the existing AI Assistant UI, not a separate screen', () => {
  const html = read('ai-octopus-v2/web/index.html');
  const script = read('ai-octopus-v2/web/assistant.js');
  assert.match(html, /<option value="offline">Offline AI \(Android\)<\/option>/);
  assert.match(html, /id="assistant-offline-install"/);
  assert.match(html, /id="assistant-offline-model-help"/);
  assert.match(script, /result\.backend/);
  assert.match(script, /result\.generationMs/);
  assert.match(script, /result\.loadMs/);
  assert.match(script, /window\.Capacitor\?\.Plugins\?\.OctoOffline/);
  assert.match(script, /nativeOffline\(\)\.selectModel\(\)/);
  assert.match(script, /nativeOffline\(\)\.chat\(\{message: localPrompt\}\)/);
  assert.match(script, /nativeOffline\(\)\.clearChat\(\)/);
  assert.match(script, /mode === 'connected'/);
  assert.match(script, /mode === 'local'/);
});

test('offline app files match canonical web mirrors', () => {
  for (const file of ['assistant.js', 'index.html']) {
    const canonical = read('ai-octopus-v2/web/' + file);
    for (const folder of ['app', 'docs', 'online']) {
      let mirror = read(folder + '/' + file);
      if (file === 'index.html' && folder !== 'app') {
        mirror = mirror.replace('<meta charset="utf-8" /><meta name="octo-vendor-root" content="../app/vendor/" />', '<meta charset="utf-8" />');
      }
      assert.equal(mirror, canonical, folder + '/' + file);
    }
  }
});
