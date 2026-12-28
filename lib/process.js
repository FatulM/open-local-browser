'use strict';

const { execFile, spawn } = require('node:child_process');

function hasNullByte(value) {
    return typeof value === 'string' && value.includes('\0');
}

function validateProcessCommand(command, args) {
    if (typeof command !== 'string' || command.trim().length === 0) {
        return {
            ok: false,
            error: new Error('Executable command must be a non-empty string.')
        };
    }

    if (hasNullByte(command)) {
        return {
            ok: false,
            error: new Error('Executable command must not contain null bytes.')
        };
    }

    if (!Array.isArray(args)) {
        return {
            ok: false,
            error: new Error('Process arguments must be an array of strings.')
        };
    }

    for (let index = 0; index < args.length; index += 1) {
        const argument = args[index];
        if (typeof argument !== 'string') {
            return {
                ok: false,
                error: new Error(`Process argument at index ${index} must be a string.`)
            };
        }

        if (hasNullByte(argument)) {
            return {
                ok: false,
                error: new Error(`Process argument at index ${index} must not contain null bytes.`)
            };
        }
    }

    return { ok: true };
}

function normalizeLaunchError(error, command) {
    if (error instanceof Error) {
        return error;
    }

    const message = typeof error === 'string' && error.length > 0
        ? error
        : `Failed to launch "${command}".`;
    return new Error(message);
}

function launchDetached(command, args, options = {}) {
    const validation = validateProcessCommand(command, args);
    if (!validation.ok) {
        return Promise.resolve(validation);
    }

    const spawnImpl = typeof options.spawn === 'function' ? options.spawn : spawn;

    return new Promise(resolve => {
        let settled = false;

        const finish = result => {
            if (!settled) {
                settled = true;
                resolve(result);
            }
        };

        const fail = error => {
            finish({ ok: false, error: normalizeLaunchError(error, command) });
        };

        let child;
        try {
            child = spawnImpl(command, args, {
                detached: true,
                stdio: 'ignore',
                windowsHide: true,
                shell: false
            });
        } catch (error) {
            fail(error);
            return;
        }

        if (!child || typeof child.once !== 'function') {
            fail(new Error(`Failed to launch "${command}": spawn did not return a child process.`));
            return;
        }

        try {
            child.once('error', error => fail(error));
            child.once('spawn', () => {
                if (settled) {
                    return;
                }

                try {
                    if (typeof child.unref === 'function') {
                        child.unref();
                    }
                    finish({ ok: true });
                } catch (error) {
                    fail(error);
                }
            });
        } catch (error) {
            fail(error);
        }
    });
}

function launchMacOpen(args, options = {}) {
    const execFileImpl = typeof options.execFile === 'function' ? options.execFile : execFile;

    return new Promise(resolve => {
        try {
            execFileImpl('/usr/bin/open', args, { windowsHide: true }, error => {
                resolve(error ? { ok: false, error: normalizeLaunchError(error, '/usr/bin/open') } : { ok: true });
            });
        } catch (error) {
            resolve({ ok: false, error: normalizeLaunchError(error, '/usr/bin/open') });
        }
    });
}

module.exports = {
    launchDetached,
    launchMacOpen,
    normalizeLaunchError,
    validateProcessCommand
};
