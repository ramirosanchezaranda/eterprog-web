// ── Vercel Serverless Function — Chat proxy (logic lives in lib/handlers.js)
import { handleChat, withApi } from '../lib/handlers.js';

export default withApi(handleChat, ['POST']);
