# Supporting old Safari (iOS 12 / Safari 12) in a Next.js app

Device the fix was tested on: iPad mini 2, iOS 12.5.7 (can't update past iOS 12).
Stack: Next.js 14 (App Router) + NextAuth v4 (credentials) + Tailwind + PWA service worker.

## What went wrong

1. **The login button did nothing.** Some libraries publish modern syntax (`?.`, `??`).
   Next.js does **not** transpile `node_modules` by default, so that syntax reached
   the browser unchanged. Safari 12 can't parse it, the whole JS chunk throws a
   SyntaxError, and React never hydrates. The page looks fine, but nothing responds.
   - The libraries that caused it here: `tailwind-merge` (`?.`), `date-fns-tz` / `date-fns` (`??`).
2. **After that, login bounced back to /login with no error.** In Safari 12, `fetch()`
   defaults to `credentials: "omit"`, so the cookies NextAuth's `signIn()` relies on
   (CSRF and session) were never stored.
3. **The service worker install failed.** `Promise.allSettled` doesn't exist on iOS 12.

## Fixes

### 1. Transpile the libraries that ship modern syntax — `next.config.mjs`

```js
const nextConfig = {
  // These ship ?. / ?? in their dist; downlevel them so iOS 12 Safari can parse the bundle.
  transpilePackages: ["tailwind-merge", "date-fns-tz", "date-fns"],
};
```

### 2. Make fetch send cookies by default — `app/layout.tsx`

Inline ES5 script in `<head>`, placed **before** any other script:

```tsx
// Old Safari (iOS 12) defaults fetch to credentials:"omit", so next-auth's signIn() never keeps
// the CSRF/session cookies and login silently bounces. Give fetch the modern default.
const fetchCredentialsFix = `(function(){var f=window.fetch;if(!f)return;window.fetch=function(input,init){var isReq=typeof Request!=='undefined'&&input instanceof Request;if(!isReq&&!(init&&init.credentials)){init=Object.assign({},init,{credentials:'same-origin'});}return f.call(this,input,init);};})();`;

<head>
  <script dangerouslySetInnerHTML={{ __html: fetchCredentialsFix }} />
</head>
```

- It only fills in `credentials` when the caller didn't set it. A `Request` object passed in is left alone.
- It must be plain ES5: no arrow functions, no `?.`, no `??`.

### 3. Service worker: no `Promise.allSettled` — `public/sw.js`

```js
// Promise.all + catch instead of allSettled: iOS 12 Safari has no allSettled.
await Promise.all(STATIC_ASSETS.map((url) => cache.add(url).catch(() => {})));
```

### (Side note) TypeScript in VS Code — `types/css.d.ts`

Not related to Safari. Newer TypeScript versions flag `import "./globals.css"` as an error, and this file stops that:

```ts
declare module "*.css";
```

## Rules for future changes (give these to the AI)

- Don't put `?.`, `??`, `Promise.allSettled`, `Array.prototype.flat/at`, `Object.fromEntries`,
  `String.replaceAll`, or regex lookbehind in **client** code or in inline scripts.
  If you must, use a polyfill or move the code to the server.
- **CSS:** Safari 12 has no `inset` property (Tailwind `inset-0` outputs it) and no
  `gap` on **flex** (grid `gap` works). A `fixed inset-0` overlay doesn't cover the
  screen, so modals seem to "not show". Fix once in `globals.css`:
  `.inset-0 { top: 0; right: 0; bottom: 0; left: 0; }`. For flex spacing use
  `space-x-*` / `space-y-*` instead of `gap-*`.
- **No `aspect-ratio`** (Tailwind `aspect-square`, Safari 15+). A square icon button
  built with `aspect-square px-0` collapses to the icon's width. Give it an explicit
  width equal to its height instead (e.g. `h-14 w-14`).
- Safe to ignore on Safari 12 (cosmetic only): `accent-color` (checkbox tint),
  `:focus-visible` (focus ring), Tailwind preflight `:where(...)` rules.
- JS APIs missing in Safari 12 that Next.js does **not** polyfill: `crypto.randomUUID`,
  `Promise.allSettled`, `String.replaceAll`, `Array.at`, `structuredClone`,
  `ResizeObserver`, `Intl.RelativeTimeFormat`. Feature-check them or don't use them in client code.
- **After adding a client-side library**, run `next build`, then check that every chunk
  parses as ES2019 (the newest JavaScript version Safari 12 can parse, roughly):

  ```js
  // check-es2019.mjs  →  node check-es2019.mjs   (needs `acorn` installed)
  import { parse } from "acorn";
  import fs from "node:fs";
  import path from "node:path";

  const dir = ".next/static/chunks";
  let bad = 0;
  const walk = (d) =>
    fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) return walk(p);
      if (!p.endsWith(".js")) return;
      try {
        parse(fs.readFileSync(p, "utf8"), { ecmaVersion: 2019, sourceType: "script" });
      } catch (err) {
        bad++;
        console.log("FAIL", p, err.message);
      }
    });
  walk(dir);
  console.log(bad ? `${bad} chunk(s) not ES2019` : "all chunks ES2019-safe");
  ```

  If a chunk fails, find which package is in it and add that package to `transpilePackages`.
- Any `fetch` that needs cookies: pass `credentials: "same-origin"` explicitly as well.
  Don't rely only on the global fix.
- Test on the real device. Desktop Safari or responsive mode won't catch these errors.
  To see console errors: connect the iPad to a Mac and use Safari → Develop → [device].
