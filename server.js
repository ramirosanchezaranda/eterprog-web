// server.js — Express proxy for local development and self-hosting.
// The route logic is shared with the Vercel functions in api/ via lib/handlers.js.
import 'dotenv/config';
import express from 'express';
import { handleBiblioteca, handleChat, handleConfig, handleStt, withApi } from './lib/handlers.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Behind a reverse proxy (nginx, Caddy…) set TRUST_PROXY=1 so req.ip is the
// real client IP and the per-IP rate limit works.
const trustProxy = process.env.TRUST_PROXY;
if (trustProxy) app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);

app.use(express.json({ limit: '5mb' }));
app.use(express.raw({ type: 'application/octet-stream', limit: '5mb' }));

app.all('/api/config', withApi(handleConfig, ['GET']));
app.all('/api/chat', withApi(handleChat, ['POST']));
app.all('/api/stt', withApi(handleStt, ['POST']));
app.all('/api/biblioteca', withApi(handleBiblioteca, ['GET']));

app.listen(PORT, () => {
  console.log(`🟢 eterProg server running on http://localhost:${PORT}`);
});
