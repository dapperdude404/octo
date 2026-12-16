import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const resources = fileURLToPath(new URL('../android/app/src/main/res/', import.meta.url));
const icon = new URL('../web/assets/octo-icon.png', import.meta.url);
const foreground = new URL('../web/assets/octo-foreground.png', import.meta.url);

for (const folder of await readdir(resources)) {
  if (!/^mipmap-(mdpi|hdpi|xhdpi|xxhdpi|xxxhdpi)$/.test(folder)) continue;
  for (const [name, source] of [
    ['ic_launcher.png', icon],
    ['ic_launcher_round.png', icon],
    ['ic_launcher_foreground.png', foreground]
  ]) {
    await copyFile(source, join(resources, folder, name));
  }
}

await writeFile(join(resources, 'values', 'octo_launcher.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="octo_launcher_background">#202440</color></resources>\n');
const adaptive = join(resources, 'mipmap-anydpi-v26');
await mkdir(adaptive, { recursive: true });
const xml = '<?xml version="1.0" encoding="utf-8"?>\n'
  + '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
  + '    <background android:drawable="@color/octo_launcher_background" />\n'
  + '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n'
  + '</adaptive-icon>\n';
for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  await writeFile(join(adaptive, name), xml);
}
for (const name of ['MainActivity.java', 'OctoDocumentPlugin.java', 'OctoOfflinePlugin.kt']) {
  await copyFile(new URL('../native/android-src/' + name, import.meta.url),
    new URL('../android/app/src/main/java/com/octoai/app/' + name, import.meta.url));
}
// Share PDFs only through scoped, temporary FileProvider content URIs.
await mkdir(join(resources, 'xml'), {recursive: true});
await copyFile(new URL('../native/android-src/octo_share_paths.xml', import.meta.url),
  join(resources, 'xml', 'octo_share_paths.xml'));
const manifest = new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url);
let manifestXml = await readFile(manifest, 'utf8');
if (!manifestXml.includes('android:name="androidx.core.content.FileProvider"')) {
  manifestXml = manifestXml.replace('</application>',
    '    <provider android:name="androidx.core.content.FileProvider"\\n'
    + '        android:authorities="${applicationId}.octo.files"\\n'
    + '        android:exported="false" android:grantUriPermissions="true">\\n'
    + '        <meta-data android:name="android.support.FILE_PROVIDER_PATHS"\\n'
    + '            android:resource="@xml/octo_share_paths" />\\n'
    + '    </provider>\\n</application>');
  await writeFile(manifest, manifestXml);
}
if (!manifestXml.includes('android:name="libOpenCL.so"')) {
  // Optional vendor graphics libraries: don't prevent installation on CPU-only phones.
  manifestXml = manifestXml.replace('</application>',
    '    <uses-native-library android:name="libvndksupport.so" android:required="false" />\n'
    + '    <uses-native-library android:name="libOpenCL.so" android:required="false" />\n'
    + '</application>');
  await writeFile(manifest, manifestXml);
}
if (!manifestXml.includes('android.permission.CAMERA')) {
  await writeFile(manifest, manifestXml.replace('</manifest>',
    '    <uses-permission android:name="android.permission.CAMERA" />\n'
    + '    <uses-feature android:name="android.hardware.camera.any" android:required="false" />\n</manifest>'));
}
// The offline model runtime is an opt-in Android-only dependency. No models are bundled.
const rootGradle = new URL('../android/build.gradle', import.meta.url);
let rootSource = await readFile(rootGradle, 'utf8');
if (!rootSource.includes('org.jetbrains.kotlin:kotlin-gradle-plugin')) {
  rootSource += "\n// OCTO offline model bridge\nbuildscript { dependencies { classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:2.3.0' } }\n";
  await writeFile(rootGradle, rootSource);
}
const appGradle = new URL('../android/app/build.gradle', import.meta.url);
let appSource = await readFile(appGradle, 'utf8');
if (!appSource.includes("apply plugin: 'org.jetbrains.kotlin.android'")) {
  appSource += "\n// OCTO on-device AI: inference is local and requires a user-imported model.\n"
    + "apply plugin: 'org.jetbrains.kotlin.android'\n"
    + "dependencies { implementation 'com.google.ai.edge.litertlm:litertlm-android:0.18.0' }\n";
  await writeFile(appGradle, appSource);
}
console.log('Octo Studio launcher, file saving and offline model bridge are ready.');
