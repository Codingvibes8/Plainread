import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';

/**
 * Server-side fetch for URL import, hardened against SSRF:
 * - http/https only, default ports (80/443) only
 * - every resolved address must be public unicast (no private, loopback,
 *   link-local, CGNAT, multicast, reserved; IPv4 and IPv6, incl. IPv4-mapped)
 * - redirects followed manually, re-validated on each hop, max 4 hops
 * - 10 s timeout, 2 MB cap, text/html only
 */

export const FETCH_TIMEOUT_MS = 10_000;
export const FETCH_MAX_BYTES = 2 * 1024 * 1024;
export const MAX_REDIRECTS = 4;

export class SafeFetchError extends Error {}

export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  let ip = ipaddr.parse(address);
  if (ip.kind() === 'ipv6' && (ip as ipaddr.IPv6).isIPv4MappedAddress()) {
    ip = (ip as ipaddr.IPv6).toIPv4Address();
  }
  // ipaddr.js range names: 'unicast' is the only public one. Everything else
  // (private, loopback, linkLocal, carrierGradeNat, multicast, uniqueLocal,
  // reserved, unspecified, broadcast, 6to4, teredo, rfc6145, rfc6052...) is blocked.
  return ip.range() === 'unicast';
}

export function validateUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new SafeFetchError('That does not look like a web address. Check it starts with https:// and try again.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new SafeFetchError('Plainread can only open web pages that start with http:// or https://.');
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new SafeFetchError('Plainread can only open web pages on standard ports.');
  }
  if (url.username || url.password) {
    throw new SafeFetchError('Web addresses with a user name or password are not supported.');
  }
  return url;
}

type Resolver = (host: string) => Promise<string[]>;

const defaultResolver: Resolver = async (host) => {
  const results = await lookup(host, { all: true, verbatim: true });
  return results.map((r) => r.address);
};

export async function assertPublicHost(url: URL, resolve: Resolver = defaultResolver): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  let addresses: string[];
  if (ipaddr.isValid(host)) {
    addresses = [host];
  } else {
    try {
      addresses = await resolve(host);
    } catch {
      throw new SafeFetchError('Plainread could not find that website. Check the address and try again.');
    }
  }
  if (!addresses.length || !addresses.every(isPublicAddress)) {
    throw new SafeFetchError('Plainread cannot open that address. Try a public web page instead.');
  }
}

export type SafeFetchResult = { url: string; html: string };

export async function safeFetchHtml(
  input: string,
  opts: { resolve?: Resolver; fetchImpl?: typeof fetch } = {},
): Promise<SafeFetchResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    let url = validateUrl(input);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHost(url, opts.resolve);
      // TODO(before public deployment): pin the connection to the address that
      // was validated above (e.g. an undici Agent with a custom `connect.lookup`
      // returning only the checked IPs). Without pinning, a DNS rebinding attack
      // can swap the address between this check and the connection.
      const res = await fetchImpl(url.toString(), {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'user-agent': 'PlainreadBot/0.1 (+reading aid; fetches one page on request)',
          accept: 'text/html,application/xhtml+xml;q=0.9',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        await res.body?.cancel().catch(() => {});
        if (!location) throw new SafeFetchError('That page redirected without saying where to. Try a different link.');
        if (hop === MAX_REDIRECTS) throw new SafeFetchError('That page redirected too many times. Try the final address directly.');
        url = validateUrl(new URL(location, url).toString());
        continue;
      }
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        throw new SafeFetchError(`That page did not load (status ${res.status}). Check the address or paste the text instead.`);
      }
      const type = res.headers.get('content-type') ?? '';
      if (!/^\s*(text\/html|application\/xhtml\+xml)/i.test(type)) {
        await res.body?.cancel().catch(() => {});
        throw new SafeFetchError('That link is not a web page. For documents, download the file and upload it instead.');
      }
      const declared = Number(res.headers.get('content-length') ?? '0');
      if (declared > FETCH_MAX_BYTES) {
        await res.body?.cancel().catch(() => {});
        throw new SafeFetchError('That page is too large to import. Try copying the part you need and pasting it.');
      }
      const html = await readCapped(res, FETCH_MAX_BYTES);
      return { url: url.toString(), html };
    }
    throw new SafeFetchError('That page redirected too many times. Try the final address directly.');
  } catch (err) {
    if (err instanceof SafeFetchError) throw err;
    if ((err as Error)?.name === 'AbortError') {
      throw new SafeFetchError('That page took too long to load. Try again, or paste the text instead.');
    }
    throw new SafeFetchError('Plainread could not load that page. Try again, or paste the text instead.');
  } finally {
    clearTimeout(timer);
  }
}

async function readCapped(res: Response, max: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => {});
      throw new SafeFetchError('That page is too large to import. Try copying the part you need and pasting it.');
    }
    chunks.push(value);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks));
}
