# Repository guidance for coding agents

## Project summary

This is a dependency-free Visual Studio Code extension. Its source of truth is `package.json` (contributions/settings) and `extension.js` (runtime behavior).

## Constraints

- Keep the runtime dependency-free unless a dependency is clearly justified.
- Support macOS (`darwin`), Linux (`linux`), and Windows (`win32`).
- Do not execute browser commands through a shell. Use `spawn` or `execFile` with an argument array.
- Do not read or upload the contents of selected files.
- Keep direct browser menu actions statically declared in `package.json` and controlled by VS Code context keys.
- Add arbitrary user-defined launchers to the generic browser picker rather than attempting to generate dynamic menu contributions.
- Preserve Chrome as the only enabled browser in the default settings.
- Keep optional browser presets disabled by default.

## Before changing code

1. Read `DESIGN.md` for architecture and platform behavior.
2. Read `README.md` for the public settings and user-facing promises.
3. When adding a built-in browser, update `package.json`, `extension.js`, README, and DESIGN.md together.

## Validation

Run:

```bash
npm run check
npm test
```

Then test in VS Code using `F5` (Extension Development Host). For OS-specific launcher changes, test on the affected platform; do not infer that a browser's app name or executable is identical across platforms.

## Style

- Use CommonJS to match the VS Code extension host entry point.
- Prefer small functions with explicit names.
- Normalize and validate user settings at runtime, even though `package.json` also defines a schema.
- Show actionable errors when an executable cannot be started.
- Keep documentation accurate; distinguish tested behavior from conventional path guesses.
