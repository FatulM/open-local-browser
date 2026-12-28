'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

const {
    launchDetached,
    launchMacOpen,
    validateProcessCommand
} = require('../lib/process');

function createFakeChild() {
    const child = new EventEmitter();
    child.unrefCalled = false;
    child.unref = () => {
        child.unrefCalled = true;
    };
    return child;
}

test('launchDetached resolves ok after a successful spawn', async () => {
    const child = createFakeChild();
    let captured;

    const result = await launchDetached('fake-browser', ['--flag', 'file:///tmp/a b.html'], {
        spawn(command, args, options) {
            captured = { command, args, options };
            queueMicrotask(() => child.emit('spawn'));
            return child;
        }
    });

    assert.deepEqual(result, { ok: true });
    assert.equal(child.unrefCalled, true);
    assert.equal(captured.command, 'fake-browser');
    assert.deepEqual(captured.args, ['--flag', 'file:///tmp/a b.html']);
    assert.equal(captured.options.detached, true);
    assert.equal(captured.options.stdio, 'ignore');
    assert.equal(captured.options.windowsHide, true);
    assert.equal(captured.options.shell, false);
});

test('launchDetached captures synchronous spawn exceptions', async () => {
    const error = new Error('spawn exploded');
    const result = await launchDetached('fake-browser', [], {
        spawn() {
            throw error;
        }
    });

    assert.equal(result.ok, false);
    assert.equal(result.error, error);
});

test('launchDetached wraps non-Error synchronous failures', async () => {
    const result = await launchDetached('fake-browser', [], {
        spawn() {
            throw 'synchronous failure';
        }
    });

    assert.equal(result.ok, false);
    assert.ok(result.error instanceof Error);
    assert.equal(result.error.message, 'synchronous failure');
});

test('launchDetached resolves asynchronous child-process errors', async () => {
    const child = createFakeChild();
    const error = Object.assign(new Error('spawn missing-browser ENOENT'), { code: 'ENOENT' });

    const result = await launchDetached('missing-browser', ['{uri}'], {
        spawn() {
            queueMicrotask(() => child.emit('error', error));
            return child;
        }
    });

    assert.equal(result.ok, false);
    assert.equal(result.error, error);
    assert.equal(result.error.code, 'ENOENT');
});

test('launchDetached reports a missing executable consistently', async () => {
    const child = createFakeChild();

    const result = await launchDetached('definitely-not-installed', [], {
        spawn() {
            queueMicrotask(() => {
                child.emit('error', Object.assign(new Error('spawn definitely-not-installed ENOENT'), { code: 'ENOENT' }));
            });
            return child;
        }
    });

    assert.deepEqual(Object.keys(result).sort(), ['error', 'ok']);
    assert.equal(result.ok, false);
    assert.equal(result.error.code, 'ENOENT');
});

test('launchDetached ignores errors emitted after successful spawn', async () => {
    const child = createFakeChild();

    const result = await launchDetached('fake-browser', [], {
        spawn() {
            queueMicrotask(() => {
                child.emit('spawn');
                child.emit('error', new Error('late error'));
            });
            return child;
        }
    });

    assert.deepEqual(result, { ok: true });
});

test('launchDetached rejects invalid executable commands without spawning', async () => {
    let spawnCalled = false;
    const options = {
        spawn() {
            spawnCalled = true;
            return createFakeChild();
        }
    };

    const empty = await launchDetached('', [], options);
    assert.equal(empty.ok, false);
    assert.match(empty.error.message, /non-empty string/i);

    const whitespace = await launchDetached('   ', [], options);
    assert.equal(whitespace.ok, false);
    assert.match(whitespace.error.message, /non-empty string/i);

    const nullByte = await launchDetached('bad\0command', [], options);
    assert.equal(nullByte.ok, false);
    assert.match(nullByte.error.message, /null bytes/i);

    const nonString = await launchDetached(42, [], options);
    assert.equal(nonString.ok, false);
    assert.match(nonString.error.message, /non-empty string/i);

    assert.equal(spawnCalled, false);
});

test('launchDetached rejects invalid argument arrays without spawning', async () => {
    let spawnCalled = false;
    const options = {
        spawn() {
            spawnCalled = true;
            return createFakeChild();
        }
    };

    const notArray = await launchDetached('browser', 'not-an-array', options);
    assert.equal(notArray.ok, false);
    assert.match(notArray.error.message, /array of strings/i);

    const nonString = await launchDetached('browser', ['ok', 42], options);
    assert.equal(nonString.ok, false);
    assert.match(nonString.error.message, /index 1 must be a string/i);

    const nullByte = await launchDetached('browser', ['ok', 'bad\0arg'], options);
    assert.equal(nullByte.ok, false);
    assert.match(nullByte.error.message, /index 1 must not contain null bytes/i);

    assert.equal(spawnCalled, false);
});

test('launchMacOpen passes bundle and application arguments directly to open', async () => {
    let captured;
    const result = await launchMacOpen(['-b', 'com.browseros.BrowserClaw', 'file:///tmp/a.html'], {
        execFile(file, args, options, callback) {
            captured = { file, args, options };
            queueMicrotask(() => callback(null));
        }
    });

    assert.deepEqual(result, { ok: true });
    assert.equal(captured.file, '/usr/bin/open');
    assert.deepEqual(captured.args, ['-b', 'com.browseros.BrowserClaw', 'file:///tmp/a.html']);
    assert.equal(captured.options.windowsHide, true);
    assert.equal(captured.options.shell, undefined);
});

test('launchMacOpen captures synchronous execFile exceptions', async () => {
    const error = new Error('synchronous open failure');
    const result = await launchMacOpen(['-a', 'Safari', 'file:///tmp/a.html'], {
        execFile() {
            throw error;
        }
    });

    assert.equal(result.ok, false);
    assert.equal(result.error, error);
});

test('launchMacOpen resolves asynchronous open failures', async () => {
    const error = Object.assign(new Error('Unable to find application'), { code: 1 });
    const result = await launchMacOpen(['-b', 'com.browseros.BrowserClaw', 'file:///tmp/a.html'], {
        execFile(file, args, options, callback) {
            queueMicrotask(() => callback(error));
        }
    });

    assert.equal(result.ok, false);
    assert.equal(result.error, error);
});

test('validateProcessCommand accepts valid commands and arguments', () => {
    assert.deepEqual(validateProcessCommand('browser', ['--flag', 'path with spaces']), { ok: true });
});

test('launchDetached handles a missing child process object', async () => {
    const result = await launchDetached('browser', [], {
        spawn() {
            return undefined;
        }
    });

    assert.equal(result.ok, false);
    assert.match(result.error.message, /child process/i);
});

test('launchDetached converts unref failures into failure results', async () => {
    const child = createFakeChild();
    child.unref = () => {
        throw new Error('unref failed');
    };

    const result = await launchDetached('browser', [], {
        spawn() {
            queueMicrotask(() => child.emit('spawn'));
            return child;
        }
    });

    assert.equal(result.ok, false);
    assert.equal(result.error.message, 'unref failed');
});
