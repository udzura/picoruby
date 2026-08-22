import assert from "node:assert/strict";
import fs from "node:fs";

import createPicoRuby from "../dist/picoruby-worker.js";
import { createRuntime, dispatch } from "../src/runtime.js";

const wasmModule = new WebAssembly.Module(
  fs.readFileSync(new URL("../dist/picoruby-worker.wasm", import.meta.url)),
);
const imports = WebAssembly.Module.imports(wasmModule);
const glueSource = fs.readFileSync(
  new URL("../dist/picoruby-worker.js", import.meta.url),
  "utf8",
);

assert.ok(imports.length <= 32, `unexpectedly large import surface: ${imports.length}`);
assert.equal(
  imports.some(({ module }) => module.startsWith("wasi_")),
  false,
  "the Worker runtime must not depend on WASI imports",
);
assert.equal(
  imports.some(({ name }) =>
    /indexeddb|websocket|webserial|webaudio|document|window/i.test(name),
  ),
  false,
  "the Worker runtime must not import browser APIs",
);
assert.doesNotMatch(glueSource, /\beval\s*\(|new\s+Function\s*\(/);

async function loadRuntime(appName) {
  const appBytecode = fs.readFileSync(
    new URL(`../dist/${appName}.bin`, import.meta.url),
  );
  return createRuntime(createPicoRuby, wasmModule, appBytecode);
}

const runtime = await loadRuntime("app");
const body = dispatch(runtime, {
  method: "GET",
  url: "https://example.com/hello",
});

assert.equal(body, "Hello from PicoRuby: GET https://example.com/hello");

const raisingRuntime = await loadRuntime("raise");
assert.throws(
  () => dispatch(raisingRuntime, { method: "GET", url: "https://example.com/" }),
  /intentional worker error/,
);

const nonStringRuntime = await loadRuntime("non_string");
assert.throws(
  () => dispatch(nonStringRuntime, { method: "GET", url: "https://example.com/" }),
  /must return a String/,
);

console.log(body);
