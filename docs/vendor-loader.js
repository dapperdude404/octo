const canonicalOnPages = new URL('./', import.meta.url).pathname.endsWith('/ai-octopus-v2/web/');
const assetBase = new URL(
  document.querySelector('meta[name="octo-vendor-root"]')?.content || (canonicalOnPages ? '../../app/vendor/' : './vendor/'),
  document.baseURI
);
const scripts = new Map();

export function vendorUrl(path) {
  return new URL(path, assetBase).href;
}

export function loadVendor(path, globalName) {
  if (!scripts.has(path)) {
    const pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = vendorUrl(path);
      script.onload = () => {
        if (globalThis[globalName]) resolve(globalThis[globalName]);
        else reject(new Error('Could not start ' + globalName + '.'));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Could not load ' + globalName + '. Check the workspace connection and try again.'));
      };
      document.head.append(script);
    });
    scripts.set(path, pending);
    pending.catch(() => scripts.delete(path));
  }
  return scripts.get(path);
}

function nativeDocument() {
  const capacitor = window.Capacitor;
  if (capacitor?.getPlatform?.() !== 'android') throw Error('Native PDF actions require the OCTO Android app.');
  const plugin = capacitor?.Plugins?.OctoDocument
    || (typeof capacitor?.registerPlugin === 'function' ? capacitor.registerPlugin('OctoDocument') : null);
  if (!plugin || ['begin', 'append', 'discard', 'finish'].some(method => typeof plugin[method] !== 'function')) {
    throw Error('Android document bridge unavailable. Update OCTO to a supported Android build.');
  }
  return plugin;
}

async function nativeFileAction(blob, name, action) {
  if (!(blob instanceof Blob)) throw Error('Invalid PDF data.');
  if (blob.size <= 0 || blob.size > 128 * 1024 * 1024) throw Error('PDF must be between 1 byte and 128 MB.');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9 ._()-]*\\.pdf$/.test(name) || name.length > 120) {
    throw Error('Choose a simple PDF filename.');
  }
  const saver = nativeDocument();
  if (typeof saver[action] !== 'function') throw Error('This OCTO Android build does not support PDF sharing or printing.');
  await saver.begin();
  try {
    const chunkSize = 256 * 1024;
    for (let offset = 0; offset < blob.size; offset += chunkSize) {
      const chunk = blob.slice(offset, offset + chunkSize);
      const encoded = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(Error('Could not prepare PDF data.'));
        reader.readAsDataURL(chunk);
      });
      await saver.append({data: encoded});
    }
    return await saver[action]({name, type: 'application/pdf'});
  } catch (error) {
    await saver.discard().catch(() => {});
    throw error;
  }
}

async function saveOnAndroid(blob, type, name) {
  const saver = nativeDocument();
  await saver.begin();
  try {
    const chunkSize = 256 * 1024;
    for (let offset = 0; offset < blob.size; offset += chunkSize) {
      const chunk = blob.slice(offset, offset + chunkSize);
      const encoded = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(Error('Could not prepare this file for saving.'));
        reader.readAsDataURL(chunk);
      });
      await saver.append({data: encoded});
    }
    return await saver.finish({name, type: type.split(';')[0]});
  } catch (error) {
    await saver.discard().catch(() => {});
    throw error;
  }
}

export async function shareOrPrintPdf(data, name, mode) {
  if (!['share', 'print'].includes(mode)) throw Error('Unsupported PDF action.');
  const blob = data instanceof Blob ? data : new Blob([data], {type: 'application/pdf'});
  if (window.Capacitor?.getPlatform?.() === 'android') {
    const result = await nativeFileAction(blob, name, mode === 'share' ? 'sharePdf' : 'printPdf');
    return result.launched ? 'opened' : 'cancelled';
  }
  if (mode === 'share') {
    const file = new File([blob], name, {type: 'application/pdf'});
    if (!navigator.canShare?.({files: [file]})) throw Error('PDF file sharing is unavailable in this browser. Download the PDF to share it.');
    await navigator.share({files: [file], title: name});
    return 'opened';
  }
  // A local blob URL previews the generated PDF; browser print controls are user-controlled.
  const url = URL.createObjectURL(blob);
  const viewer = window.open(url, '_blank', 'noopener');
  if (!viewer) {
    URL.revokeObjectURL(url);
    throw Error('Allow popups or download the PDF, then use your viewer\'s Print menu.');
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'opened';
}

export async function downloadFile(data, type, name) {
  const blob = data instanceof Blob ? data : new Blob([data], {type});
  if (window.octoDesktop || window.Capacitor?.getPlatform() === 'android') {
    if (blob.size > 128 * 1024 * 1024) throw Error('File exports are limited to 128 MB.');
    const result = window.octoDesktop
      ? await window.octoDesktop.saveDocument(name, await blob.arrayBuffer())
      : await saveOnAndroid(blob, type, name);
    return result.saved ? 'saved' : 'cancelled';
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return 'download';
}
