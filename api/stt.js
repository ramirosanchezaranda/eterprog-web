// ── Vercel Serverless Function — STT (Whisper) proxy (logic lives in lib/handlers.js)
import { handleStt, withApi } from '../lib/handlers.js';

export default withApi(handleStt, ['POST']);
