import { Capacitor } from '@capacitor/core';

const out = document.getElementById('out');

document.getElementById('send').addEventListener('click', async () => {
  const form = new FormData();
  // Non-ASCII field name with a plain value, and a file with a non-ASCII file name.
  form.append('備註', 'hello');
  form.append('file', new File(['hello'], '電子發票.txt', { type: 'text/plain' }));

  out.textContent = `platform: ${Capacitor.getPlatform()}\nsending...`;
  try {
    // With CapacitorHttp enabled, fetch() on native is routed through the native HTTP plugin.
    const res = await fetch(document.getElementById('url').value, { method: 'POST', body: form });
    out.textContent = `platform: ${Capacitor.getPlatform()}\nHTTP ${res.status}\n\n${await res.text()}`;
  } catch (e) {
    out.textContent = `platform: ${Capacitor.getPlatform()}\nerror: ${e}`;
  }
});
