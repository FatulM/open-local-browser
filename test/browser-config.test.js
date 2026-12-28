'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    BUILT_IN_BROWSERS,
    expandCustomArgument,
    expandCustomArguments,
    getBuiltInLaunchStrategy,
    getEnabledBuiltInBrowsers,
    normalizeBrowserId,
    normalizeCustomBrowsers,
    normalizeEnabledBrowserIds
} = require('../lib/browsers');

function createUri(fsPath, url) {
    return {
        fsPath,
        toString() {
            return url;
        }
    };
}

test('built-in browser presets keep their expected IDs and platforms', () => {
    assert.deepEqual(Object.keys(BUILT_IN_BROWSERS), [
        'chrome',
        'chromium',
        'edge',
        'firefox',
        'brave',
        'safari',
        'opera',
        'vivaldi',
        'zen',
        'browseros-neo',
        'comet'
    ]);

    for (const [id, browser] of Object.entries(BUILT_IN_BROWSERS)) {
        assert.ok(browser.label, `${id} should have a label`);
        assert.ok(Array.isArray(browser.platforms) && browser.platforms.length > 0, `${id} should list platforms`);

        if (browser.platforms.includes('darwin')) {
            const hasMacApplication = typeof browser.macApplication === 'string' && browser.macApplication.length > 0;
            const hasMacBundleId = typeof browser.macBundleId === 'string' && browser.macBundleId.length > 0;
            assert.ok(hasMacApplication || hasMacBundleId, `${id} should have a macOS application name or bundle identifier`);
        }
        if (browser.platforms.includes('linux')) {
            assert.ok(Array.isArray(browser.linuxCommands) && browser.linuxCommands.length > 0, `${id} should have Linux commands`);
        }
        if (browser.platforms.includes('win32')) {
            assert.equal(typeof browser.windowsCommands, 'function', `${id} should have Windows commands`);
            const commands = browser.windowsCommands();
            assert.ok(Array.isArray(commands) && commands.length > 0, `${id} should produce Windows candidates`);
        }
    }

    assert.deepEqual(BUILT_IN_BROWSERS.safari.platforms, ['darwin']);
    assert.equal(BUILT_IN_BROWSERS.comet.platforms.includes('linux'), false);
});

test('BrowserOS neo has exactly one built-in definition with the verified launchers', () => {
    const browserOsNeoEntries = Object.entries(BUILT_IN_BROWSERS)
        .filter(([, browser]) => browser.label === 'BrowserOS neo');
    assert.deepEqual(browserOsNeoEntries.map(([id]) => id), ['browseros-neo']);

    const browser = BUILT_IN_BROWSERS['browseros-neo'];
    assert.equal(browser.label, 'BrowserOS neo');
    assert.deepEqual(browser.platforms, ['darwin', 'linux']);
    assert.equal(browser.macBundleId, 'com.browseros.BrowserClaw');
    assert.equal(browser.macApplication, undefined);
    assert.deepEqual(browser.linuxCommands, ['browserclaw']);
    assert.deepEqual(getBuiltInLaunchStrategy('browseros-neo', 'darwin'), {
        kind: 'mac-bundle',
        bundleId: 'com.browseros.BrowserClaw'
    });
    assert.deepEqual(getBuiltInLaunchStrategy('browseros-neo', 'linux'), {
        kind: 'detached-candidates',
        commands: ['browserclaw']
    });
    assert.equal(getBuiltInLaunchStrategy('browseros-neo', 'win32'), null);
});

test('browseros-neo is opt-in while Chrome remains the only default-enabled browser', () => {
    assert.deepEqual(normalizeEnabledBrowserIds(['chrome', 'browseros-neo']), ['chrome', 'browseros-neo']);
    assert.deepEqual(
        getEnabledBuiltInBrowsers(['chrome', 'browseros-neo'], 'darwin').map(browser => browser.id),
        ['chrome', 'browseros-neo']
    );
    assert.deepEqual(
        getEnabledBuiltInBrowsers(['chrome', 'browseros-neo'], 'linux').map(browser => browser.id),
        ['chrome', 'browseros-neo']
    );
    assert.deepEqual(getEnabledBuiltInBrowsers(['chrome'], 'darwin').map(browser => browser.id), ['chrome']);
    assert.deepEqual(getEnabledBuiltInBrowsers(undefined, 'darwin'), []);
});

test('the legacy neo ID is not accepted as a BrowserOS neo alias', () => {
    assert.equal(Object.prototype.hasOwnProperty.call(BUILT_IN_BROWSERS, 'neo'), false);
    assert.deepEqual(normalizeEnabledBrowserIds(['neo']), []);
    assert.deepEqual(normalizeEnabledBrowserIds(['chrome', 'neo', 'browseros-neo']), ['chrome', 'browseros-neo']);
    assert.deepEqual(getEnabledBuiltInBrowsers(['neo'], 'darwin'), []);
    assert.deepEqual(getEnabledBuiltInBrowsers(['chrome', 'neo'], 'darwin').map(browser => browser.id), ['chrome']);
    assert.equal(getBuiltInLaunchStrategy('neo', 'darwin'), null);
    assert.equal(getBuiltInLaunchStrategy('neo', 'linux'), null);
    assert.equal(getBuiltInLaunchStrategy('neo', 'win32'), null);
});

test('the retired Arc browser is not exposed as a built-in preset', () => {
    assert.equal(Object.prototype.hasOwnProperty.call(BUILT_IN_BROWSERS, 'arc'), false);
    assert.deepEqual(normalizeEnabledBrowserIds(['arc']), []);
    assert.deepEqual(getEnabledBuiltInBrowsers(['arc'], 'darwin'), []);
    assert.equal(getBuiltInLaunchStrategy('arc', 'darwin'), null);
    assert.equal(getBuiltInLaunchStrategy('arc', 'win32'), null);
    assert.equal(getBuiltInLaunchStrategy('arc', 'linux'), null);
});

test('normalizeBrowserId trims and lowercases browser IDs', () => {
    assert.equal(normalizeBrowserId(' Chrome '), 'chrome');
    assert.equal(normalizeBrowserId('FIREFOX'), 'firefox');
    assert.equal(normalizeBrowserId(null), '');
    assert.equal(normalizeBrowserId(42), '');
});

test('normalizeEnabledBrowserIds normalizes, deduplicates and ignores unknown IDs', () => {
    assert.deepEqual(
        normalizeEnabledBrowserIds([' Chrome ', 'FIREFOX', 'chrome', 'unknown', null, 42, 'safari']),
        ['chrome', 'firefox', 'safari']
    );
    assert.deepEqual(normalizeEnabledBrowserIds('chrome'), []);
    assert.deepEqual(normalizeEnabledBrowserIds(undefined), []);
});

test('built-in visibility respects enabled settings and platform support', () => {
    assert.deepEqual(
        getEnabledBuiltInBrowsers(['chrome', 'safari'], 'linux').map(browser => browser.id),
        ['chrome']
    );
    assert.deepEqual(
        getEnabledBuiltInBrowsers(['chrome', 'safari'], 'darwin').map(browser => browser.id),
        ['chrome', 'safari']
    );
    assert.deepEqual(
        getEnabledBuiltInBrowsers(['chrome', 'edge', 'firefox'], 'linux').map(browser => browser.id),
        ['chrome', 'edge', 'firefox']
    );
    assert.deepEqual(getEnabledBuiltInBrowsers(['chrome'], 'linux').map(browser => browser.id), ['chrome']);
});

test('platform-specific launch strategies match built-in presets', () => {
    assert.deepEqual(getBuiltInLaunchStrategy('chrome', 'darwin'), {
        kind: 'mac-application',
        applicationName: 'Google Chrome'
    });
    assert.deepEqual(getBuiltInLaunchStrategy('safari', 'darwin'), {
        kind: 'mac-application',
        applicationName: 'Safari'
    });
    assert.deepEqual(getBuiltInLaunchStrategy('chrome', 'linux'), {
        kind: 'detached-candidates',
        commands: ['google-chrome', 'google-chrome-stable', 'chrome']
    });
    assert.equal(getBuiltInLaunchStrategy('safari', 'linux'), null);
    assert.equal(getBuiltInLaunchStrategy('comet', 'linux'), null);
    assert.equal(getBuiltInLaunchStrategy('unknown', 'linux'), null);
});

test('Windows launch strategies use Windows path separators', () => {
    const previousLocalAppData = process.env.LOCALAPPDATA;
    try {
        process.env.LOCALAPPDATA = 'C:\\Users\\Example\\AppData\\Local';
        const strategy = getBuiltInLaunchStrategy('chrome', 'win32');

        assert.equal(strategy.kind, 'detached-candidates');
        assert.ok(strategy.commands.includes('C:\\Users\\Example\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'));
        assert.ok(strategy.commands.includes('chrome.exe'));
    } finally {
        if (previousLocalAppData === undefined) {
            delete process.env.LOCALAPPDATA;
        } else {
            process.env.LOCALAPPDATA = previousLocalAppData;
        }
    }
});

test('normalizeCustomBrowsers accepts valid custom browser configurations', () => {
    const result = normalizeCustomBrowsers([
        {
            id: 'my-browser',
            label: ' My Browser ',
            command: ' /usr/bin/open ',
            args: ['-a', 'Google Chrome Beta', '{uri}']
        },
        {
            id: 'path-browser',
            label: 'Path Browser',
            command: 'path-browser'
        }
    ]);

    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.browsers, [
        {
            id: 'my-browser',
            label: 'My Browser',
            command: '/usr/bin/open',
            args: ['-a', 'Google Chrome Beta', '{uri}']
        },
        {
            id: 'path-browser',
            label: 'Path Browser',
            command: 'path-browser',
            args: ['{uri}']
        }
    ]);
});

test('normalizeCustomBrowsers treats a non-array setting as invalid', () => {
    const result = normalizeCustomBrowsers({ id: 'browser' });

    assert.deepEqual(result.browsers, []);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /array/i);
});

test('normalizeCustomBrowsers rejects reserved built-in IDs including browseros-neo', () => {
    const result = normalizeCustomBrowsers([
        { id: 'chrome', label: 'My Chrome', command: 'chrome' },
        { id: 'safari', label: 'My Safari', command: 'safari' },
        { id: 'browseros-neo', label: 'My BrowserOS neo', command: 'browseros-neo' }
    ]);

    assert.deepEqual(result.browsers, []);
    assert.equal(result.errors.length, 3);
    assert.match(result.errors[0], /reserved/i);
    assert.match(result.errors[1], /reserved/i);
    assert.match(result.errors[2], /reserved/i);
});

test('neo is an ordinary custom ID and is not an alias for browseros-neo', () => {
    const result = normalizeCustomBrowsers([
        { id: 'neo', label: 'My Custom Launcher', command: '/path/to/my-browser', args: ['{uri}'] }
    ]);

    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.browsers, [
        {
            id: 'neo',
            label: 'My Custom Launcher',
            command: '/path/to/my-browser',
            args: ['{uri}']
        }
    ]);
});

test('retired built-in IDs can be used for custom browser launchers', () => {
    const result = normalizeCustomBrowsers([
        { id: 'arc', label: 'My Custom Launcher', command: '/path/to/my-browser', args: ['{uri}'] }
    ]);

    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.browsers, [
        {
            id: 'arc',
            label: 'My Custom Launcher',
            command: '/path/to/my-browser',
            args: ['{uri}']
        }
    ]);
});

test('normalizeCustomBrowsers rejects duplicate custom browser IDs', () => {
    const result = normalizeCustomBrowsers([
        { id: 'custom', label: 'First', command: 'first-browser' },
        { id: 'custom', label: 'Second', command: 'second-browser' }
    ]);

    assert.equal(result.browsers.length, 1);
    assert.equal(result.browsers[0].label, 'First');
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /duplicate/i);
});

test('normalizeCustomBrowsers rejects malformed entries and executable definitions', () => {
    const result = normalizeCustomBrowsers([
        null,
        'not-an-object',
        [],
        { id: 'Upper', label: 'Upper', command: 'browser' },
        { id: 'missing-label', command: 'browser' },
        { id: 'empty-command', label: 'Empty Command', command: '   ' },
        { id: 'null-command', label: 'Null Command', command: 'bad\0browser' },
        { id: 'valid', label: 'Valid', command: 'browser' }
    ]);

    assert.deepEqual(result.browsers.map(browser => browser.id), ['valid']);
    assert.equal(result.errors.length, 7);
    assert.ok(result.errors.some(error => /object/i.test(error)));
    assert.ok(result.errors.some(error => /invalid id/i.test(error)));
    assert.ok(result.errors.some(error => /label/i.test(error)));
    assert.ok(result.errors.some(error => /executable command/i.test(error)));
    assert.ok(result.errors.some(error => /null bytes/i.test(error)));
});

test('normalizeCustomBrowsers rejects malformed arguments', () => {
    const result = normalizeCustomBrowsers([
        { id: 'bad-args-type', label: 'Bad Args', command: 'browser', args: '--flag' },
        { id: 'bad-arg-type', label: 'Bad Arg', command: 'browser', args: ['{uri}', 42] },
        { id: 'null-arg', label: 'Null Arg', command: 'browser', args: ['ok', 'bad\0arg'] }
    ]);

    assert.deepEqual(result.browsers, []);
    assert.equal(result.errors.length, 3);
    assert.ok(result.errors.some(error => /array of strings/i.test(error)));
    assert.ok(result.errors.some(error => /index 1 must be a string/i.test(error)));
    assert.ok(result.errors.some(error => /index 1 must not contain null bytes/i.test(error)));
});

test('custom argument expansion supports {uri}, {file} and argument arrays', () => {
    const uri = createUri('/tmp/My Folder/My File #1 &.html', 'file:///tmp/My%20Folder/My%20File%20%231%20%26.html');

    assert.equal(expandCustomArgument('{uri}', uri), uri.toString());
    assert.equal(expandCustomArgument('{file}', uri), uri.fsPath);
    assert.equal(expandCustomArgument('--file={file}&url={uri}', uri), `--file=${uri.fsPath}&url=${uri.toString()}`);
    assert.deepEqual(
        expandCustomArguments({
            args: ['-a', 'Google Chrome Beta', '--new-window', '{uri}']
        }, uri),
        ['-a', 'Google Chrome Beta', '--new-window', uri.toString()]
    );
    assert.deepEqual(expandCustomArguments({}, uri), [uri.toString()]);
});

test('custom argument expansion does not recursively expand placeholder-like paths', () => {
    const uri = createUri('/tmp/literal-{uri}.html', 'file:///tmp/literal-%7Buri%7D.html');

    assert.equal(expandCustomArgument('{file}', uri), '/tmp/literal-{uri}.html');
    assert.equal(expandCustomArgument('{uri}', uri), 'file:///tmp/literal-%7Buri%7D.html');
});

test('custom arguments preserve spaces and shell metacharacters as separate arguments', () => {
    const fsPath = '/tmp/A B; echo not-a-shell && $(nope).html';
    const uri = createUri(fsPath, 'file:///tmp/A%20B%3B%20echo%20not-a-shell%20%26%26%20%24(nope).html');

    const expanded = expandCustomArguments({
        args: ['-a', 'Browser Name With Spaces', '{file}', '{uri}']
    }, uri);

    assert.deepEqual(expanded, [
        '-a',
        'Browser Name With Spaces',
        fsPath,
        'file:///tmp/A%20B%3B%20echo%20not-a-shell%20%26%26%20%24(nope).html'
    ]);
});
