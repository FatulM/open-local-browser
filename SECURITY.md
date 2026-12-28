# Security policy

## Reporting a vulnerability

Please do not report security vulnerabilities in a public issue. Use GitHub's private vulnerability reporting feature for `FatulM/open-local-browser` at <https://github.com/FatulM/open-local-browser/security/advisories/new> if it is enabled, or contact the repository maintainers privately through GitHub.

## Security design notes

- The extension operates on local file URIs only.
- It does not read file contents or transmit data.
- Built-in launchers use fixed commands and argument arrays.
- Custom browser launchers execute a user-configured program directly. Only configure executable paths and arguments you trust.
- The extension does not use `shell: true` or construct shell command strings.
