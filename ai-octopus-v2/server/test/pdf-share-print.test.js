import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const source = path => readFileSync(resolve(root, path), 'utf8');

test('Android PDF sharing grants read-only FileProvider access to scoped cache', () => {
  const native = source('ai-octopus-v2/native/android-src/OctoDocumentPlugin.java');
  const setup = source('ai-octopus-v2/scripts/android-icon.js');
  const paths = source('ai-octopus-v2/native/android-src/octo_share_paths.xml');
  assert.match(native, /void sharePdf\(PluginCall call\)/);
  assert.match(native, /FileProvider\.getUriForFile\(/);
  assert.match(native, /FLAG_GRANT_READ_URI_PERMISSION/);
  assert.match(native, /Intent\.ACTION_SEND/);
  assert.match(native, /Intent\.createChooser/);
  assert.match(paths, /<cache-path name="octo_share_pdfs" path="octo-shared\/"\s*\/>/);
  assert.match(setup, /octo_share_paths/);
  assert.match(setup, /android:exported="false"/);
  assert.doesNotMatch(native, /Uri\.fromFile|ACTION_SEND_MULTIPLE/);
});

test('Android PDF printing uses OS PrintManager rather than cloud service', () => {
  const native = source('ai-octopus-v2/native/android-src/OctoDocumentPlugin.java');
  assert.match(native, /void printPdf\(PluginCall call\)/);
  assert.match(native, /PrintManager/);
  assert.match(native, /PrintDocumentAdapter/);
  assert.match(native, /onWrite\(PageRange\[\] pages/);
  assert.match(native, /callback\.onWriteFinished/);
  assert.doesNotMatch(native, /https?:\/\/|OPENAI_API_KEY/);
});

test('PDF share and print buttons are connected in every web mirror', () => {
  const canonical = source('ai-octopus-v2/web/documents.js');
  const html = source('ai-octopus-v2/web/index.html');
  const vendor = source('ai-octopus-v2/web/vendor-loader.js');
  for (const id of ['doc-share', 'doc-print', 'pdf-tool-share', 'pdf-tool-print']) {
    assert.ok(html.includes('id="' + id + '"'));
    assert.ok(canonical.includes("$('" + id + "')"));
  }
  for (const method of ['sharePdf', 'printPdf']) assert.ok(vendor.includes(method));
  for (const mirror of ['app', 'docs', 'online']) {
    assert.equal(source(mirror + '/vendor-loader.js'), vendor);
    assert.equal(source(mirror + '/documents.js'), canonical);
  }
});
