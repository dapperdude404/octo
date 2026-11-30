import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const source = file => readFileSync(resolve(root, 'ai-octopus-v2/web', file), 'utf8');
const html = source('index.html');
const script = source('src.js');
const css = source('style.css');
const paletteNames = ['aurora', 'plasma', 'solar', 'ocean', 'forest'];

test('every theme has a real option and the prior select remains for state compatibility', () => {
  for (const palette of paletteNames) {
    assert.match(html, new RegExp('data-palette-option="' + palette + '"'));
    assert.match(html, new RegExp('<option value="' + palette + '"'));
  }
  assert.match(html, /id="theme-picker-trigger"[^>]*aria-expanded="false"/);
  assert.match(html, /id="theme-picker-menu" hidden/);
  assert.match(html, /id="theme-picker-label"/);
  assert.match(html, /id="theme-palette"[^>]*tabindex="-1"/);
});

test('theme menu is keyboard-operable, dismissible, and persists existing palettes', () => {
  assert.match(script, /paletteTrigger\.addEventListener\('click'/);
  assert.match(script, /paletteMenu\.hidden = !opening/);
  assert.match(script, /paletteTrigger\.setAttribute\('aria-expanded', String\(opening\)\)/);
  assert.match(script, /button\.setAttribute\('aria-pressed'/);
  assert.match(script, /event\.key === 'Escape'/);
  assert.match(script, /event\.key === 'Tab'/);
  assert.match(script, /palettePicker\.contains\(event\.target\)/);
  assert.match(script, /writeSetting\('localStorage', 'octo_palette', palette\)/);
});

test('animations avoid layout changes and honor reduced-motion preferences', () => {
  assert.match(css, /@keyframes octo-hero-float/);
  assert.match(css, /@keyframes octo-soft-pulse/);
  assert.match(css, /@keyframes octo-card-sheen/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);
  assert.match(css, /\.theme-picker-menu\[hidden\] \{ display: none !important; \}/);
});

test('canonical web resources match all three public mirrors', () => {
  for (const file of ['index.html', 'src.js', 'style.css']) {
    for (const folder of ['app', 'docs', 'online']) {
      let mirror = readFileSync(resolve(root, folder, file), 'utf8');
      const canonical = source(file);
      if (file === 'index.html' && folder !== 'app') {
        mirror = mirror.replace('<meta charset="utf-8" /><meta name="octo-vendor-root" content="../app/vendor/" />', '<meta charset="utf-8" />');
      }
      assert.equal(mirror, canonical, folder + '/' + file + ' must match canonical');
    }
  }
});
