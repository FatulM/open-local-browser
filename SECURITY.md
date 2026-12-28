# Security policy

## Reporting a vulnerability

Please do not report security vulnerabilities in a public issue. Use GitHub's private vulnerability reporting feature if it is enabled for the repository, or contact the repository maintainers privately.

## Security design notes

- The extension operates on local file URIs only.
- It does not read file contents or transmit data.
- Built-in launchers use fixed commands and argument arrays.
- Custom browser launchers execute a user-configured program directly. Only configure executable paths and arguments you trust.
- The extension does not use `shell: true` or construct shell command strings.
