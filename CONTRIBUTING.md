# Contributing

Thanks for considering a contribution!

## Before opening a pull request

1. Describe the user-visible behavior change and the operating systems affected.
2. Keep the extension dependency-free unless a dependency is necessary.
3. Never interpolate a user-controlled path or setting into a shell command. Pass executable arguments as arrays.
4. Update `README.md` and `DESIGN.md` when settings, browser presets, platform support, or launch behavior changes.
5. Run `npm run check` and `npm test`.
6. Test in an Extension Development Host. Browser launch changes should be tested on the platform(s) they affect; unit tests use injected process launching and do not launch real browsers.

## Testing

`npm run check` verifies the JavaScript syntax. `npm test` runs the manifest/architecture checks in `test/validate-manifest.js` and the dependency-free `node:test` unit tests in `test/*.test.js`.

Automated tests cover extension normalization and bounded context-key generation, built-in and custom browser configuration, argument expansion, process-launch error handling, and extension icon metadata/PNG validation. When a locally built VSIX is present in the project root, the icon test also verifies the archived icon and manifest. The tests do not require installed browsers. Changes that affect real browser launching or Explorer menu rendering still require manual verification in an Extension Development Host on each affected operating system (macOS, Linux, and Windows). CI runs the same automated checks on all three platforms with Node.js 22.

## Adding a built-in browser

Follow the steps in the **Extensibility** section of `DESIGN.md`. A browser preset should only claim support for platforms where its launch command is known and documented. If the executable name is uncertain, document the limitation and prefer custom-browser configuration. Do not keep presets for retired or sunset browsers; users can still configure arbitrary local executables through `openLocalBrowser.customBrowsers`.

## Pull requests

Keep pull requests focused. Include reproduction steps for bug fixes and screenshots or a short screen recording for visible Explorer-menu changes when practical.
