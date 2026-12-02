import { describe, expect, it } from 'vitest';
import { isPublicAddress, safeFetchHtml, validateUrl } from '../src/lib/safe-fetch';

const publicDns = async () => ['93.184.215.14'];

const html = (body = '<p>hi</p>', headers: Record<string, string> = {}) =>
  new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });

describe('safe-fetch', () => {
  it.each([
    ['127.0.0.1', false], ['10.1.2.3', false], ['172.16.0.1', false], ['192.168.1.1', false],
    ['169.254.169.254', false], ['100.64.0.1', false], ['224.0.0.1', false], ['0.0.0.0', false],
    ['::1', false], ['fe80::1', false], ['fc00::1', false], ['ff02::1', false],
    ['::ffff:127.0.0.1', false], ['::ffff:10.0.0.1', false],
    ['8.8.8.8', true], ['2606:4700:4700::1111', true], ['::ffff:8.8.8.8', true],
  ])('%s public=%s', (ip, ok) => expect(isPublicAddress(ip)).toBe(ok));

  it('only allows http(s) on default ports', () => {
    expect(() => validateUrl('ftp://x.com')).toThrow();
    expect(() => validateUrl('file:///etc/passwd')).toThrow();
    expect(() => validateUrl('https://x.com:8443/')).toThrow();
    expect(() => validateUrl('https://u:p@x.com/')).toThrow();
    expect(validateUrl('https://x.com:443/a').hostname).toBe('x.com');
  });

  it('blocks private hosts by DNS', async () => {
    await expect(safeFetchHtml('https://internal.test', { resolve: async () => ['10.0.0.5'], fetchImpl: async () => html() })).rejects.toThrow(/cannot open/);
  });

  it('blocks literal private IPs', async () => {
    await expect(safeFetchHtml('http://169.254.169.254/latest', { fetchImpl: async () => html() })).rejects.toThrow(/cannot open/);
  });

  it('re-validates every redirect hop', async () => {
    const fetchImpl = (async (url: string) => {
      if (url.startsWith('https://ok.test')) return new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/admin' } });
      return html();
    }) as unknown as typeof fetch;
    await expect(safeFetchHtml('https://ok.test/', { resolve: publicDns, fetchImpl })).rejects.toThrow(/cannot open/);
  });

  it('stops after 4 redirects', async () => {
    let n = 0;
    const fetchImpl = (async () => new Response(null, { status: 301, headers: { location: `/r${++n}` } })) as unknown as typeof fetch;
    await expect(safeFetchHtml('https://ok.test/', { resolve: publicDns, fetchImpl })).rejects.toThrow(/too many times/);
    expect(n).toBe(5);
  });

  it('requires text/html', async () => {
    const fetchImpl = (async () => new Response('{}', { headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;
    await expect(safeFetchHtml('https://ok.test/', { resolve: publicDns, fetchImpl })).rejects.toThrow(/not a web page/);
  });

  it('caps the body at 2 MB', async () => {
    const big = 'a'.repeat(2 * 1024 * 1024 + 10);
    const fetchImpl = (async () => html(big)) as unknown as typeof fetch;
    await expect(safeFetchHtml('https://ok.test/', { resolve: publicDns, fetchImpl })).rejects.toThrow(/too large/);
  });

  it('returns HTML for a good page', async () => {
    const fetchImpl = (async () => html('<p>ok</p>')) as unknown as typeof fetch;
    await expect(safeFetchHtml('https://ok.test/', { resolve: publicDns, fetchImpl })).resolves.toMatchObject({ html: '<p>ok</p>' });
  });
});
