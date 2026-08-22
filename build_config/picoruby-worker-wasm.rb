MRuby::CrossBuild.new("picoruby-worker-wasm") do |conf|
  conf.toolchain :clang

  conf.cc.command = "emcc"
  conf.linker.command = "emcc"
  conf.archiver.command = "emar"

  conf.cc.defines << "PICORB_PLATFORM_WASM"
  conf.cc.defines << "PICORB_PLATFORM_CLOUDFLARE_WORKERS"
  conf.cc.defines << "MRB_32BIT"
  conf.cc.defines << "MRB_INT64"
  conf.cc.defines << "MRB_NO_BOXING"
  conf.cc.defines << "MRB_UTF8_STRING"

  # mruby-task is a dependency of picoruby-mruby. Select a single-threaded,
  # host-driven HAL supplied by picoruby-worker-wasm instead of the POSIX HAL.
  conf.ports :worker_wasm

  conf.picoruby(alloc_estalloc: false)
  conf.gem core: "picoruby-worker-wasm"
end
