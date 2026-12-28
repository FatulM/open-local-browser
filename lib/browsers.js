'use strict';

const path = require('node:path');

const BUILT_IN_BROWSERS = {
    chrome: {
        label: 'Chrome',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Google Chrome',
        linuxCommands: ['google-chrome', 'google-chrome-stable', 'chrome'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Google', 'Chrome', 'Application', 'chrome.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Google', 'Chrome', 'Application', 'chrome.exe'),
            winInstallPath(env('PROGRAMFILES_X86'), 'Google', 'Chrome', 'Application', 'chrome.exe'),
            'chrome.exe'
        )
    },
    chromium: {
        label: 'Chromium',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Chromium',
        linuxCommands: ['chromium', 'chromium-browser', 'chromium-freeworld'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Chromium', 'Application', 'chrome.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Chromium', 'Application', 'chrome.exe'),
            'chromium.exe',
            'chrome.exe'
        )
    },
    edge: {
        label: 'Microsoft Edge',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Microsoft Edge',
        linuxCommands: ['microsoft-edge', 'microsoft-edge-stable', 'microsoft-edge-beta'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('PROGRAMFILES_X86'), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            winInstallPath(env('LOCALAPPDATA'), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            'msedge.exe'
        )
    },
    firefox: {
        label: 'Firefox',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Firefox',
        linuxCommands: ['firefox'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('PROGRAMFILES'), 'Mozilla Firefox', 'firefox.exe'),
            winInstallPath(env('PROGRAMFILES_X86'), 'Mozilla Firefox', 'firefox.exe'),
            winInstallPath(env('LOCALAPPDATA'), 'Mozilla Firefox', 'firefox.exe'),
            'firefox.exe'
        )
    },
    brave: {
        label: 'Brave',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Brave Browser',
        linuxCommands: ['brave-browser', 'brave-browser-stable', 'brave'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
            winInstallPath(env('PROGRAMFILES'), 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
            winInstallPath(env('PROGRAMFILES_X86'), 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
            'brave.exe'
        )
    },
    safari: {
        label: 'Safari',
        platforms: ['darwin'],
        macApplication: 'Safari'
    },
    opera: {
        label: 'Opera',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Opera',
        linuxCommands: ['opera'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Programs', 'Opera', 'opera.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Opera', 'launcher.exe'),
            winInstallPath(env('PROGRAMFILES_X86'), 'Opera', 'launcher.exe'),
            'opera.exe'
        )
    },
    vivaldi: {
        label: 'Vivaldi',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Vivaldi',
        linuxCommands: ['vivaldi-stable', 'vivaldi'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Vivaldi', 'Application', 'vivaldi.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Vivaldi', 'Application', 'vivaldi.exe'),
            winInstallPath(env('PROGRAMFILES_X86'), 'Vivaldi', 'Application', 'vivaldi.exe'),
            'vivaldi.exe'
        )
    },
    arc: {
        label: 'Arc',
        platforms: ['darwin', 'win32'],
        macApplication: 'Arc',
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Programs', 'Arc', 'Arc.exe'),
            winInstallPath(env('LOCALAPPDATA'), 'Arc', 'Application', 'Arc.exe'),
            'Arc.exe'
        )
    },
    zen: {
        label: 'Zen Browser',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Zen',
        linuxCommands: ['zen', 'zen-browser'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Programs', 'Zen Browser', 'zen.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Zen Browser', 'zen.exe'),
            'zen.exe'
        )
    },
    neo: {
        label: 'Norton Neo',
        platforms: ['darwin', 'linux', 'win32'],
        macApplication: 'Neo',
        linuxCommands: ['neo', 'neo-browser'],
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Programs', 'Neo', 'Neo.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Neo', 'Neo.exe'),
            'Neo.exe'
        )
    },
    comet: {
        label: 'Perplexity Comet',
        platforms: ['darwin', 'win32'],
        macApplication: 'Comet',
        windowsCommands: () => windowsPaths(
            winInstallPath(env('LOCALAPPDATA'), 'Programs', 'Comet', 'Comet.exe'),
            winInstallPath(env('LOCALAPPDATA'), 'Perplexity', 'Comet', 'Application', 'Comet.exe'),
            winInstallPath(env('PROGRAMFILES'), 'Comet', 'Comet.exe'),
            'Comet.exe'
        )
    }
};

const CUSTOM_BROWSER_ID_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;
const CUSTOM_BROWSER_DEFAULT_ARGS = ['{uri}'];

function env(name) {
    if (name === 'PROGRAMFILES_X86') {
        return process.env['ProgramFiles(x86)'] || process.env.PROGRAMFILES || '';
    }
    return process.env[name] || '';
}

function winInstallPath(base, ...parts) {
    return base ? path.win32.join(base, ...parts) : '';
}

function windowsPaths(...values) {
    return values.filter(value => typeof value === 'string' && value.length > 0);
}

function normalizeBrowserId(value) {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function normalizeEnabledBrowserIds(value, browserDefinitions = BUILT_IN_BROWSERS) {
    if (!Array.isArray(value)) {
        return [];
    }

    const knownIds = new Set(Object.keys(browserDefinitions));
    const seen = new Set();
    const normalized = [];

    for (const entry of value) {
        const id = normalizeBrowserId(entry);
        if (!knownIds.has(id) || seen.has(id)) {
            continue;
        }
        seen.add(id);
        normalized.push(id);
    }

    return normalized;
}

function getEnabledBuiltInBrowsers(enabledValue, platform = process.platform, browserDefinitions = BUILT_IN_BROWSERS) {
    const enabledIds = new Set(normalizeEnabledBrowserIds(enabledValue, browserDefinitions));

    return Object.entries(browserDefinitions)
        .filter(([id, browser]) => enabledIds.has(id) && browser.platforms.includes(platform))
        .map(([id, browser]) => ({ id, ...browser }));
}

function getBuiltInLaunchStrategy(browserId, platform = process.platform, browserDefinitions = BUILT_IN_BROWSERS) {
    const browser = browserDefinitions[browserId];
    if (!browser || !browser.platforms.includes(platform)) {
        return null;
    }

    if (platform === 'darwin') {
        if (!browser.macApplication) {
            return null;
        }
        return { kind: 'mac-application', applicationName: browser.macApplication };
    }

    if (platform === 'linux') {
        return {
            kind: 'detached-candidates',
            commands: Array.isArray(browser.linuxCommands) ? [...browser.linuxCommands] : []
        };
    }

    if (platform === 'win32') {
        return {
            kind: 'detached-candidates',
            commands: typeof browser.windowsCommands === 'function' ? browser.windowsCommands() : []
        };
    }

    return null;
}

function validateCustomBrowserEntry(entry, index, reservedIds, seenIds) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        return {
            ok: false,
            error: `Custom browser at index ${index} must be an object.`
        };
    }

    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!id || !CUSTOM_BROWSER_ID_PATTERN.test(id)) {
        return {
            ok: false,
            error: `Custom browser at index ${index} has an invalid id. IDs must match ${CUSTOM_BROWSER_ID_PATTERN}.`
        };
    }

    if (reservedIds.has(id)) {
        return {
            ok: false,
            error: `Custom browser id "${id}" is reserved for a built-in browser.`
        };
    }

    if (seenIds.has(id)) {
        return {
            ok: false,
            error: `Duplicate custom browser id: "${id}".`
        };
    }

    const label = typeof entry.label === 'string' ? entry.label.trim() : '';
    if (!label) {
        return {
            ok: false,
            error: `Custom browser "${id}" must have a non-empty label.`
        };
    }

    const command = typeof entry.command === 'string' ? entry.command.trim() : '';
    if (!command) {
        return {
            ok: false,
            error: `Custom browser "${id}" must have a non-empty executable command.`
        };
    }

    if (command.includes('\0')) {
        return {
            ok: false,
            error: `Custom browser "${id}" command must not contain null bytes.`
        };
    }

    let rawArgs = CUSTOM_BROWSER_DEFAULT_ARGS.slice();
    if (entry.args !== undefined) {
        if (!Array.isArray(entry.args)) {
            return {
                ok: false,
                error: `Custom browser "${id}" arguments must be an array of strings.`
            };
        }
        rawArgs = entry.args;
    }

    const args = [];
    for (let argumentIndex = 0; argumentIndex < rawArgs.length; argumentIndex += 1) {
        const argument = rawArgs[argumentIndex];
        if (typeof argument !== 'string') {
            return {
                ok: false,
                error: `Custom browser "${id}" argument at index ${argumentIndex} must be a string.`
            };
        }
        if (argument.includes('\0')) {
            return {
                ok: false,
                error: `Custom browser "${id}" argument at index ${argumentIndex} must not contain null bytes.`
            };
        }
        args.push(argument);
    }

    return {
        ok: true,
        browser: {
            id,
            label,
            command,
            args
        }
    };
}

function normalizeCustomBrowsers(configured, browserDefinitions = BUILT_IN_BROWSERS) {
    if (!Array.isArray(configured)) {
        return {
            browsers: [],
            errors: ['Custom browser settings must be an array.']
        };
    }

    const reservedIds = new Set(Object.keys(browserDefinitions));
    const seenIds = new Set();
    const browsers = [];
    const errors = [];

    configured.forEach((entry, index) => {
        const result = validateCustomBrowserEntry(entry, index, reservedIds, seenIds);
        if (result.ok) {
            seenIds.add(result.browser.id);
            browsers.push(result.browser);
        } else {
            errors.push(result.error);
        }
    });

    return { browsers, errors };
}

function expandCustomArgument(argument, uri) {
    const filePath = uri && typeof uri.fsPath === 'string' ? uri.fsPath : '';
    const uriValue = uri && typeof uri.toString === 'function' ? uri.toString() : '';

    return String(argument).replace(/\{(uri|file)\}/g, (match, token) => {
        return token === 'uri' ? uriValue : filePath;
    });
}

function expandCustomArguments(browser, uri) {
    if (!browser || !Array.isArray(browser.args)) {
        return CUSTOM_BROWSER_DEFAULT_ARGS.map(argument => expandCustomArgument(argument, uri));
    }

    return browser.args.map(argument => expandCustomArgument(argument, uri));
}

module.exports = {
    BUILT_IN_BROWSERS,
    CUSTOM_BROWSER_DEFAULT_ARGS,
    CUSTOM_BROWSER_ID_PATTERN,
    expandCustomArgument,
    expandCustomArguments,
    getBuiltInLaunchStrategy,
    getEnabledBuiltInBrowsers,
    normalizeBrowserId,
    normalizeCustomBrowsers,
    normalizeEnabledBrowserIds
};
