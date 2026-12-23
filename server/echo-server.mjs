// Tiny multipart echo server, no dependencies.
// For each part it prints the raw Content-Disposition header bytes (hex) and how they decode as UTF-8.
import { createServer } from 'node:http';

const port = Number(process.env.PORT || 3000);

createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.end();

  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const lines = [`${req.method} ${req.url}`, `Content-Type: ${req.headers['content-type']}`, ''];

    // Find every Content-Disposition header line in the raw body without decoding the body first.
    const marker = Buffer.from('Content-Disposition:', 'latin1');
    let i = body.indexOf(marker);
    while (i !== -1) {
      const end = body.indexOf('\r\n', i);
      const raw = body.subarray(i, end === -1 ? body.length : end);
      lines.push(raw.toString('utf8'));
      lines.push(`  hex: ${raw.toString('hex').match(/../g).join(' ')}`);
      lines.push('');
      i = body.indexOf(marker, i + marker.length);
    }

    const text = lines.join('\n');
    console.log(text);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end(text);
  });
}).listen(port, '0.0.0.0', () => console.log(`echo server listening on http://0.0.0.0:${port}`));
