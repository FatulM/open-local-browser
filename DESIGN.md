# Design: Open Local Browser

## 1. Goals

Open Local Browser adds a small, predictable workflow to the VS Code Explorer: right-click a supported local file and launch it in one of the user's installed browsers as a `file://` URL.

The project deliberately keeps the runtime dependency-free. VS Code supplies the extension API; Node.js supplies filesystem path handling and process launching.

### Functional goals

- Add a context-menu action for supported file extensions.
- Keep Chrome enabled by default and all other built-in browser actions opt-in.
- Allow users to edit the extension allowlist without modifying source code.
- Support macOS, Linux, and Windows with platform-appropriate launch commands that pass a `file://` URL directly to the browser.
- Offer a picker that includes enabled built-in browsers and custom user launchers.
- Fail with an actionable message when a browser cannot be started.

### Non-goals

- Installing or updating browsers.
- Changing the operating system's default browser.
- Embedding a browser or opening a webview inside VS Code.
- Starting an HTTP development server, localhost listener, proxy, or providing hot reload.
- Discovering every browser installation automatically.
- Creating individually contributed context-menu items for arbitrary user-defined browsers. VS Code contribution points are declared statically in the extension manifest; custom browsers therefore appear through the generic picker.

## 2. High-level architecture

```mermaid
flowchart TD
    A[VS Code starts] --> B[Extension activates]
    B --> C[Read Open Local Browser settings]
    C --> D[Normalize extension allowlist]
    C --> E[Read enabled browser IDs]
    D --> F[setContext: supportedExtensions]
    E --> G[setContext: browser visibility flags]
    F --> H[Explorer evaluates when clauses]
    G --> H
    I[User right-clicks a local file] --> H
    H --> J{Extension is allowed?}
    J -->|No| K[No Open Local Browser actions]
    J -->|Yes| L[Show enabled browser actions and picker]
    L --> M[VS Code invokes command with file URI]
    M --> N[Validate URI, file type, and existence]
    N --> O[Resolve platform launch strategy]
    O --> P[Spawn browser process]
    P --> Q[Browser opens file:// URL locally]
```

The manifest declares all menu entries up front. Runtime context keys provide the dynamic parts: allowed extensions and per-browser visibility. This uses VS Code's documented `in` operator and `setContext` mechanism for dynamic context-menu conditions.

## 3. Explorer menu design

There are two categories of menu action:

1. **Direct browser actions**, such as `Open with Chrome` and `Open with Firefox`. These are statically declared in `package.json`. Their `when` clauses require a local file, an allowed extension, and a browser-specific visibility context key.
2. **Generic picker**, `Open Local File with Browser...`. This is always shown for allowed local files. It displays enabled built-in browsers supported on the current operating system, plus valid custom browser entries.

```mermaid
flowchart LR
    subgraph Manifest[package.json]
      M1[Open with Chrome]
      M2[Open with Edge]
      M3[Open with Safari]
      M4[Open Local File with Browser...]
    end
    subgraph Runtime[Dynamic context]
      E[Supported extension map]
      C[Per-browser visibility flags]
    end
    E --> M1
    E --> M2
    E --> M3
    E --> M4
    C --> M1
    C --> M2
    C --> M3
```

Example condition:

```text
resourceScheme == file
&& !explorerResourceIsFolder
&& resourceExtname in openLocalBrowser.supportedExtensions
&& openLocalBrowser.browser.chromeVisible
```

The extension allowlist is normalized to lowercase dotted suffixes. The context map also includes case variants, while the command handler validates the actual path case-insensitively. This keeps menu visibility and command validation aligned for typical mixed-case extensions.

## 4. Configuration model

The extension exposes three settings:

| Setting | Purpose | Default |
|---|---|---|
| `openLocalBrowser.extensions` | File suffixes eligible for browser actions | HTML, PDF, SVG, and common image formats |
| `openLocalBrowser.enabledBrowsers` | Built-in browser IDs to expose | `[`"chrome"`]` |
| `openLocalBrowser.customBrowsers` | User-defined command/argument pairs for the picker | Empty array |

A built-in browser has a stable ID, display label, supported platform list, and platform-specific launch metadata. The user toggles built-ins by adding/removing IDs from `enabledBrowsers`.

Custom browsers are objects with an ID, label, executable, and optional argument array. `{uri}` and `{file}` placeholders are expanded before process launch; `{uri}` is the preferred browser argument and resolves to an encoded `file://` URL. IDs are validated and cannot shadow built-in browser IDs.

### Why custom browsers use a picker

VS Code's `contributes.menus` declarations are static JSON. Runtime-created custom command names cannot be inserted into the Explorer menu dynamically. The generic picker is therefore the extension point for arbitrary browser commands. Known built-in browsers still receive individual context-menu entries that can be hidden or shown by settings.

## 5. Process-launch design

The extension never builds a shell command string. It passes the executable and arguments separately to Node's process APIs.

```mermaid
flowchart TD
    A[Browser command handler] --> B{process.platform}
    B -->|darwin| C[/usr/bin/open -a AppName file:// URL]
    B -->|linux| D[Try known executable names with file:// URL]
    B -->|win32| E[Check common install paths, then PATH with file:// URL]
    C --> F[Report launch failure if open returns an error]
    D --> G[Spawn detached process]
    E --> G
    G --> H[Unref child so VS Code does not wait for browser lifetime]
```

### macOS

The built-in launcher uses `/usr/bin/open -a <Application> <file-URL>`. This delegates application lookup and launch to macOS Launch Services. Application names can vary by release or installation channel; custom launchers can use `/usr/bin/open` with `-a` arguments to override the preset.

### Linux

The launcher tries conventional executable names through `PATH` and passes the encoded `file://` URL, for example `google-chrome`, `chromium`, or `firefox`. Distribution packaging can use different names, so custom browsers provide an escape hatch.

### Windows

The launcher checks common per-user and machine-wide installation paths for known browsers, then tries the conventional executable name through `PATH`. The selected encoded `file://` URL is passed as a separate argument. Browser installation paths vary; the custom-browser setting supports alternate paths.

### Process lifecycle

For Linux and Windows, child processes are detached and unreferenced after the OS accepts the process spawn. VS Code therefore does not remain blocked for the lifetime of the browser. On macOS, the extension waits for the short-lived `open` helper to return so that a missing app can be reported.

## 6. Input validation and security

- Only `file:` URIs are accepted.
- Directories are rejected.
- The selected file extension is checked against the current allowlist at command execution time, not only at menu-render time.
- All built-in launchers use fixed executable names or known paths.
- `spawn`/`execFile` receive argument arrays; `shell: true` is never enabled.
- Custom executable commands are user-supplied configuration and are invoked directly, without shell interpolation.
- The extension does not read file contents, transmit data, start a server, or collect telemetry. Built-in browser launchers receive the selected VS Code file URI serialized as an encoded `file://` URL.

Custom browser entries can execute arbitrary local programs by design. Users should only configure commands they trust.

## 7. Failure handling

Likely failures include an uninstalled browser, an executable not on `PATH`, a browser installed in an unusual location, or a vendor changing its app bundle/executable name. The extension shows a notification with the browser name and directs users to verify installation or add a custom browser entry.

The extension does not claim that a browser can render every file type in the allowlist. It only starts the browser with the selected local file; rendering support is browser-dependent.

## 8. Extensibility

To add a built-in browser:

1. Add a browser definition to `BUILT_IN_BROWSERS` in `extension.js`.
2. Add its ID to the `enabledBrowsers` schema enum in `package.json`.
3. Add a command contribution and an Explorer context-menu contribution with a browser-specific context key.
4. Add the command to `commandPalette` with `when: false` so it does not clutter the Command Palette.
5. Add the command registration automatically through the existing loop, and document OS launch support in the README.
6. Update this document and test on each platform listed in the browser definition.

If a browser is not stable enough for a built-in preset, recommend a custom browser entry instead.

## 9. Testing strategy

Minimum manual test matrix:

| Test | Expected result |
|---|---|
| Right-click `.html` with default settings | `Open Local File with Browser...` and `Open with Chrome` are shown |
| Right-click `.pdf` | Same actions are shown |
| Right-click `.md` with default settings | No Explorer browser action is shown |
| Add `.md` to extensions setting | Browser actions appear for `.md` after the settings update |
| Add `edge` to enabled browsers | `Open with Microsoft Edge` appears where an Edge launcher is configured |
| Enable Safari on Linux/Windows | Safari direct action remains hidden on unsupported platforms |
| Add a valid custom browser | It appears in the browser picker |
| Remove/rename a configured executable | A useful launch error is shown |
| Right-click a folder | No browser action is shown |
| Run a command on a non-file URI | The command rejects it with a warning |

Run `npm run check` for the built-in JavaScript syntax check. Release testing should also include Extension Development Host smoke tests on macOS, Linux, and Windows.

## 10. References

- [VS Code when-clause contexts](https://code.visualstudio.com/api/references/when-clause-contexts)
- [VS Code contribution points](https://code.visualstudio.com/api/references/contribution-points)
- [VS Code extension API](https://code.visualstudio.com/api)
