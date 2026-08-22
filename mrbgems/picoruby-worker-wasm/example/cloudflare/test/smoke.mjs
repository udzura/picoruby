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
const versionHeader = fs.readFileSync(
  new URL("../../../../../include/version.h", import.meta.url),
  "utf8",
);
const mrubyVersionHeader = fs.readFileSync(
  new URL(
    "../../../../../mrbgems/picoruby-mruby/lib/mruby/include/mruby/version.h",
    import.meta.url,
  ),
  "utf8",
);
const picoRubyVersion = versionHeader.match(
  /^#define PICORUBY_VERSION "([^"]+)"$/m,
)?.[1];
const rubyVersion = mrubyVersionHeader.match(
  /^#define MRUBY_RUBY_VERSION\s+"([^"]+)"$/m,
)?.[1];
const rubyEngine = mrubyVersionHeader.match(
  /^#define MRUBY_RUBY_ENGINE\s+"([^"]+)"$/m,
)?.[1];
const mrubyVersion = ["MAJOR", "MINOR", "TEENY"]
  .map((part) =>
    mrubyVersionHeader.match(
      new RegExp(`^#define MRUBY_RELEASE_${part}\\s+(\\d+)$`, "m"),
    )?.[1],
  )
  .join(".");

assert.ok(picoRubyVersion, "PICORUBY_VERSION was not found in include/version.h");
assert.ok(rubyVersion, "MRUBY_RUBY_VERSION was not found");
assert.ok(rubyEngine, "MRUBY_RUBY_ENGINE was not found");
assert.doesNotMatch(mrubyVersion, /undefined/);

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
const versionBody = dispatch(runtime, {
  method: "GET",
  url: "https://example.com/ruby_version",
});
const factorialBody = dispatch(runtime, {
  method: "GET",
  url: "https://example.com/factorial",
});
const helloBody = dispatch(runtime, {
  method: "GET",
  url: "https://example.com/hello",
});

assert.equal(
  versionBody,
  `PicoRuby ${picoRubyVersion} | ${rubyEngine} ${mrubyVersion} (Ruby ${rubyVersion})`,
);
assert.equal(factorialBody, "factorial(6) = 720");
assert.equal(helloBody, "GET https://example.com/hello");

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

console.log(versionBody);
console.log(factorialBody);
console.log(helloBody);
