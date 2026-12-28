<p align="center">
  <img src="assets/icon.png" width="160" alt="Open Local Browser icon">
</p>

<h1 align="center">Open Local Browser</h1>

A small Visual Studio Code extension that adds browser launch actions to the file Explorer context menu. Right-click a local file such as an HTML document, PDF, SVG, image, or another configured file type and open it in a selected browser.

The extension opens local files directly in desktop browsers using their `file://` URLs. It does not start a web server, create an HTTP endpoint, or require a development-server extension.

## Features

- **Open with Chrome** is enabled by default.
- Optional direct context-menu actions for Chromium, Microsoft Edge, Firefox, Brave, Safari, Opera, Vivaldi, Zen Browser, BrowserOS neo, and Perplexity Comet.
- A browser picker for enabled built-in browsers and user-defined custom browsers.
- An editable, case-insensitive file-extension allowlist.
- macOS, Linux, and Windows support, with platform-specific launch handling for built-in browsers.
- Bounded Explorer context-key generation for large extension lists and long file extensions.
- Dependency-free automated tests using Node.js's built-in test runner, including extension icon and VSIX packaging validation.
- No runtime npm dependencies, no webview, no telemetry, and no shell command interpolation.

Only Chrome is enabled by default. The other built-in browsers are opt-in in VS Code settings. Browser availability and install paths vary by operating system and installation method; see [Browser support and troubleshooting](#browser-support-and-troubleshooting).

## Requirements

- Visual Studio Code 1.90.0 or later.
- A supported desktop operating system: macOS, Linux, or Windows.
- At least one installed browser.

This extension opens **local filesystem files directly** as `file://` URLs. No HTTP server, localhost port, proxy, or development-server process is started. Browser support for individual file formats and local-file security restrictions are determined by the browser itself.

## Install from a GitHub-hosted VSIX

Open Local Browser v0.1.1 is distributed as a standalone `open-local-browser-0.1.1.vsix` package attached to the [GitHub release](https://github.com/FatulM/open-local-browser/releases/tag/v0.1.1). It is **not** published to the Visual Studio Marketplace yet; the Marketplace publisher account has not been created.

1. Download `open-local-browser-0.1.1.vsix` from the GitHub release.
2. In VS Code, open the Command Palette and run **Extensions: Install from VSIX...**, then select the downloaded file.
3. Reload VS Code if prompted.

You can also install it from a terminal:

```bash
code --install-extension open-local-browser-0.1.1.vsix
```

See [Marketplace publisher status](#marketplace-publisher-status) for the distinction between local VSIX packaging and Marketplace publishing.

## Install from source

1. Clone or download this repository.
2. Open the `open-local-browser` directory in VS Code.
3. Press `F5` to launch an Extension Development Host window.
4. In that new window, open a project and right-click a supported file in Explorer.
5. Select **Open with Chrome** or **Open Local File with Browser...**.

To install the extension into your regular VS Code profile, package it as a VSIX (see below) and run **Extensions: Install from VSIX...** from the Command Palette.

## Settings

Open **Settings** and search for `Open Local Browser`, or edit your `settings.json`.

Example:

```json
{
  "openLocalBrowser.extensions": [
    ".html",
    ".htm",
    ".pdf",
    ".svg",
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".gif",
    ".xml",
    ".json",
    ".md",
    ".txt"
  ],
  "openLocalBrowser.enabledBrowsers": [
    "chrome",
    "safari",
    "edge",
    "firefox",
    "browseros-neo"
  ]
}
```

**Note:** Safari is available as a built-in browser integration on macOS only. Other configured browsers depend on their availability on the user's operating system.

### `openLocalBrowser.extensions`

The list of file extensions that receive browser context-menu actions. A leading dot is optional and matching is case-insensitive. The default list is:

```json
[".html", ".htm", ".pdf", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif"]
```

Command validation lowercases both the configured extensions and the selected file's extension, so any capitalization is accepted. Explorer menu visibility is controlled by VS Code context keys, which match extension names case-sensitively. The extension therefore publishes a bounded set of capitalization variants for each configured extension:

- At most 32 variants are generated per extension, with an overall budget of 4096 context entries that shrinks the per-extension allowance when many extensions are configured.
- Short extensions get every capitalization combination (for example, `.html` includes `.hTmL` and `.HTmL`).
- Longer extensions get lowercase, uppercase, common capitalized variants, and as many mixed-case combinations as fit within the limit. The limit is generous for typical suffixes but finite for extensions with many alphabetic characters (including extensions longer than 10 letters).

If a file uses an unusual mixed capitalization that is not among the generated variants, the Explorer menu entry can stay hidden even though the command handler would accept the file. Renaming the file to lowercase or conventional capitalization avoids this limitation. This bounded strategy keeps context updates responsive when many extensions are configured.

### `openLocalBrowser.enabledBrowsers`

Built-in browsers shown as direct Explorer context-menu actions and in the browser picker. The default is `["chrome"]`.

Available IDs:

| ID | Browser | Default | Platform preset |
|---|---|---:|---|
| `chrome` | Google Chrome | Enabled | macOS, Linux, Windows |
| `chromium` | Chromium | Disabled | macOS, Linux, Windows |
| `edge` | Microsoft Edge | Disabled | macOS, Linux, Windows |
| `firefox` | Firefox | Disabled | macOS, Linux, Windows |
| `brave` | Brave | Disabled | macOS, Linux, Windows |
| `safari` | Safari | Disabled | macOS |
| `opera` | Opera | Disabled | macOS, Linux, Windows |
| `vivaldi` | Vivaldi | Disabled | macOS, Linux, Windows |
| `zen` | Zen Browser | Disabled | macOS, Linux, Windows |
| `browseros-neo` | BrowserOS neo | Disabled | macOS, Linux |
| `comet` | Perplexity Comet | Disabled | macOS, Windows |

A browser is shown only when it is enabled and the current operating system has a launch preset for it. Availability of the browser itself still depends on whether it is installed. BrowserOS neo is a separate install from regular BrowserOS; see [About BrowserOS neo and Comet](#about-browseros-neo-and-comet) for installation and the supported launch presets.

### Custom browsers

Use `openLocalBrowser.customBrowsers` for browser variants, portable installations, browsers not listed above, or custom launch commands. Custom entries appear in **Open Local File with Browser...** (not as individually contributed Explorer menu entries, because VS Code menu contributions are declared statically).

Example for a custom browser executable available on your `PATH`:

```json
{
  "openLocalBrowser.customBrowsers": [
    {
      "id": "ungoogled-chromium",
      "label": "Ungoogled Chromium",
      "command": "ungoogled-chromium",
      "args": ["{uri}"]
    }
  ]
}
```

Example for a macOS app bundle using Apple's `open` command:

```json
{
  "openLocalBrowser.customBrowsers": [
    {
      "id": "chrome-beta",
      "label": "Chrome Beta",
      "command": "/usr/bin/open",
      "args": ["-a", "Google Chrome Beta", "{uri}"]
    }
  ]
}
```

Placeholders:

- `{uri}` becomes the selected file's encoded `file://` URL (recommended for browsers).
- `{file}` becomes the selected file's absolute filesystem path (available for launchers that require a path).

The extension passes the command and arguments directly to the operating system process API; it does not invoke a shell. Use an executable name available on `PATH` or an absolute executable path. An argument containing spaces is one array element, for example `["-a", "Google Chrome Beta", "{uri}"]`; it is never split or interpreted by a shell. Custom-browser settings are machine-specific when executable paths differ between operating systems, so consider using per-machine settings for those entries.

Custom browser entries are validated when settings are read:

- `id` must be a lowercase identifier and must not duplicate a built-in browser ID or another custom browser ID.
- `label` and `command` must be non-empty strings.
- `args` must be an array of strings (if omitted, it defaults to `["{uri}"]`).
- Null bytes are rejected in `command` and every argument.

Invalid entries are ignored and reported in a warning notification with an explanation. If a custom browser process cannot be started, including malformed commands or arguments, the extension shows an error notification with the underlying launch error instead of leaving an unhandled failure.

## Browser support and troubleshooting

The extension supplies conventional launch names and common Windows installation paths. Browser vendors and package maintainers can change executable names, bundle names, or install locations. In particular, alternate channels, portable builds, enterprise installs, and per-user Linux packages may need a custom-browser entry.

- **macOS:** built-in presets use `/usr/bin/open -a <Application> <file-URL>`. BrowserOS neo uses its verified bundle identifier with `/usr/bin/open -b com.browseros.BrowserClaw <file-URL>`.
- **Linux:** the extension tries common executable names (for example, `google-chrome`, `chromium`, or `firefox`). BrowserOS neo uses the verified `browserclaw` launcher provided by its official DEB package. Ensure the browser executable is on `PATH`.
- **Windows:** the extension checks common installation locations and then tries the browser executable name through `PATH`. BrowserOS neo does not have a built-in Windows launcher because its installed executable path is not verified; use a custom browser entry for that installation.

If a built-in browser does not launch, add a custom entry with the exact executable path and arguments for your installation. For a missing or differently named macOS app, an `open -a` custom entry is usually the easiest override. For a Linux AppImage, point a custom entry at the AppImage file.

Process-launch failures are handled both when `spawn()` throws synchronously and when the child process reports an asynchronous error such as `ENOENT`. All browser-launch failures resolve to the same structured result and are shown as an actionable error notification; they do not escape as unhandled Promise rejections. Built-in Linux and Windows launchers try their configured candidate commands in order, continuing after `ENOENT` and stopping on other launch errors.

The extension does not install browsers, modify the default browser, or change browser settings. Chrome's ability to display a file depends on Chrome's supported formats; this extension only starts the browser with the local `file://` URL.

### About BrowserOS neo and Comet

[BrowserOS neo](https://www.browseros.com/) is a separate browser product from regular BrowserOS. It uses its own application identity: on macOS the app bundle identifier is `com.browseros.BrowserClaw`, and the Linux DEB package provides the `browserclaw` launcher.

- Official website: [browseros.com](https://www.browseros.com/)
- Downloads: [browseros.com/download](https://www.browseros.com/download/)
- Documentation: [docs.browseros.com](https://docs.browseros.com/)
- Source code: [browseros-ai/BrowserOS](https://github.com/browseros-ai/BrowserOS)
- Homebrew tap: [browseros-ai/homebrew-tap](https://github.com/browseros-ai/homebrew-tap)

BrowserOS neo is available for macOS (Universal, macOS 12 or later), Windows (x64), and Linux (x64 and ARM64, AppImage and DEB). Downloads include `BrowserOS_neo.dmg` for macOS, `BrowserOS_neo_installer.exe` for Windows x64, and `BrowserOS_neo.AppImage` / `BrowserOS_neo.deb` (plus `-arm64` variants) for Linux. Download an installer from the official download page, or install the macOS app with Homebrew:

```bash
brew tap browseros-ai/tap
brew install --cask browseros-neo
```

The built-in preset is enabled by adding `browseros-neo` to `openLocalBrowser.enabledBrowsers`; it remains disabled by default and Chrome remains the only default-enabled browser:

```json
{
  "openLocalBrowser.enabledBrowsers": ["chrome", "browseros-neo"]
}
```

The built-in preset supports macOS and Linux installations from the DEB package. The Linux AppImage is not installed on `PATH` by default, and the Windows installed executable path is not verified, so use a [custom browser entry](#custom-browsers) with the exact AppImage or Windows executable path and `{uri}` for those installations.

**Configuration change:** The built-in BrowserOS neo identifier is now `browseros-neo`. The previous identifier `neo` is no longer supported. Users who previously enabled BrowserOS neo using `neo` must update their `openLocalBrowser.enabledBrowsers` setting.

The extension does not modify or migrate VS Code settings automatically. `neo` is not an alias or fallback and does not enable BrowserOS neo; it is treated as an unknown built-in ID. Custom browser entries cannot use the reserved `browseros-neo` ID.

[Perplexity Comet](https://www.perplexity.ai/comet) is available on macOS and Windows; its preset is limited to those platforms. These are launch presets, not a guarantee that every installation method uses the same executable path. Use a custom entry if your installation differs.

### Retired browser: Arc

Arc was officially sunset on December 22, 2026 ([Arc farewell](https://arc.net/farewell), [Arc sunset key dates](https://resources.arc.net/hc/en-us/articles/44412972248471-Arc-Sunset-Key-Dates-and-What-to-Expect)). It has been removed from the built-in browser presets, commands, and settings schema, and is no longer presented as a supported integration. If you still have a compatible executable or app launcher, you can add it through `openLocalBrowser.customBrowsers` like any other arbitrary browser command.

## Build a VSIX

You can build the release package locally with `npx` or with an installed VS Code Extension Manager:

```bash
npm run check
npm test
npx --yes @vscode/vsce package --out open-local-browser-0.1.1.vsix
```

`npm test` runs the manifest validation and the dependency-free unit tests without requiring any installed browser. Once the VSIX exists in the project root, `npm test` also inspects the archive and verifies that the declared `assets/icon.png` icon and manifest are packaged correctly. `vsce ls` can be used before packaging to inspect the files included in the VSIX.

This creates `open-local-browser-0.1.1.vsix`. Install it with:

```bash
code --install-extension open-local-browser-0.1.1.vsix
```

You can also use **Extensions: Install from VSIX...** in VS Code.

## Marketplace publisher status

The extension slug in `package.json` is `open-local-browser`, and the display title is **Open Local Browser**. The manifest currently uses `open-local-browser-community` as a provisional `publisher` value because VSIX metadata requires a publisher identifier. **No Visual Studio Marketplace publisher account has been created, and v0.1.1 is deliberately not published to the Marketplace.** The VS Code Marketplace identifier `open-local-browser-community.open-local-browser` is therefore not live or available for installation.

The GitHub-hosted VSIX release is independent of Marketplace publishing. `vsce package` builds a local installable VSIX without a Marketplace account; `vsce publish` uploads to the Marketplace and is intentionally not used for v0.1.1.

For a future Marketplace release, a real publisher would need to be created at the [Visual Studio Marketplace publisher management page](https://marketplace.visualstudio.com/manage), the `publisher` field would need to match that owned publisher ID (or be replaced if the provisional ID is unavailable), and publishing would require a Personal Access Token and the [official publishing guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension). Those steps are not required to install the GitHub-hosted VSIX.

## Development

```bash
npm run check
npm test
```

- `package.json` declares commands, settings, static Explorer menu contributions, metadata, and the `assets/icon.png` extension icon.
- `extension.js` integrates VS Code commands, settings, dynamic context keys, and browser launch flows.
- `lib/process.js` validates process invocations, launches detached browser processes with consistent success/failure results, and runs the macOS `/usr/bin/open` launcher with injectable test hooks.
- `lib/extensions.js` normalizes extensions, validates file extensions, and generates bounded context-key variants.
- `lib/browsers.js` defines built-in browser presets, validates custom browser settings, and expands custom arguments.
- `assets/icon.png` is the custom 1024×1024 RGBA PNG extension icon.
- `test/validate-manifest.js` performs static manifest/architecture checks and runs the unit test files.
- `test/*.test.js` contains `node:test` unit tests for extension matching, browser configuration, process launching, and icon/VSIX validation.
- `DESIGN.md` documents the architecture and design decisions.
- `AGENTS.md` contains repository guidance for coding agents and contributors.

`npm test` does not require a browser installation or a VS Code Electron host. The test suite injects fake `spawn` and `execFile` implementations and checks extension/browser configuration as pure functions. When `open-local-browser-0.1.1.vsix` is present in the project root, the icon test also verifies the packaged archive; otherwise that archive check is skipped until you build the VSIX. Automated tests cannot prove that a real browser launches correctly on a given machine; manual Extension Development Host smoke tests on macOS, Linux, and Windows remain part of release validation.

GitHub Actions runs `npm run check`, validates `package.json`, and runs `npm test` on `ubuntu-latest`, `macos-latest`, and `windows-latest` with Node.js 22. The workflow uses least-privilege `contents: read` permissions, cancels superseded runs on the same ref, and pins `actions/checkout` and `actions/setup-node` to verified full-length commit SHAs managed by Dependabot.

No dependency installation is required for local extension development. Packaging a VSIX uses `@vscode/vsce` (either through `npx --yes @vscode/vsce` or a local/global install).

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Before submitting changes, run `npm run check` and `npm test`, then test the extension in an Extension Development Host on each operating system affected by the change. Browser-launch changes require manual browser verification on the affected platform; passing unit tests alone does not validate a real browser installation.

## License

BSD 3-Clause. See [LICENSE](LICENSE).
