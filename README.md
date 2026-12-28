# Open Local Browser

A small Visual Studio Code extension that adds browser launch actions to the file Explorer context menu. Right-click a local file such as an HTML document, PDF, SVG, image, or another configured file type and open it in a selected browser.

The extension opens local files directly in desktop browsers using their `file://` URLs. It does not start a web server, create an HTTP endpoint, or require a development-server extension.

## Features

- **Open with Chrome** is enabled by default.
- Optional direct context-menu actions for Chromium, Microsoft Edge, Firefox, Brave, Safari, Opera, Vivaldi, Arc, Zen Browser, Norton Neo, and Perplexity Comet.
- A browser picker for enabled built-in browsers and user-defined custom browsers.
- An editable, case-insensitive file-extension allowlist.
- macOS, Linux, and Windows support, with platform-specific launch handling for built-in browsers.
- Bounded Explorer context-key generation for large extension lists and long file extensions.
- Dependency-free automated tests using Node.js's built-in test runner.
- No runtime npm dependencies, no webview, no telemetry, and no shell command interpolation.

Only Chrome is enabled by default. The other built-in browsers are opt-in in VS Code settings. Browser availability and install paths vary by operating system and installation method; see [Browser support and troubleshooting](#browser-support-and-troubleshooting).

## Requirements

- Visual Studio Code 1.90.0 or later.
- A supported desktop operating system: macOS, Linux, or Windows.
- At least one installed browser.

This extension opens **local filesystem files directly** as `file://` URLs. No HTTP server, localhost port, proxy, or development-server process is started. Browser support for individual file formats and local-file security restrictions are determined by the browser itself.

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
    ".md"
  ],
  "openLocalBrowser.enabledBrowsers": [
    "chrome",
    "edge",
    "firefox",
    "neo"
  ]
}
```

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
| `arc` | Arc | Disabled | macOS, Windows |
| `zen` | Zen Browser | Disabled | macOS, Linux, Windows |
| `neo` | Norton Neo | Disabled | macOS, Linux, Windows |
| `comet` | Perplexity Comet | Disabled | macOS, Windows |

A browser is shown only when it is enabled and the current operating system has a launch preset for it. Availability of the browser itself still depends on whether it is installed.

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

- **macOS:** built-in presets use `/usr/bin/open -a <Application> <file-URL>`.
- **Linux:** the extension tries common executable names (for example, `google-chrome`, `chromium`, or `firefox`). Ensure the browser executable is on `PATH`.
- **Windows:** the extension checks common installation locations and then tries the browser executable name through `PATH`.

If a built-in browser does not launch, add a custom entry with the exact executable path and arguments for your installation. For a missing or differently named macOS app, an `open -a` custom entry is usually the easiest override.

Process-launch failures are handled both when `spawn()` throws synchronously and when the child process reports an asynchronous error such as `ENOENT`. All browser-launch failures resolve to the same structured result and are shown as an actionable error notification; they do not escape as unhandled Promise rejections. Built-in Linux and Windows launchers try their configured candidate commands in order, continuing after `ENOENT` and stopping on other launch errors.

The extension does not install browsers, modify the default browser, or change browser settings. Chrome's ability to display a file depends on Chrome's supported formats; this extension only starts the browser with the local `file://` URL.

### About Neo and Comet

The presets are based on the vendors' currently advertised desktop availability: [Norton Neo](https://www.neobrowser.ai/download) lists macOS, Windows, and Linux desktop downloads; [Perplexity Comet](https://www.perplexity.ai/comet) lists Mac and Windows desktop availability. These are launch presets, not a guarantee that the installed app uses the guessed executable or bundle name. Use a custom entry if your installation differs.

## Build a VSIX

Install the VS Code Extension Manager once:

```bash
npm install --global @vscode/vsce
```

Then, from the project root:

```bash
npm run check
npm test
vsce package
```

`npm test` runs the manifest validation and the dependency-free unit tests without requiring any installed browser. `vsce ls` can be used before packaging to inspect the files included in the VSIX.

This creates `open-local-browser-0.1.0.vsix`. Install it with:

```bash
code --install-extension open-local-browser-0.1.0.vsix
```

You can also use **Extensions: Install from VSIX...** in VS Code.

## Marketplace identity

The extension slug in `package.json` is `open-local-browser`, and the display title is **Open Local Browser**. This project proposes `open-local-browser-community` as the publisher ID, so the Marketplace identifier will be `open-local-browser-community.open-local-browser` after you create and own that publisher. Publisher IDs are managed separately from the extension slug; if the proposed publisher ID is unavailable, replace the `publisher` field with a publisher ID that you own.

## Publish to the Visual Studio Marketplace

1. Create a publisher at the [Visual Studio Marketplace publisher management page](https://marketplace.visualstudio.com/manage).
2. Ensure the `publisher` field in `package.json` matches a publisher ID that you own. The project is preconfigured with the suggested ID `open-local-browser-community`; change it if you register a different ID.
3. Create a Personal Access Token and follow the [official publishing guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension).
4. Run `vsce package` to verify the package, then `vsce publish` when ready.

The `publisher` value in this repository is a placeholder namespace for local packaging; you must own/use your publisher ID before Marketplace publishing.

## Development

```bash
npm run check
npm test
```

- `package.json` declares commands, settings, and static Explorer menu contributions.
- `extension.js` integrates VS Code commands, settings, dynamic context keys, and browser launch flows.
- `lib/process.js` validates process invocations and launches detached browser processes with consistent success/failure results.
- `lib/extensions.js` normalizes extensions, validates file extensions, and generates bounded context-key variants.
- `lib/browsers.js` defines built-in browser presets, validates custom browser settings, and expands custom arguments.
- `test/validate-manifest.js` performs static manifest/architecture checks and runs the unit test files.
- `test/*.test.js` contains `node:test` unit tests for extension matching, browser configuration, and process launching.
- `DESIGN.md` documents the architecture and design decisions.
- `AGENTS.md` contains repository guidance for coding agents and contributors.

`npm test` does not require a browser installation or a VS Code Electron host. The test suite injects a fake `spawn` implementation and checks extension/browser configuration as pure functions. Automated tests cannot prove that a real browser launches correctly on a given machine; manual Extension Development Host smoke tests on macOS, Linux, and Windows remain part of release validation.

GitHub Actions runs `npm run check`, validates `package.json`, and runs `npm test` on `ubuntu-latest`, `macos-latest`, and `windows-latest` with Node.js 22. The workflow uses least-privilege `contents: read` permissions, cancels superseded runs on the same ref, and pins `actions/checkout` and `actions/setup-node` to verified full-length commit SHAs managed by Dependabot.

No dependency installation is required for local extension development. The only global tool needed to package a VSIX is `@vscode/vsce`.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Before submitting changes, run `npm run check` and `npm test`, then test the extension in an Extension Development Host on each operating system affected by the change. Browser-launch changes require manual browser verification on the affected platform; passing unit tests alone does not validate a real browser installation.

## License

BSD 3-Clause. See [LICENSE](LICENSE).
