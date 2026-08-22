# Gem compatibility for Cloudflare Workers

The Cloudflare Workers target is a separate, minimal platform. A gem passing
the browser-oriented `picoruby-wasm` test suite does not by itself make that gem
compatible with Workers. Worker compatibility also requires an acceptable
import surface, no dependency on browser, POSIX, or WASI services, synchronous
execution, and a reasonable binary-size increase.

## Included and verified

| Gem | Status | Notes |
| --- | --- | --- |
| `picoruby-mruby` | Verified | Provides the mruby VM used by the Worker ABI. |
| `picoruby-worker-wasm` | Verified | Provides the C ABI, synchronous dispatcher, and Worker task HAL. |
| `mruby-task` | Linked only | Required by `picoruby-mruby`. The Worker HAL only initializes VM state; scheduling, sleep, Fiber-based task creation, and async host calls are unsupported. |

`rake worker_wasm:smoke` fails if another gem enters this production build
implicitly. The generated Wasm currently has Emscripten glue imports, but no
`wasi_*` imports and no browser API imports. The Cloudflare example supplies
those glue imports when it instantiates the precompiled module.

## Candidates, not yet Worker-qualified

Pure Ruby and self-contained algorithm gems are the first candidates for later
opt-in builds. During the local Emscripten 5.0.7 regression run, these gems
passed their existing Node-based Wasm tests before the run was stopped:

- `picoruby-base64`
- `picoruby-data`
- `picoruby-json`
- `picoruby-markdown`
- `picoruby-marshal`

That result is useful evidence, but it is not a Worker compatibility guarantee:
the tests used the existing browser-oriented Wasm build. Each gem still needs a
Worker-specific build and runtime test before it can move to the verified list.

## Excluded from the initial target

| Group | Examples | Reason |
| --- | --- | --- |
| Browser/WASI package | `picoruby-wasm` (`@picoruby/wasm-wasi`) | It is a distinct browser runtime and conflicts with `picoruby-worker-wasm`; its JS bridge and package are not used by this target. |
| Browser APIs | `picoruby-indexeddb`, `picoruby-funicular`, WebSocket, WebSerial, WebAudio integrations | Cloudflare Workers do not provide the DOM/browser host assumed by these integrations. |
| Filesystem and process-style I/O | `mruby-io`, `mruby-dir`, `picoruby-require`, filesystem-backed SQLite behavior | The initial runtime is built with Emscripten `FILESYSTEM=0` and has no WASI or POSIX filesystem. |
| Socket/server APIs | `picoruby-drb` server paths and POSIX socket integrations | Workers expose networking through asynchronous host APIs, not POSIX sockets. Bindings are outside the current scope. |
| Hardware ports | GPIO, I2C, SPI, UART, BLE, R2P2-specific gems | There is no corresponding hardware host in a Worker isolate. |
| Runtime compilation | `mruby-compiler`, eval/compiler integrations | Application Ruby is compiled to bytecode at build time to minimize size and dynamic execution. |

Some excluded capabilities may later receive a Worker-specific implementation.
For example, HTTP access would need an explicit asynchronous JavaScript host ABI
and a suspension/resumption design; adding the browser or WASI implementation is
not sufficient.

## Qualification checklist

A gem can be added to an opt-in Worker build after all of the following pass:

1. It compiles with `build_config/picoruby-worker-wasm.rb` without selecting a
   POSIX, browser, or WASI port.
2. Its generated Wasm has no new unsupported imports.
3. A Worker-specific runtime test passes through `src/runtime.js`.
4. Ruby execution does not yield or re-enter the singleton VM.
5. The uncompressed and compressed size increase is recorded and accepted.

The production allowlist should only be expanded after qualification; optional
application profiles can remain separate so the minimum Worker stays small.
