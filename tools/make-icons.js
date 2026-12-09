// Renders the app icons from resources/images/manifest/icon.svg:
//   icon-<size>.png             rounded tile, transparent corners (manifest "any")
//   icon-maskable-<size>.png    full-bleed square, artwork shrunk into the 80% safe zone
//   apple-touch-icon.png        180px full-bleed square (iOS rounds the corners itself)
//   favicon.ico                 16, 32 and 48px PNGs packed into one .ico
// Run with: npm run icons
const fs = require("fs");
const path = require("path");
const { launchBrowser } = require("../tests/lib");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "resources", "images", "manifest");
const source = fs.readFileSync(path.join(DIR, "icon.svg"), "utf8");

// Full-bleed square tile, artwork scaled about the centre
function square(svg, scale) {
    return svg
        .replace('rx="22"', 'rx="0"')
        .replace('<g id="art">', `<g id="art" transform="translate(50 50) scale(${scale}) translate(-50 -50)">`);
}

async function render(page, svg, size) {
    // Chromium won't screenshot a tiny viewport; keep it ≥100px and clip to the icon
    const view = Math.max(size, 100);
    await page.setViewportSize({ width: view, height: view });
    await page.setContent(
        `<html><body style="margin:0;background:transparent">` +
        svg.replace("<svg ", `<svg width="${size}" height="${size}" `) +
        `</body></html>`
    );
    return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

// ICO with PNG entries (supported by all current browsers)
function packIco(pngs) {
    const header = Buffer.alloc(6);
    header.writeUInt16LE(0, 0);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(pngs.length, 4);
    const entries = [];
    let offset = 6 + 16 * pngs.length;
    for (const { size, data } of pngs) {
        const e = Buffer.alloc(16);
        e.writeUInt8(size >= 256 ? 0 : size, 0);
        e.writeUInt8(size >= 256 ? 0 : size, 1);
        e.writeUInt16LE(1, 4); // colour planes
        e.writeUInt16LE(32, 6); // bits per pixel
        e.writeUInt32LE(data.length, 8);
        e.writeUInt32LE(offset, 12);
        offset += data.length;
        entries.push(e);
    }
    return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

(async () => {
    const browser = await launchBrowser();
    const page = await browser.newPage();
    const write = (file, data) => {
        fs.writeFileSync(file, data);
        console.log("wrote", path.relative(ROOT, file));
    };

    for (const size of [72, 96, 128, 144, 152, 192, 384, 512]) {
        write(path.join(DIR, `icon-${size}x${size}.png`), await render(page, source, size));
    }
    for (const size of [192, 512]) {
        write(path.join(DIR, `icon-maskable-${size}x${size}.png`), await render(page, square(source, 0.82), size));
    }
    write(path.join(DIR, "apple-touch-icon.png"), await render(page, square(source, 1), 180));

    const ico = [];
    for (const size of [16, 32, 48]) ico.push({ size, data: await render(page, source, size) });
    write(path.join(ROOT, "favicon.ico"), packIco(ico));

    await browser.close();
})();
