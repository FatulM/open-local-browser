'use strict';

const vscode = require('vscode');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');

const EXTENSIONS_CONTEXT_KEY = 'openLocalBrowser.supportedExtensions';
const BROWSER_CONTEXT_PREFIX = 'openLocalBrowser.browser.';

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

function env(name) {
    if (name === 'PROGRAMFILES_X86') {
        return process.env['ProgramFiles(x86)'] || process.env.PROGRAMFILES || '';
    }
    return process.env[name] || '';
}

function winInstallPath(base, ...parts) {
    return base ? path.join(base, ...parts) : '';
}

function windowsPaths(...values) {
    return values.filter(value => typeof value === 'string' && value.length > 0);
}

function getConfiguration() {
    return vscode.workspace.getConfiguration('openLocalBrowser');
}

function normalizeExtensions(value) {
    if (!Array.isArray(value)) {
        return [];
    }

    return [...new Set(value
        .filter(item => typeof item === 'string')
        .map(item => item.trim().toLowerCase())
        .filter(Boolean)
        .map(item => item.startsWith('.') ? item : `.${item}`))];
}

function extensionContextEntries(extensions) {
    const entries = {};

    for (const extension of extensions) {
        const letters = extension.split('');
        const positions = [];
        for (let index = 0; index < letters.length; index += 1) {
            if (/[a-z]/i.test(letters[index])) {
                positions.push(index);
            }
        }

        // Include all common mixed-case permutations for short extensions.
        // For unusually long suffixes, include lower- and uppercase variants only.
        if (positions.length <= 10) {
            const combinations = 1 << positions.length;
            for (let mask = 0; mask < combinations; mask += 1) {
                const variant = letters.slice();
                positions.forEach((position, bit) => {
                    variant[position] = (mask & (1 << bit))
                        ? variant[position].toUpperCase()
                        : variant[position].toLowerCase();
                });
                entries[variant.join('')] = true;
            }
        } else {
            entries[extension] = true;
            entries[extension.toUpperCase()] = true;
        }
    }

    return entries;
}

async function refreshContextKeys() {
    const config = getConfiguration();
    const extensions = normalizeExtensions(config.get('extensions', []));
    const enabledBrowsers = new Set(config.get('enabledBrowsers', ['chrome']));

    await vscode.commands.executeCommand(
        'setContext',
        EXTENSIONS_CONTEXT_KEY,
        extensionContextEntries(extensions)
    );

    for (const [browserId, browser] of Object.entries(BUILT_IN_BROWSERS)) {
        const visible = enabledBrowsers.has(browserId)
            && browser.platforms.includes(process.platform);

        await vscode.commands.executeCommand(
            'setContext',
            `${BROWSER_CONTEXT_PREFIX}${browserId}Visible`,
            visible
        );
    }
}

function getTargetUri(uri) {
    if (uri instanceof vscode.Uri) {
        return uri;
    }

    const activeEditor = vscode.window.activeTextEditor;
    return activeEditor ? activeEditor.document.uri : undefined;
}

async function validateTarget(uri) {
    if (!(uri instanceof vscode.Uri) || uri.scheme !== 'file') {
        vscode.window.showWarningMessage('Select a local file in the VS Code Explorer or open a local file first.');
        return false;
    }

    const extension = path.extname(uri.fsPath).toLowerCase();
    const allowedExtensions = normalizeExtensions(getConfiguration().get('extensions', []));
    if (!allowedExtensions.includes(extension)) {
        vscode.window.showWarningMessage(`The file type "${extension || '(no extension)'}" is not enabled in Open Local Browser settings.`);
        return false;
    }

    try {
        const stat = await vscode.workspace.fs.stat(uri);
        if (stat.type & vscode.FileType.Directory) {
            vscode.window.showWarningMessage('Open Local Browser works with files, not folders.');
            return false;
        }
    } catch (error) {
        vscode.window.showErrorMessage(`Cannot access the selected file: ${error.message}`);
        return false;
    }

    return true;
}

function launchDetached(command, args) {
    return new Promise(resolve => {
        let settled = false;
        const child = spawn(command, args, {
            detached: true,
            stdio: 'ignore',
            windowsHide: true
        });

        child.once('error', error => {
            if (!settled) {
                settled = true;
                resolve({ ok: false, error });
            }
        });

        child.once('spawn', () => {
            if (!settled) {
                settled = true;
                child.unref();
                resolve({ ok: true });
            }
        });
    });
}

function launchMacApplication(applicationName, fileUri) {
    return new Promise(resolve => {
        execFile('/usr/bin/open', ['-a', applicationName, fileUri], { windowsHide: true }, error => {
            resolve(error ? { ok: false, error } : { ok: true });
        });
    });
}

async function launchFirstAvailable(commands, args) {
    let lastError;
    for (const command of commands) {
        const result = await launchDetached(command, args);
        if (result.ok) {
            return result;
        }
        lastError = result.error;
        if (lastError && lastError.code !== 'ENOENT') {
            break;
        }
    }
    return { ok: false, error: lastError || new Error('No executable candidates were configured.') };
}

async function launchBuiltInBrowser(browserId, fileUri) {
    const browser = BUILT_IN_BROWSERS[browserId];
    if (!browser) {
        vscode.window.showErrorMessage(`Unknown browser: ${browserId}`);
        return;
    }

    if (!browser.platforms.includes(process.platform)) {
        vscode.window.showWarningMessage(`${browser.label} is not configured for ${process.platform}.`);
        return;
    }

    let result;
    if (process.platform === 'darwin') {
        result = await launchMacApplication(browser.macApplication, fileUri);
    } else if (process.platform === 'linux') {
        result = await launchFirstAvailable(browser.linuxCommands || [], [fileUri]);
    } else if (process.platform === 'win32') {
        const candidates = browser.windowsCommands ? browser.windowsCommands() : [];
        const existingPaths = candidates.filter(candidate => path.isAbsolute(candidate) && fs.existsSync(candidate));
        const pathCommands = candidates.filter(candidate => !path.isAbsolute(candidate));
        result = await launchFirstAvailable([...existingPaths, ...pathCommands], [fileUri]);
    } else {
        result = { ok: false, error: new Error(`Unsupported operating system: ${process.platform}`) };
    }

    if (!result.ok) {
        const detail = result.error && result.error.message ? ` (${result.error.message})` : '';
        vscode.window.showErrorMessage(
            `Could not start ${browser.label}${detail}. Check that it is installed, or configure it as a custom browser.`
        );
    }
}

function getCustomBrowsers() {
    const configured = getConfiguration().get('customBrowsers', []);
    if (!Array.isArray(configured)) {
        return [];
    }

    const reservedIds = new Set(Object.keys(BUILT_IN_BROWSERS));
    const seenIds = new Set();

    return configured.filter(browser => {
        if (!browser || typeof browser !== 'object') return false;
        const id = typeof browser.id === 'string' ? browser.id.trim() : '';
        const label = typeof browser.label === 'string' ? browser.label.trim() : '';
        const command = typeof browser.command === 'string' ? browser.command.trim() : '';
        if (!/^[a-z0-9][a-z0-9._-]*$/.test(id) || !label || !command) return false;
        if (reservedIds.has(id) || seenIds.has(id)) return false;
        seenIds.add(id);
        return true;
    });
}

function expandCustomArgument(argument, uri) {
    return String(argument)
        .replaceAll('{file}', uri.fsPath)
        .replaceAll('{uri}', uri.toString());
}

async function launchCustomBrowser(browser, uri) {
    const args = Array.isArray(browser.args) ? browser.args : ['{uri}'];
    const expandedArgs = args.map(argument => expandCustomArgument(argument, uri));
    const result = await launchDetached(browser.command, expandedArgs);

    if (!result.ok) {
        vscode.window.showErrorMessage(
            `Could not start ${browser.label}: ${result.error.message}. Check the custom browser command and arguments in settings.`
        );
    }
}

async function chooseBrowser(uri) {
    const target = getTargetUri(uri);
    if (!(await validateTarget(target))) return;

    const enabledIds = new Set(getConfiguration().get('enabledBrowsers', ['chrome']));
    const choices = Object.entries(BUILT_IN_BROWSERS)
        .filter(([id, browser]) => enabledIds.has(id) && browser.platforms.includes(process.platform))
        .map(([id, browser]) => ({
            label: browser.label,
            description: 'Built-in browser',
            browserId: id
        }));

    for (const browser of getCustomBrowsers()) {
        choices.push({
            label: browser.label,
            description: `Custom · ${browser.command}`,
            customBrowser: browser
        });
    }

    if (choices.length === 0) {
        vscode.window.showInformationMessage('No browsers are enabled. Configure Open Local Browser settings first.');
        return;
    }

    const selected = await vscode.window.showQuickPick(choices, {
        placeHolder: 'Choose a browser to open this local file'
    });
    if (!selected) return;

    if (selected.browserId) {
        await launchBuiltInBrowser(selected.browserId, target.toString());
    } else {
        await launchCustomBrowser(selected.customBrowser, target);
    }
}

function activate(context) {
    context.subscriptions.push(
        vscode.commands.registerCommand('openLocalBrowser.choose', chooseBrowser)
    );

    for (const browserId of Object.keys(BUILT_IN_BROWSERS)) {
        context.subscriptions.push(
            vscode.commands.registerCommand(`openLocalBrowser.open.${browserId}`, async uri => {
                const target = getTargetUri(uri);
                if (!(await validateTarget(target))) return;
                await launchBuiltInBrowser(browserId, target.toString());
            })
        );
    }

    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(event => {
            if (
                event.affectsConfiguration('openLocalBrowser.extensions')
                || event.affectsConfiguration('openLocalBrowser.enabledBrowsers')
                || event.affectsConfiguration('openLocalBrowser.customBrowsers')
            ) {
                void refreshContextKeys().catch(error => {
                    vscode.window.showWarningMessage(`Open Local Browser could not refresh its Explorer menu: ${error.message}`);
                });
            }
        })
    );

    void refreshContextKeys().catch(error => {
        vscode.window.showWarningMessage(`Open Local Browser could not refresh its Explorer menu: ${error.message}`);
    });
}

function deactivate() {
    // No long-lived processes or resources are kept by the extension.
}

module.exports = {
    activate,
    deactivate
};
