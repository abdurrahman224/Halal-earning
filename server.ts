import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// লগইন চেষ্টা সীমিত করার জন্য ইন-মেমোরি রেট লিমিটার (সর্বোচ্চ ৫ বার ব্যর্থ চেষ্টা / ১৫ মিনিট)
interface AttemptRecord {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
}
const loginAttempts = new Map<string, AttemptRecord>();
const MAX_LOGIN_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

function getClientKey(req: express.Request, identifier: string): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `${ip}::${identifier.toLowerCase().trim()}`;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timezone: 'Asia/Dhaka' });
});

app.post('/api/auth/rate-check', (req, res) => {
  const { identifier = '', action = 'check' } = req.body as {
    identifier?: string;
    action?: 'check' | 'fail' | 'success';
  };

  if (typeof identifier !== 'string' || identifier.length > 160) {
    res.status(400).json({ allowed: false, message: 'অবৈধ লগইন তথ্য।' });
    return;
  }

  const key = getClientKey(req, identifier || 'anon');
  const now = Date.now();
  const existing = loginAttempts.get(key);

  if (action === 'success') {
    loginAttempts.delete(key);
    res.json({ allowed: true, remaining: MAX_LOGIN_ATTEMPTS });
    return;
  }

  if (existing && existing.lockedUntil > now) {
    const minutesLeft = Math.ceil((existing.lockedUntil - now) / 60000);
    res.status(429).json({
      allowed: false,
      remaining: 0,
      lockedMinutes: minutesLeft,
      message: `অতিরিক্ত ভুল চেষ্টার কারণে লগইন সাময়িকভাবে বন্ধ রয়েছে। অনুগ্রহ করে ${minutesLeft} মিনিট পর আবার চেষ্টা করুন।`,
    });
    return;
  }

  if (action === 'fail') {
    if (!existing || now - existing.firstAttemptAt > WINDOW_MS) {
      loginAttempts.set(key, { count: 1, firstAttemptAt: now, lockedUntil: 0 });
      res.json({ allowed: true, remaining: MAX_LOGIN_ATTEMPTS - 1 });
      return;
    }
    const nextCount = existing.count + 1;
    const lockedUntil = nextCount >= MAX_LOGIN_ATTEMPTS ? now + WINDOW_MS : 0;
    loginAttempts.set(key, {
      count: nextCount,
      firstAttemptAt: existing.firstAttemptAt,
      lockedUntil,
    });
    if (lockedUntil > 0) {
      res.status(429).json({
        allowed: false,
        remaining: 0,
        lockedMinutes: 15,
        message: 'পরপর ৫ বার ভুল পাসওয়ার্ড দেওয়ার কারণে ১৫ মিনিটের জন্য লগইন বন্ধ করা হয়েছে।',
      });
      return;
    }
    res.json({ allowed: true, remaining: MAX_LOGIN_ATTEMPTS - nextCount });
    return;
  }

  if (existing && now - existing.firstAttemptAt > WINDOW_MS) {
    loginAttempts.delete(key);
    res.json({ allowed: true, remaining: MAX_LOGIN_ATTEMPTS });
    return;
  }

  const remaining = existing ? Math.max(0, MAX_LOGIN_ATTEMPTS - existing.count) : MAX_LOGIN_ATTEMPTS;
  res.json({ allowed: true, remaining });
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
const noop = () => {};
export function createHotContext() {
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
    prune: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const parsed = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (parsed.search ? '&' + parsed.search.slice(1) : '') + (parsed.hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Halal Uparjon server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
