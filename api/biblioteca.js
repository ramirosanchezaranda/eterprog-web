// ── Vercel Serverless Function — Biblioteca de System Design (logic lives in lib/handlers.js)
import { handleBiblioteca, withApi } from '../lib/handlers.js';

export default withApi(handleBiblioteca, ['GET']);
