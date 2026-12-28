'use strict';

const vscode = require('vscode');
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const {
    BUILT_IN_BROWSERS,
    expandCustomArguments,
    getBuiltInLaunchStrategy,
    getEnabledBuiltInBrowsers,
    normalizeCustomBrowsers,
    normalizeEnabledBrowserIds
} = require('./lib/browsers');
const { launchDetached } = require('./lib/process');

const EXTENSIONS_CONTEXT_KEY = 'openLocalBrowser.supportedExtensions';
const BROWSER_CONTEXT_PREFIX = 'openLocalBrowser.browser.';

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
    const enabledBrowsers = new Set(normalizeEnabledBrowserIds(config.get('enabledBrowsers', ['chrome'])));
    const customConfig = normalizeCustomBrowsers(config.get('customBrowsers', []));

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

    if (customConfig.errors.length > 0) {
        vscode.window.showWarningMessage(
            `Open Local Browser ignored invalid custom browser settings: ${customConfig.errors.join(' ')}`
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

function launchMacApplication(applicationName, fileUri) {
    return new Promise(resolve => {
        try {
            execFile('/usr/bin/open', ['-a', applicationName, fileUri], { windowsHide: true }, error => {
                resolve(error ? { ok: false, error } : { ok: true });
            });
        } catch (error) {
            resolve({ ok: false, error });
        }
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

    const strategy = getBuiltInLaunchStrategy(browserId, process.platform);
    let result;
    if (!strategy) {
        result = { ok: false, error: new Error(`Unsupported operating system: ${process.platform}`) };
    } else if (strategy.kind === 'mac-application') {
        result = await launchMacApplication(strategy.applicationName, fileUri);
    } else if (process.platform === 'win32') {
        const candidates = strategy.commands;
        const existingPaths = candidates.filter(candidate => path.isAbsolute(candidate) && fs.existsSync(candidate));
        const pathCommands = candidates.filter(candidate => !path.isAbsolute(candidate));
        result = await launchFirstAvailable([...existingPaths, ...pathCommands], [fileUri]);
    } else {
        result = await launchFirstAvailable(strategy.commands, [fileUri]);
    }

    if (!result.ok) {
        const detail = result.error && result.error.message ? ` (${result.error.message})` : '';
        vscode.window.showErrorMessage(
            `Could not start ${browser.label}${detail}. Check that it is installed, or configure it as a custom browser.`
        );
    }
}

function getCustomBrowserConfig() {
    return normalizeCustomBrowsers(getConfiguration().get('customBrowsers', []));
}

async function launchCustomBrowser(browser, uri) {
    const args = expandCustomArguments(browser, uri);
    const result = await launchDetached(browser.command, args);

    if (!result.ok) {
        const detail = result.error && result.error.message
            ? result.error.message
            : 'Unknown launch error';
        vscode.window.showErrorMessage(
            `Could not start ${browser.label}: ${detail}. Check the custom browser command and arguments in settings.`
        );
    }
}

async function chooseBrowser(uri) {
    const target = getTargetUri(uri);
    if (!(await validateTarget(target))) return;

    const choices = getEnabledBuiltInBrowsers(
        getConfiguration().get('enabledBrowsers', ['chrome']),
        process.platform
    ).map(browser => ({
        label: browser.label,
        description: 'Built-in browser',
        browserId: browser.id
    }));

    const customConfig = getCustomBrowserConfig();
    for (const browser of customConfig.browsers) {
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

function registerSafeCommand(context, command, handler) {
    context.subscriptions.push(
        vscode.commands.registerCommand(command, async (...args) => {
            try {
                await handler(...args);
            } catch (error) {
                const detail = error && error.message ? error.message : String(error);
                vscode.window.showErrorMessage(`Open Local Browser command failed: ${detail}`);
            }
        })
    );
}

function activate(context) {
    registerSafeCommand(context, 'openLocalBrowser.choose', chooseBrowser);

    for (const browserId of Object.keys(BUILT_IN_BROWSERS)) {
        registerSafeCommand(context, `openLocalBrowser.open.${browserId}`, async uri => {
            const target = getTargetUri(uri);
            if (!(await validateTarget(target))) return;
            await launchBuiltInBrowser(browserId, target.toString());
        });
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
