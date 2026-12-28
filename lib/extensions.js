'use strict';

const path = require('node:path');

const MAX_VARIANTS_PER_EXTENSION = 32;
const MAX_CONTEXT_ENTRIES = 4096;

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

function getFileExtension(filePath) {
    return path.extname(String(filePath)).toLowerCase();
}

function isExtensionAllowed(filePath, extensions) {
    return normalizeExtensions(extensions).includes(getFileExtension(filePath));
}

function extensionCaseVariants(extension, limit = MAX_VARIANTS_PER_EXTENSION) {
    const maxVariants = Math.max(1, Math.floor(limit));
    const lower = extension.toLowerCase();
    const variants = new Set();

    const add = value => {
        if (variants.size < maxVariants) {
            variants.add(value);
        }
    };

    add(lower);
    add(lower.toUpperCase());
    if (variants.size >= maxVariants) {
        return [...variants];
    }

    const letters = lower.split('');
    const positions = [];
    for (let index = 0; index < letters.length; index += 1) {
        if (letters[index] >= 'a' && letters[index] <= 'z') {
            positions.push(index);
        }
    }

    const makeVariant = indexes => {
        const variant = letters.slice();
        for (const position of indexes) {
            variant[position] = variant[position].toUpperCase();
        }
        return variant.join('');
    };

    function* combinations(start, size, chosen) {
        if (chosen.length === size) {
            yield chosen.slice();
            return;
        }

        const remaining = positions.length - start;
        const needed = size - chosen.length;
        if (remaining < needed) {
            return;
        }

        for (let index = start; index < positions.length; index += 1) {
            chosen.push(positions[index]);
            yield* combinations(index + 1, size, chosen);
            chosen.pop();
        }
    }

    for (let size = 1; size <= positions.length && variants.size < maxVariants; size += 1) {
        for (const combination of combinations(0, size, [])) {
            add(makeVariant(combination));
            if (variants.size >= maxVariants) {
                break;
            }
        }
    }

    return [...variants];
}

function extensionContextEntries(extensions, options = {}) {
    const normalized = normalizeExtensions(extensions);
    const entries = {};

    if (normalized.length === 0) {
        return entries;
    }

    const configuredPerExtension = Number.isFinite(options.perExtensionLimit)
        ? options.perExtensionLimit
        : MAX_VARIANTS_PER_EXTENSION;
    const totalLimit = Number.isFinite(options.totalLimit)
        ? options.totalLimit
        : MAX_CONTEXT_ENTRIES;
    const maxPerExtension = Math.max(
        2,
        Math.min(Math.floor(configuredPerExtension), Math.floor(totalLimit / normalized.length))
    );

    for (const extension of normalized) {
        for (const variant of extensionCaseVariants(extension, maxPerExtension)) {
            entries[variant] = true;
        }
    }

    return entries;
}

module.exports = {
    MAX_CONTEXT_ENTRIES,
    MAX_VARIANTS_PER_EXTENSION,
    extensionCaseVariants,
    extensionContextEntries,
    getFileExtension,
    isExtensionAllowed,
    normalizeExtensions
};
