# Changelog

All notable changes to this project are documented here.

## Unreleased - 2026-12-28

### Fixed

- Browser process launching now catches synchronous `spawn()` exceptions in addition to asynchronous child-process errors and returns a consistent `{ ok: false, error }` result instead of risking unhandled Promise rejections.
- Malformed custom browser commands and arguments are validated with useful error messages; null bytes are rejected in executable names and arguments while commands remain shell-free.
- Extension normalization, case-insensitive validation, and bounded Explorer context-key generation were aligned, avoiding exponential capitalization permutations while improving long and mixed-case extension handling within documented limits.

### Tests

- Added dependency-free `node:test` unit coverage for process launching (with injected spawn), extension normalization/matching/context-key bounds, and built-in/custom browser configuration and argument expansion.
- Kept existing manifest and static architecture checks and wired unit test files into `npm test`.

### Infrastructure

- Expanded GitHub Actions CI to Ubuntu, macOS, and Windows with Node.js 22.
- Added least-privilege `contents: read` permissions and workflow concurrency cancellation.
- Pinned GitHub Actions to verified commit SHAs and added Dependabot configuration for action updates.
- Added repository, issue tracker, and homepage metadata to `package.json`.

## 0.1.0 - 2026-12-28

- Initial multi-browser extension scaffold.
- Chrome enabled by default; optional built-in browsers are configurable.
- Dynamic extension allowlist and generic custom-browser picker.
- macOS, Linux, and Windows launch strategies.
