'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const source = fs.readFileSync(path.join(root, 'extension.js'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const design = fs.readFileSync(path.join(root, 'DESIGN.md'), 'utf8');
const runtimeSources = [
    ['extension.js', source],
    ...fs.readdirSync(path.join(root, 'lib'))
        .filter(name => name.endsWith('.js'))
        .sort()
        .map(name => [`lib/${name}`, fs.readFileSync(path.join(root, 'lib', name), 'utf8')])
];

const { BUILT_IN_BROWSERS } = require(path.join(root, 'lib', 'browsers.js'));

assert.equal(manifest.name, 'open-local-browser');
assert.equal(manifest.displayName, 'Open Local Browser');
assert.equal(manifest.license, 'BSD-3-Clause');
assert.equal(manifest.publisher, 'open-local-browser-community');
assert.equal(manifest.main, './extension.js');
assert.equal(manifest.contributes.configuration.title, 'Open Local Browser');

const properties = manifest.contributes.configuration.properties;
assert.ok(properties['openLocalBrowser.extensions']);
assert.ok(properties['openLocalBrowser.enabledBrowsers']);
assert.ok(properties['openLocalBrowser.customBrowsers']);
assert.deepEqual(properties['openLocalBrowser.enabledBrowsers'].default, ['chrome']);

const builtInIds = new Set(Object.keys(BUILT_IN_BROWSERS));
assert.equal(builtInIds.has('arc'), false, 'Retired Arc browser must not be a built-in preset');
assert.equal(builtInIds.has('browseros-neo'), true, 'BrowserOS neo must use the browseros-neo built-in ID');
assert.equal(builtInIds.has('neo'), false, 'The legacy neo ID must not be a built-in browser or alias');
assert.equal(BUILT_IN_BROWSERS['browseros-neo'].label, 'BrowserOS neo');
assert.equal(
    manifest.contributes.commands.find(item => item.command === 'openLocalBrowser.open.browseros-neo').title,
    'Open with BrowserOS neo'
);

const commands = manifest.contributes.commands.map(command => command.command);
assert.ok(commands.includes('openLocalBrowser.choose'));
const contributedBrowserIds = commands
    .filter(id => id.startsWith('openLocalBrowser.open.'))
    .map(id => id.slice('openLocalBrowser.open.'.length));
assert.deepEqual(contributedBrowserIds.sort(), [...builtInIds].sort());

const enabledBrowserEnum = properties['openLocalBrowser.enabledBrowsers'].items.enum;
assert.deepEqual([...enabledBrowserEnum].sort(), [...builtInIds].sort());
assert.equal(enabledBrowserEnum.includes('arc'), false);

const explorerMenus = manifest.contributes.menus['explorer/context'];
assert.ok(explorerMenus.some(item => item.command === 'openLocalBrowser.choose'));
for (const browserId of builtInIds) {
    assert.ok(
        explorerMenus.some(item => item.command === `openLocalBrowser.open.${browserId}`),
        `Missing Explorer menu contribution for ${browserId}`
    );
}
for (const item of explorerMenus.filter(entry => entry.command.startsWith('openLocalBrowser.open.'))) {
    const browserId = item.command.slice('openLocalBrowser.open.'.length);
    assert.ok(builtInIds.has(browserId), `Stale Explorer menu contribution for ${browserId}`);
}

const commandPalette = manifest.contributes.menus.commandPalette;
for (const browserId of builtInIds) {
    assert.ok(
        commandPalette.some(item => item.command === `openLocalBrowser.open.${browserId}` && item.when === 'false'),
        `Missing Command Palette suppression for ${browserId}`
    );
}

const processSource = runtimeSources.find(([name]) => name === 'lib/process.js')[1];
assert.match(source, /\.toString\(\)/, 'Built-in launchers should receive a serialized file URI.');
assert.match(processSource, /spawnImpl\(command, args/, 'Process launching should pass executable and arguments separately.');
assert.match(processSource, /shell:\s*false/, 'Process launching should explicitly disable shell execution.');
for (const [name, runtimeSource] of runtimeSources) {
    assert.doesNotMatch(runtimeSource, /shell\s*:\s*true/, `${name} must not enable shell execution.`);
    assert.doesNotMatch(runtimeSource, /createServer\s*\(/, `${name} must not start an HTTP server.`);
}
assert.match(readme, /file:\/\//);
assert.match(readme, /does not start a web server/i);
assert.match(design, /file:\/\//);

for (const file of ['AGENTS.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'DESIGN.md', 'LICENSE', 'README.md', 'SECURITY.md']) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing project file: ${file}`);
}

const testFiles = fs.readdirSync(path.join(root, 'test'))
    .filter(name => name.endsWith('.test.js'))
    .sort()
    .map(name => path.join('test', name));

if (!process.env.NODE_TEST_CONTEXT && testFiles.length > 0) {
    const result = spawnSync(process.execPath, ['--test', ...testFiles], {
        cwd: root,
        stdio: 'inherit'
    });
    if (result.error) {
        throw result.error;
    }
    if (result.status !== 0) {
        process.exit(result.status || 1);
    }
}

console.log('Project manifest and static architecture checks passed.');
