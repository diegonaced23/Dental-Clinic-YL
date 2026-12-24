import { createServer } from 'node:http';

// Imita la API de Resend: con una clave ya usada no reenvía, y responde 409 si el cuerpo cambió.
// Falla si el asunto contiene FALLA.
type Mail = { subject: string; html: string; text: string };
const sent = new Map<string, string>();

createServer((req, res) => {
  const reply = (status: number, body: unknown) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'GET') return reply(200, [...sent.values()].map((raw) => JSON.parse(raw) as Mail));
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    if ((JSON.parse(raw) as Mail).subject.includes('FALLA')) return reply(500, { message: 'fallo simulado' });
    const key = String(req.headers['idempotency-key']);
    // Demora breve para que un doble clic tenga tiempo de ocurrir.
    setTimeout(() => {
      if (sent.has(key) && sent.get(key) !== raw) return reply(409, { name: 'invalid_idempotent_request' });
      sent.set(key, raw);
      reply(200, { id: 'simulado' });
    }, 300);
  });
}).listen(4545);
