'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    MAX_CONTEXT_ENTRIES,
    MAX_VARIANTS_PER_EXTENSION,
    extensionCaseVariants,
    extensionContextEntries,
    getFileExtension,
    isExtensionAllowed,
    normalizeExtensions
} = require('../lib/extensions');

test('normalizeExtensions trims, lowercases, adds leading dots and removes duplicates', () => {
    const normalized = normalizeExtensions([
        ' HTML ',
        '.PDF',
        'html',
        'HTMl',
        '.HtMl',
        '',
        null,
        undefined,
        42,
        'JPEG',
        '.WebP'
    ]);

    assert.deepEqual(normalized, ['.html', '.pdf', '.jpeg', '.webp']);
});

test('normalizeExtensions ignores non-array values', () => {
    assert.deepEqual(normalizeExtensions('html'), []);
    assert.deepEqual(normalizeExtensions(undefined), []);
    assert.deepEqual(normalizeExtensions(null), []);
});

test('getFileExtension lowercases the suffix', () => {
    assert.equal(getFileExtension('Page.HTML'), '.html');
    assert.equal(getFileExtension('archive.tar.GZ'), '.gz');
    assert.equal(getFileExtension('README'), '');
});

test('isExtensionAllowed validates file extensions case-insensitively', () => {
    assert.equal(isExtensionAllowed('Page.HTML', ['.html']), true);
    assert.equal(isExtensionAllowed('Page.Html', ['html']), true);
    assert.equal(isExtensionAllowed('Page.hTmL', ['.HTMl']), true);
    assert.equal(isExtensionAllowed('Page.md', ['.html', '.pdf']), false);
    assert.equal(isExtensionAllowed('README', ['.html']), false);
});

test('extensionCaseVariants covers common mixed-case extensions', () => {
    const variants = extensionCaseVariants('.html');

    assert.ok(variants.includes('.html'));
    assert.ok(variants.includes('.HTML'));
    assert.ok(variants.includes('.Html'));
    assert.ok(variants.includes('.hTmL'));
    assert.ok(variants.includes('.HTmL'));
    assert.equal(variants.length, 16);
});

test('extensionCaseVariants supports long lowercase, uppercase and title-case variants', () => {
    const variants = extensionCaseVariants('.superlongextensionname');

    assert.ok(variants.includes('.superlongextensionname'));
    assert.ok(variants.includes('.SUPERLONGEXTENSIONNAME'));
    assert.ok(variants.includes('.Superlongextensionname'));
    assert.ok(variants.length <= MAX_VARIANTS_PER_EXTENSION);
});

test('extensionCaseVariants stays bounded for long and mixed-case extensions', () => {
    const variants = extensionCaseVariants('.abcdefghijklmnopqrstuvwxyz', 12);

    assert.equal(variants.length, 12);
    assert.ok(variants.includes('.abcdefghijklmnopqrstuvwxyz'));
    assert.ok(variants.includes('.ABCDEFGHIJKLMNOPQRSTUVWXYZ'));
    assert.ok(variants.includes('.Abcdefghijklmnopqrstuvwxyz'));
});

test('extensionContextEntries normalizes configured extensions before generating keys', () => {
    const entries = extensionContextEntries(['HTML', '.html', '.HtMl', 'PDF']);

    assert.equal(entries['.html'], true);
    assert.equal(entries['.HTML'], true);
    assert.equal(entries['.HtMl'], true);
    assert.equal(entries['.pdf'], true);
    assert.equal(entries['.PDF'], true);
    assert.equal(Object.prototype.hasOwnProperty.call(entries, '.md'), false);
});

test('extensionContextEntries covers mixed-case and long extensions', () => {
    const entries = extensionContextEntries(['.html', '.SuperLongExtensionName']);

    assert.equal(entries['.hTmL'], true);
    assert.equal(entries['.superlongextensionname'], true);
    assert.equal(entries['.SUPERLONGEXTENSIONNAME'], true);
    assert.equal(entries['.Superlongextensionname'], true);
    assert.equal(Object.keys(entries).length <= MAX_CONTEXT_ENTRIES, true);
});

test('extensionContextEntries stays bounded for large extension configurations', () => {
    const extensions = [];
    for (let index = 0; index < 600; index += 1) {
        extensions.push(`.extension${String(index).padStart(4, '0')}suffix`);
    }

    const entries = extensionContextEntries(extensions);
    const keys = Object.keys(entries);

    assert.ok(keys.length <= MAX_CONTEXT_ENTRIES);
    assert.equal(entries['.extension0000suffix'], true);
    assert.equal(entries['.EXTENSION0000SUFFIX'], true);
    assert.equal(entries['.extension0599suffix'], true);
    assert.equal(entries['.EXTENSION0599SUFFIX'], true);
});

test('extensionContextEntries respects a bounded total budget without dropping base variants', () => {
    const entries = extensionContextEntries(['.html', '.pdf'], { totalLimit: 8 });

    assert.ok(Object.keys(entries).length <= 8);
    for (const extension of ['.html', '.pdf']) {
        assert.equal(entries[extension], true);
        assert.equal(entries[extension.toUpperCase()], true);
    }
});
