# Contributing

Thanks for considering a contribution!

## Before opening a pull request

1. Describe the user-visible behavior change and the operating systems affected.
2. Keep the extension dependency-free unless a dependency is necessary.
3. Never interpolate a user-controlled path or setting into a shell command. Pass executable arguments as arrays.
4. Update `README.md` and `DESIGN.md` when settings, browser presets, platform support, or launch behavior changes.
5. Run `npm run check` and `npm test`.
6. Test in an Extension Development Host. Browser launch changes should be tested on the platform(s) they affect.

## Adding a built-in browser

Follow the steps in the **Extensibility** section of `DESIGN.md`. A browser preset should only claim support for platforms where its launch command is known and documented. If the executable name is uncertain, document the limitation and prefer custom-browser configuration.

## Pull requests

Keep pull requests focused. Include reproduction steps for bug fixes and screenshots or a short screen recording for visible Explorer-menu changes when practical.
