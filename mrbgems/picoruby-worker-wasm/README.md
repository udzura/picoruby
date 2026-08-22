# PicoRuby for Cloudflare Workers (experimental)

This gem builds a minimal, synchronous PicoRuby runtime for a Cloudflare
Workers feasibility test. It is intentionally separate from `picoruby-wasm`,
which targets browsers and includes DOM and other browser integrations.

The current runtime:

- loads precompiled mruby bytecode;
- invokes `PicoRubyWorker.fetch(method, url)` synchronously;
- requires the handler to return a String;
- does not support Cloudflare bindings, asynchronous Ruby execution, a
  filesystem, sockets, or runtime Ruby compilation.

The production build has an explicit three-gem allowlist: `picoruby-mruby`,
`mruby-task` (VM infrastructure only), and `picoruby-worker-wasm`. In
particular, it does not include `picoruby-wasm` or depend on WASI imports. See
[docs/gem-compatibility.md](docs/gem-compatibility.md) for the compatibility
policy and the current classification of other gems.

## Build and run the example

Activate the Emscripten version recorded in the repository root, then run:

```console
rake worker_wasm:example
cd mrbgems/picoruby-worker-wasm/example/cloudflare
npx wrangler dev
```

For the repeatable runtime checks, run:

```console
rake worker_wasm:smoke
cd mrbgems/picoruby-worker-wasm/example/cloudflare
npm ci
npm run check
```

The Emscripten dependency is only needed to build PicoRuby itself. A published
runtime package will contain the generated JavaScript and Wasm artifacts so
Worker application authors do not need Emscripten.

See the example README for the exact runtime contract and smoke-test commands.
