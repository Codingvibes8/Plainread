import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { THEME_MAP } from '@/lib/themes';

/**
 * Web document shell. The inline script runs before first paint: it reads the
 * saved reading profile and sets the --r-* CSS variables and page background on
 * <html>, so the page never flashes the wrong colours. The app itself renders
 * once fonts and the profile are ready (see _layout.tsx).
 */
const themeBg = Object.fromEntries(Object.values(THEME_MAP).map((t) => [t.id, t.bg]));
const themeInk = Object.fromEntries(Object.values(THEME_MAP).map((t) => [t.id, t.ink]));

const bootScript = `(function(){try{
var p=JSON.parse(localStorage.getItem('plainread.profile')||'{}')||{};
var bg=${JSON.stringify(themeBg)},ink=${JSON.stringify(themeInk)};
var t=bg[p.theme]?p.theme:'plain';var r=document.documentElement.style;
r.setProperty('--r-bg',bg[t]);r.setProperty('--r-ink',ink[t]);
if(typeof p.size==='number'&&p.size>=16&&p.size<=30)r.setProperty('--r-size',p.size+'px');
if(typeof p.lineHeight==='number')r.setProperty('--r-line-height',String(p.lineHeight));
}catch(e){}})();`;

const css = `
:root{--r-bg:#F8F9FA;--r-ink:#1E2733;--r-size:19px;--r-line-height:1.7}
html,body{background:#EEF1F4;color:#1E2733}
*:focus-visible{outline:3px solid #136F63 !important;outline-offset:2px}
.skip-link{position:absolute;left:8px;top:-100px;z-index:1000;padding:12px 16px;min-height:44px;
  background:#136F63;color:#F4FBF9;font:500 16px Lexend_500Medium,system-ui,sans-serif;border-radius:8px;text-decoration:none}
.skip-link:focus{top:8px}
@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation:none !important;transition:none !important;scroll-behavior:auto !important}}
`;

export default function Root({ children }: PropsWithChildren) {
  // SDK 58: the server passes the bundle <script>/<link> tags through this context.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="en-GB" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="description" content="Plainread: a reading aid. Find the reading settings that suit you, then read anything with them." />
        <title>Plainread</title>
        <ScrollViewStyleReset />
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <style dangerouslySetInnerHTML={{ __html: css }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
