import { createHash } from "node:crypto";

/**
 * Cloudflare reads these from `_headers` and adds them to every page and file, but not to the API's replies.
 * The write token is in the browser's storage, so only our own scripts may run, and they may only talk to us.
 */
export function securityHeaders(html: string): string {
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash("sha256").update(code!).digest("base64")}'`);
  const policy = [
    "default-src 'self'",
    ["script-src 'self'", ...inline].join(" "),
    // React sets sizes and colors as inline styles, and the privacy page has its own.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    // Vite builds small font files into the styles.
    "font-src 'self' data:",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  return `/*
  Content-Security-Policy: ${policy}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`;
}
