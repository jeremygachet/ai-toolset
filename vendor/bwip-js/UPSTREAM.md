# Upstream

- Source: https://github.com/metafloor/bwip-js, npm package `bwip-js` 4.11.4 (BWIPP 2026-05-28), file `dist/bwip-js-node.mjs` with `dist/bwipp.mjs`
- Licence: MIT, Copyright (c) 2011-2026 Mark Warren (see LICENSE). The encoders were cross-compiled from Barcode Writer in Pure PostScript, Copyright (c) 2004-2024 Terry Burton, MIT as well. The two embedded fonts for the text under the bars are OCR-A and OCR-B.
- `bwip-js.mjs` is made by `build.mjs`: `node vendor/bwip-js/build.mjs <folder of the full bwip-js 4.11.4 package>`. The full package is not in this project; install it somewhere else (`npm install bwip-js@4.11.4` in an empty folder).

## What is different from the full package

Nothing of the code is rewritten. The build script makes four cuts in the two files, and the bundler then leaves out the encoders that nothing refers to:

1. The table of formats (`bwipp_lookup`) holds 12 formats: `ean13`, `ean8`, `upca`, `upce`, `code128`, `code39`, `code93`, `interleaved2of5`, `rationalizedCodabar`, `datamatrix`, `pdf417`, `azteccode`. Another name gives the error `bwipp.unknownEncoder`.
2. `symbolList` (the list of examples of the 129 formats) is empty.
3. The functions exported for each format (`ean13(opts, dwg)` and the like) are not exported; `toBuffer` and `toSVG` take the format as `bcid`.
4. The test of `pharmacode2` in the height option is `true`, as that format is not in the subset.

Size: 963 KB for the full module, 270 KB for this one, once minified. The two fonts stay in (37 KB): the text under the bars needs them.

## Proof

The build script ends by making 192 renders (96 PNG and 96 SVG: 12 formats, 4 texts, with and without the text under the bars) with the full package and with this module, and it fails if one file differs by one byte. Run it again at each upgrade.
