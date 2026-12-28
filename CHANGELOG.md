# Changelog

All notable changes to this project are documented here.

## Unreleased

## 0.1.1 - 2026-12-28

### Fixed

- Corrected the built-in Neo integration to target **BrowserOS neo** instead of Norton Neo, including its display name and platform launch configuration.
- BrowserOS neo on macOS now launches through its verified bundle identifier (`com.browseros.BrowserClaw`) with `/usr/bin/open -b`, rather than a guessed application name.

### Changed

- **Breaking configuration change:** The BrowserOS neo built-in identifier is now `browseros-neo`. The previous `neo` identifier is no longer supported or accepted as an alias, and no automatic settings migration is performed. Users who previously enabled BrowserOS neo with `neo` must update `openLocalBrowser.enabledBrowsers` to use `browseros-neo`.
- BrowserOS neo remains disabled by default; Chrome remains the only default-enabled browser.
- Custom browser entries cannot use the reserved `browseros-neo` ID; `neo` is no longer a reserved built-in ID.
- The built-in BrowserOS neo preset supports verified launchers on macOS and Linux (the `browserclaw` launcher from the official DEB package). Windows and Linux AppImage installations are documented for use through `customBrowsers`.
- Updated the documented settings example to include Safari and `.txt` files, with a note that Safari is macOS only.
- Documented BrowserOS neo installation (including Homebrew), its distinction from regular BrowserOS, and the configuration change for existing users.

### Added

- Regression tests covering BrowserOS neo identity, its single built-in definition, macOS bundle-ID launch arguments, Linux launcher configuration, `neo` non-resolution/non-alias behavior, reserved custom IDs, and synchronous/asynchronous launcher failures.

## 0.1.0 - 2026-12-28

### Added

- Initial multi-browser VS Code extension for opening local files directly in desktop browsers as `file://` URLs, without starting an HTTP server or webview.
- Chrome enabled by default; optional built-in browser presets for Chromium, Microsoft Edge, Firefox, Brave, Safari, Opera, Vivaldi, Zen Browser, Norton Neo, and Perplexity Comet.
- macOS, Linux, and Windows launch strategies with platform-appropriate application or executable handling.
- Dynamic, editable file-extension allowlist with bounded Explorer context-key generation for mixed-case, long, and numerous extensions.
- Generic custom-browser picker with per-machine launcher definitions, `{uri}` and `{file}` placeholder expansion, and argument-array execution without shell interpolation.
- Custom 1024×1024 RGBA PNG extension icon (`assets/icon.png`) declared in `package.json` and included in the VSIX package.
- Repository, issue tracker, homepage, and BSD 3-Clause license metadata.

### Changed

- Extension normalization, case-insensitive command validation, and bounded Explorer context-menu matching were aligned, improving long and mixed-case extension handling within documented limits.
- Expanded dependency-free `node:test` coverage for process launching (with injected spawn), extension normalization and context-key bounds, browser configuration and argument expansion, icon validation, and VSIX packaging rules.

### Fixed

- Browser process launching now catches synchronous `spawn()` exceptions in addition to asynchronous child-process errors and returns a consistent `{ ok: false, error }` result instead of risking unhandled Promise rejections; launch failures are reported through VS Code notifications.
- Malformed custom browser commands and arguments are validated with useful error messages; null bytes are rejected in executable names and arguments while commands remain shell-free.

### Removed

- Removed the retired Arc browser from built-in presets, platform launch commands, manifest commands/menus, settings schema, and tests following its December 22, 2026 sunset. Arc and other arbitrary browsers remain configurable through `openLocalBrowser.customBrowsers`.

### Infrastructure

- Added dependency-free manifest and static architecture validation and wired all `test/*.test.js` files into `npm test`.
- Expanded GitHub Actions CI to Ubuntu, macOS, and Windows with Node.js 22, least-privilege `contents: read` permissions, workflow concurrency cancellation, and SHA-pinned actions.
- Added Dependabot configuration for weekly GitHub Actions updates.
- Documented GitHub-hosted VSIX installation and clarified that the `publisher` identifier is provisional and no VS Code Marketplace publisher account exists for v0.1.0.
