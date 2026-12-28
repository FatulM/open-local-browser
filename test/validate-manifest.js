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
assert.equal(manifest.version, '0.1.1');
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
assert.equal(JSON.stringify(manifest).includes('openLocalBrowser.open.neo'), false);
assert.equal(JSON.stringify(manifest).includes('Norton Neo'), false);
for (const [name, runtimeSource] of runtimeSources) {
    assert.equal(runtimeSource.includes('Norton Neo'), false, `${name} must not reference Norton Neo`);
    assert.equal(runtimeSource.includes('openLocalBrowser.open.neo'), false, `${name} must not reference the removed neo command`);
}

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

const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
assert.match(changelog, /^## 0\.1\.1 - 2026-12-28$/m, 'CHANGELOG must include the 0.1.1 release section');
assert.match(changelog, /^## 0\.1\.0 - 2026-12-28$/m, 'CHANGELOG must preserve the 0.1.0 release history');
assert.match(changelog, /\*\*Breaking configuration change:\*\*/, 'CHANGELOG must flag the breaking configuration change');
assert.ok(
    changelog.indexOf('## 0.1.1 - 2026-12-28') < changelog.indexOf('## 0.1.0 - 2026-12-28'),
    'CHANGELOG must list 0.1.1 before 0.1.0'
);
assert.match(changelog, /Norton Neo/, 'Historical 0.1.0 changelog entry should be preserved');

for (const [name, text] of [['README.md', readme], ['DESIGN.md', design]]) {
    assert.equal(text.includes('Norton Neo'), false, `${name} must not describe the old Norton Neo preset`);
    assert.equal(text.includes('openLocalBrowser.open.neo'), false, `${name} must not reference the removed neo command ID`);
    assert.equal(text.includes('`neo`') && !text.includes('browseros-neo'), false, `${name} must not document neo as a browser ID`);
    assert.equal(/\|\s*`neo`\s*\|/.test(text), false, `${name} must not list neo in a browser table`);
    assert.equal(/"neo"/.test(text), false, `${name} must not show neo in a settings example`);
    assert.match(text, /com\.browseros\.BrowserClaw/, `${name} must document the verified BrowserOS neo bundle identifier`);
    assert.match(text, /browseros-neo/, `${name} must document the browseros-neo identifier`);
}

assert.ok(
    readme.includes('**Configuration change:** The built-in BrowserOS neo identifier is now `browseros-neo`. The previous identifier `neo` is no longer supported. Users who previously enabled BrowserOS neo using `neo` must update their `openLocalBrowser.enabledBrowsers` setting.'),
    'README must include the configuration change notice'
);
for (const link of [
    'https://www.browseros.com/',
    'https://www.browseros.com/download/',
    'https://docs.browseros.com/',
    'https://github.com/browseros-ai/BrowserOS',
    'https://github.com/browseros-ai/homebrew-tap'
]) {
    assert.ok(readme.includes(link), `README must link to ${link}`);
}
assert.ok(readme.includes('brew tap browseros-ai/tap'), 'README must document the Homebrew tap');
assert.ok(readme.includes('brew install --cask browseros-neo'), 'README must document the Homebrew cask');
assert.match(readme, /separate browser product from regular BrowserOS/);
assert.ok(readme.includes('open-local-browser-0.1.1.vsix'), 'README must reference the 0.1.1 VSIX');
assert.ok(
    readme.includes('https://github.com/FatulM/open-local-browser/releases/tag/v0.1.1'),
    'README must link to the v0.1.1 release'
);
assert.equal(readme.includes('open-local-browser-0.1.0.vsix'), false, 'README must not advertise the old 0.1.0 VSIX filename');
assert.match(design, /does not migrate settings automatically/i);
assert.match(design, /open-local-browser-0\.1\.1\.vsix/);

const readmeJsonExamples = [...readme.matchAll(/```json\n([\s\S]*?)```/g)].map(match => JSON.parse(match[1]));
assert.ok(
    readmeJsonExamples.some(example =>
        Array.isArray(example['openLocalBrowser.extensions']) &&
        example['openLocalBrowser.extensions'].join(',') === '.html,.htm,.pdf,.svg,.png,.jpg,.jpeg,.webp,.gif,.xml,.json,.md,.txt' &&
        Array.isArray(example['openLocalBrowser.enabledBrowsers']) &&
        example['openLocalBrowser.enabledBrowsers'].join(',') === 'chrome,safari,edge,firefox,browseros-neo'
    ),
    'README settings example must include Safari after Chrome and .txt after .md in the documented order'
);
assert.ok(
    readme.includes('**Note:** Safari is available as a built-in browser integration on macOS only. Other configured browsers depend on their availability on the user\'s operating system.'),
    'README must note that Safari is macOS only'
);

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
