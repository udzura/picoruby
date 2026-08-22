require "fileutils"
require "open3"

namespace :worker_wasm do
  root = MRUBY_ROOT
  version_file = File.join(root, ".emscripten-version")
  example_dir = File.join(root, "mrbgems", "picoruby-worker-wasm", "example", "cloudflare")
  example_dist = File.join(example_dir, "dist")
  worker_build_dir = File.join(root, "build", "picoruby-worker-wasm")
  expected_gems = %w[mruby-task picoruby-mruby picoruby-worker-wasm].freeze

  verify_emscripten = lambda do
    expected = File.read(version_file).strip
    output, status = Open3.capture2e("emcc", "--version")
    abort "emcc was not found. Activate emsdk #{expected} first." unless status.success?

    actual = output[/\bemcc .*?\s(\d+\.\d+\.\d+)\s\(/, 1]
    unless actual == expected
      abort "Emscripten #{expected} is required (found #{actual || "unknown"})."
    end
  rescue Errno::ENOENT
    abort "emcc was not found. Activate the emsdk version in #{version_file}."
  end

  desc "Build the minimal PicoRuby runtime for Cloudflare Workers"
  task :build do
    verify_emscripten.call
    sh "CONFIG=picoruby-worker-wasm rake"
  end

  desc "Build the runtime and stage the Cloudflare Workers example"
  task example: :build do
    runtime_dir = File.join(root, "build", "picoruby-worker-wasm", "bin")
    mrbc = File.join(root, "build", "host", "bin", "mrbc")
    FileUtils.mkdir_p(example_dist)

    sh mrbc, "-o", File.join(example_dist, "app.bin"), File.join(example_dir, "app.rb")
    Dir[File.join(example_dir, "test", "fixtures", "*.rb")].each do |source|
      name = File.basename(source, ".rb")
      sh mrbc, "-o", File.join(example_dist, "#{name}.bin"), source
    end
    FileUtils.cp(File.join(runtime_dir, "picoruby-worker.js"), example_dist)
    FileUtils.cp(File.join(runtime_dir, "picoruby-worker.wasm"), example_dist)
  end

  desc "Build and run the host-side Worker runtime smoke test"
  task smoke: :example do
    active_gems_file = File.join(worker_build_dir, "mrbgems", "active_gems.txt")
    active_gems = File.readlines(active_gems_file, chomp: true).reject(&:empty?).sort
    unless active_gems == expected_gems.sort
      abort <<~MESSAGE
        Unexpected gems in the Cloudflare Workers runtime.
        Expected: #{expected_gems.sort.join(", ")}
        Actual:   #{active_gems.join(", ")}
      MESSAGE
    end
    sh "node test/smoke.mjs", chdir: example_dir
  end

  desc "Remove staged Cloudflare Workers example artifacts"
  task :clean_example do
    FileUtils.rm_rf(example_dist)
  end
end
