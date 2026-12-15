// ── Vercel Serverless Function — Public config / capability flags ────────
// Exposes only booleans and limits, never the key itself.
import { handleConfig, withApi } from '../lib/handlers.js';

export default withApi(handleConfig, ['GET']);
