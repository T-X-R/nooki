fn main() {
  println!("cargo:rerun-if-changed=Cargo.lock");
  let lock=std::fs::read_to_string("Cargo.lock").expect("Cargo.lock is required");
  let qualified=lock.contains("name = \"tauri\"\nversion = \"2.12.5\"") && lock.contains("name = \"wry\"\nversion = \"0.57.1\"");
  println!("cargo:rustc-env=NOOKI_ISOLATION_ENGINE_PIN={}",if qualified {"1"}else{"0"});
  for path in ["../skills/workbench-capability-dev", "../packages/capability-contract", "../packages/capability-ui", "../scripts/build-capability-kit.mjs", "../scripts/package-capability.mjs", "../scripts/package-format2.mjs", "../src/app/global.css", "../INFRASTRUCTURE.md", "../package.json", "../examples/isolated-counter", "../examples/isolated-music", "../examples/isolated-text", "../examples/isolated-editor", "../examples/isolated-file-reader", "../examples/isolated-files", "../examples/isolated-report"] {
    println!("cargo:rerun-if-changed={path}");
  }
  let output = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap()).join("developer-kit.json");
  let status = std::process::Command::new("node")
    .arg("../scripts/build-capability-kit.mjs").arg(output).status()
    .expect("Node.js is required to assemble the capability development kit");
  assert!(status.success(), "Could not assemble capability development kit");
  let component = std::path::Path::new("resources/capability-codex/component.json");
  println!("cargo:rerun-if-changed={}",component.display());
  let manifest = std::fs::read(component).unwrap_or_else(|_| b"null".to_vec());
  std::fs::write(std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap()).join("capability-codex.json"),manifest)
    .expect("Could not embed capability component identity");
  tauri_build::build()
}
