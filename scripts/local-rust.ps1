$env:RUSTUP_HOME = Join-Path (Split-Path $PSScriptRoot) ".rustup"
$env:CARGO_HOME = Join-Path (Split-Path $PSScriptRoot) ".cargo-local"
$env:Path = "$(Join-Path $env:CARGO_HOME 'bin');$env:Path"
