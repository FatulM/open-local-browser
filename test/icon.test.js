'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const iconRelativePath = manifest.icon;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngHeader(buffer) {
    assert.ok(buffer.length >= 33, 'PNG file is too short to contain a header');
    assert.ok(buffer.subarray(0, 8).equals(PNG_SIGNATURE), 'File must start with the PNG signature');
    assert.equal(buffer.toString('ascii', 12, 16), 'IHDR', 'First PNG chunk must be IHDR');

    return {
        width: buffer.readUInt32BE(16),
        height: buffer.readUInt32BE(20),
        bitDepth: buffer[24],
        colorType: buffer[25],
        compression: buffer[26],
        filter: buffer[27],
        interlace: buffer[28]
    };
}

function decodePngRgba(buffer) {
    const header = readPngHeader(buffer);
    assert.equal(header.bitDepth, 8, 'Icon should use 8-bit channels');
    assert.equal(header.colorType, 6, 'Icon should use RGBA color type');
    assert.equal(header.compression, 0, 'Icon should use standard PNG compression');
    assert.equal(header.filter, 0, 'Icon should use standard PNG filtering');
    assert.equal(header.interlace, 0, 'Icon should be non-interlaced');

    const idatChunks = [];
    let offset = 8;
    while (offset < buffer.length) {
        const length = buffer.readUInt32BE(offset);
        const type = buffer.toString('ascii', offset + 4, offset + 8);
        const dataStart = offset + 8;
        if (type === 'IDAT') {
            idatChunks.push(buffer.subarray(dataStart, dataStart + length));
        }
        offset = dataStart + length + 4;
        if (type === 'IEND') {
            break;
        }
    }

    const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
    const bytesPerPixel = 4;
    const stride = header.width * bytesPerPixel;
    const pixels = Buffer.alloc(stride * header.height);
    let previousRow = Buffer.alloc(stride);
    let inputOffset = 0;

    const paeth = (a, b, c) => {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        if (pa <= pb && pa <= pc) return a;
        if (pb <= pc) return b;
        return c;
    };

    for (let y = 0; y < header.height; y += 1) {
        const filterType = inflated[inputOffset];
        inputOffset += 1;
        const currentRow = pixels.subarray(y * stride, (y + 1) * stride);
        const sourceRow = inflated.subarray(inputOffset, inputOffset + stride);
        inputOffset += stride;

        for (let x = 0; x < stride; x += 1) {
            const raw = sourceRow[x];
            const left = x >= bytesPerPixel ? currentRow[x - bytesPerPixel] : 0;
            const above = previousRow[x];
            const upperLeft = x >= bytesPerPixel ? previousRow[x - bytesPerPixel] : 0;
            let value;
            if (filterType === 0) {
                value = raw;
            } else if (filterType === 1) {
                value = (raw + left) & 0xff;
            } else if (filterType === 2) {
                value = (raw + above) & 0xff;
            } else if (filterType === 3) {
                value = (raw + Math.floor((left + above) / 2)) & 0xff;
            } else if (filterType === 4) {
                value = (raw + paeth(left, above, upperLeft)) & 0xff;
            } else {
                throw new Error(`Unsupported PNG filter type: ${filterType}`);
            }
            currentRow[x] = value;
        }

        previousRow = currentRow;
    }

    return { header, pixels };
}

function alphaAt(pixels, width, x, y) {
    return pixels[(y * width + x) * 4 + 3];
}

function escapeRegex(value) {
    return value.replace(/[.+^${}()|[\]\\]/g, '\\$&');
}

function ignorePatternToRegex(pattern) {
    let regex = '';
    for (let index = 0; index < pattern.length; index += 1) {
        const character = pattern[index];
        if (character === '*' && pattern[index + 1] === '*') {
            regex += '.*';
            index += 1;
        } else if (character === '*') {
            regex += '[^/]*';
        } else if (character === '?') {
            regex += '[^/]';
        } else {
            regex += escapeRegex(character);
        }
    }
    return new RegExp(`^${regex}$`);
}

function isExcludedByVscodeignore(relativePath) {
    const lines = fs.readFileSync(path.join(root, '.vscodeignore'), 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#') || line.startsWith('!')) {
            continue;
        }
        if (ignorePatternToRegex(line).test(relativePath)) {
            return true;
        }
    }
    return false;
}

function readZipEntries(buffer) {
    let eocdOffset = -1;
    for (let offset = buffer.length - 22; offset >= 0; offset -= 1) {
        if (buffer.readUInt32LE(offset) === 0x06054b50) {
            eocdOffset = offset;
            break;
        }
    }
    assert.notEqual(eocdOffset, -1, 'VSIX archive must contain an end-of-central-directory record');

    const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
    const centralDirectoryOffset = buffer.readUInt32LE(eocdOffset + 16);
    const entries = new Map();
    let offset = centralDirectoryOffset;

    for (let index = 0; index < totalEntries; index += 1) {
        assert.equal(buffer.readUInt32LE(offset), 0x02014b50, 'Invalid ZIP central directory entry');
        const method = buffer.readUInt16LE(offset + 10);
        const compressedSize = buffer.readUInt32LE(offset + 20);
        const uncompressedSize = buffer.readUInt32LE(offset + 24);
        const nameLength = buffer.readUInt16LE(offset + 28);
        const extraLength = buffer.readUInt16LE(offset + 30);
        const commentLength = buffer.readUInt16LE(offset + 32);
        const localHeaderOffset = buffer.readUInt32LE(offset + 42);
        const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);

        entries.set(name, {
            method,
            compressedSize,
            uncompressedSize,
            localHeaderOffset
        });

        offset += 46 + nameLength + extraLength + commentLength;
    }

    return entries;
}

function extractZipEntry(archive, entry) {
    const localOffset = entry.localHeaderOffset;
    assert.equal(archive.readUInt32LE(localOffset), 0x04034b50, 'Invalid ZIP local header');
    const nameLength = archive.readUInt16LE(localOffset + 26);
    const extraLength = archive.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + nameLength + extraLength;
    const compressed = archive.subarray(dataStart, dataStart + entry.compressedSize);

    if (entry.method === 0) {
        return compressed;
    }
    if (entry.method === 8) {
        return zlib.inflateRawSync(compressed);
    }
    throw new Error(`Unsupported ZIP compression method: ${entry.method}`);
}

test('package.json declares a relative extension icon path', () => {
    assert.equal(iconRelativePath, 'assets/icon.png');
    assert.equal(typeof manifest.icon, 'string');
    assert.equal(path.isAbsolute(manifest.icon), false);
    assert.equal(manifest.icon.startsWith('./'), false);
    assert.equal(manifest.icon.includes('..'), false);
    assert.equal(manifest.icon.split('/').includes('..'), false);
});

test('declared extension icon exists and is a valid 1024x1024 RGBA PNG', () => {
    const iconPath = path.join(root, iconRelativePath);
    assert.ok(fs.existsSync(iconPath), `Missing extension icon: ${iconRelativePath}`);
    assert.ok(fs.statSync(iconPath).isFile());

    const buffer = fs.readFileSync(iconPath);
    const header = readPngHeader(buffer);
    assert.equal(header.width, 1024);
    assert.equal(header.height, 1024);
    assert.equal(header.bitDepth, 8);
    assert.equal(header.colorType, 6);
});

test('extension icon has transparent rounded corners and an opaque center', () => {
    const buffer = fs.readFileSync(path.join(root, iconRelativePath));
    const { header, pixels } = decodePngRgba(buffer);
    const last = header.width - 1;

    for (const [x, y] of [[0, 0], [last, 0], [0, last], [last, last]]) {
        assert.equal(alphaAt(pixels, header.width, x, y), 0, `Corner (${x}, ${y}) should be transparent`);
    }

    assert.equal(alphaAt(pixels, header.width, Math.floor(header.width / 2), Math.floor(header.height / 2)), 255);
});

test('VSIX ignore rules do not exclude the declared icon', () => {
    assert.equal(isExcludedByVscodeignore(iconRelativePath), false);
    assert.equal(isExcludedByVscodeignore('assets'), false);
});

test('packaged VSIX contains the icon at the declared path', t => {
    const vsixPath = path.join(root, `open-local-browser-${manifest.version}.vsix`);
    if (!fs.existsSync(vsixPath)) {
        t.skip(`VSIX artifact not built at ${path.basename(vsixPath)}`);
        return;
    }

    const archive = fs.readFileSync(vsixPath);
    const entries = readZipEntries(archive);
    const iconEntry = entries.get(`extension/${iconRelativePath}`);
    assert.ok(iconEntry, `VSIX is missing extension/${iconRelativePath}`);

    const iconOnDisk = fs.readFileSync(path.join(root, iconRelativePath));
    assert.equal(iconEntry.uncompressedSize, iconOnDisk.length);
    assert.ok(extractZipEntry(archive, iconEntry).equals(iconOnDisk), 'VSIX icon must match repository icon');

    const manifestEntry = entries.get('extension/package.json');
    assert.ok(manifestEntry, 'VSIX is missing extension/package.json');
    const packagedManifest = JSON.parse(extractZipEntry(archive, manifestEntry).toString('utf8'));
    assert.equal(packagedManifest.icon, iconRelativePath);
    assert.equal(packagedManifest.version, manifest.version);

    for (const name of entries.keys()) {
        assert.equal(name.startsWith('extension/test/'), false, `VSIX should not contain ${name}`);
        assert.equal(name.startsWith('extension/node_modules/'), false, `VSIX should not contain ${name}`);
    }
});
