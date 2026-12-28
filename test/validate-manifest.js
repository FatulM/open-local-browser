'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const source = fs.readFileSync(path.join(root, 'extension.js'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const design = fs.readFileSync(path.join(root, 'DESIGN.md'), 'utf8');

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

const extensionRegion = source.match(/const BUILT_IN_BROWSERS = \{([\s\S]*?)\n\};/);
assert.ok(extensionRegion, 'Built-in browser definitions should exist.');
const builtInIds = new Set(
    [...extensionRegion[1].matchAll(/^    ([a-z][a-z0-9]*): \{/gm)].map(match => match[1])
);

const commands = manifest.contributes.commands.map(command => command.command);
assert.ok(commands.includes('openLocalBrowser.choose'));
for (const command of commands.filter(id => id.startsWith('openLocalBrowser.open.'))) {
    const browserId = command.slice('openLocalBrowser.open.'.length);
    assert.ok(builtInIds.has(browserId), `Missing built-in browser definition: ${browserId}`);
}

const explorerMenus = manifest.contributes.menus['explorer/context'];
assert.ok(explorerMenus.some(item => item.command === 'openLocalBrowser.choose'));
for (const browserId of builtInIds) {
    assert.ok(
        explorerMenus.some(item => item.command === `openLocalBrowser.open.${browserId}`),
        `Missing Explorer menu contribution for ${browserId}`
    );
}

assert.match(source, /uri\.toString\(\)/, 'Built-in launchers should receive a serialized file URI.');
assert.match(source, /spawn\(command, args/);
assert.doesNotMatch(source, /shell\s*:\s*true/);
assert.doesNotMatch(source, /createServer\s*\(/, 'The extension must not start an HTTP server.');
assert.match(readme, /file:\/\//);
assert.match(readme, /does not start a web server/i);
assert.match(design, /file:\/\//);

for (const file of ['AGENTS.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'DESIGN.md', 'LICENSE', 'README.md', 'SECURITY.md']) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing project file: ${file}`);
}

console.log('Project manifest and static architecture checks passed.');
