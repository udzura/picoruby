# Cloudflare Workers smoke test

This example imports PicoRuby as a precompiled WebAssembly module and loads the
precompiled `app.rb` bytecode. No Cloudflare bindings are used.

From the repository root:

```console
rake worker_wasm:example
cd mrbgems/picoruby-worker-wasm/example/cloudflare
npm install
npm run dev
```

Then request the three example paths:

```console
curl http://localhost:8787/ruby_version
curl http://localhost:8787/factorial
curl http://localhost:8787/hello
```

The responses show the PicoRuby/mruby versions, a calculation performed by
Ruby, and the original request:

```text
PicoRuby 4.0.3 | mruby 4.0.0 (Ruby 4.0)
factorial(6) = 720
GET http://localhost:8787/hello
```

The runtime creates one PicoRuby VM per Worker isolate. Calls into Ruby are
synchronous and do not yield to the JavaScript event loop. Ruby global state is
therefore shared by requests handled by the same isolate; asynchronous Ruby and
request-scoped isolation are outside this initial feasibility test.

## Verification

The repository-level smoke test checks the Ruby handler, Ruby exceptions,
return types, the fixed gem allowlist, absence of WASI/browser imports, and
absence of dynamic JavaScript evaluation:

```console
rake worker_wasm:smoke
```

Wrangler can then validate the final Worker module graph:

```console
npm ci
npm run check
```

See [the gem compatibility policy](../../docs/gem-compatibility.md) before
adding a PicoRuby gem to this runtime.
