# Upstream

- Fork: https://github.com/jeremygachet/zxing-js-library, branch `node-lean`, commit `64f6a921efa4c8a9f009124fd134cc80ec5fe487`
- Original: https://github.com/zxing-js/library, `@zxing/library` 0.23.0 (tag v0.23.0, commit 1722d07). That is the TypeScript port of ZXing, in maintenance mode.
- Licence: Apache-2.0, not changed (LICENSE). NOTICE is the one of the fork and lists its changes.
- `zxing-node.mjs` is one minified ES module made from `src/node/index.ts` of the fork. It holds the `readBarcodes` function and the classes of the reader that it needs. Nothing is published to npm, and no pull request was made to the original.

## How to make it again

```
git clone --branch node-lean https://github.com/jeremygachet/zxing-js-library <folder>
node vendor/zxing-js-library/build.mjs <folder>
```

The script uses the bundler of this project, refuses a fork with changes that are not committed, fails when QR Code, Micro QR Code, MaxiCode, RSS, the browser code or the test files get into the module, copies LICENSE and NOTICE, and prints the commit to write above. The fork also builds the same module alone with `npm run build:node`.

## What is different from @zxing/library 0.23.0

Fixes:
1. UPC-E was never read (wrong return values in `decodeMiddle`, in the number system and in the conversion to UPC-A; the check of the end and of the check digit was not called; the check-digit pattern of number system 1, digit 9, had a typo).
2. Codabar with a `+` was never read (the pattern of `+` is `nnwnwnw`).
3. No `console.warn` for each failed try in `MultiFormatReader` and `MultiFormatOneDReader`.

New, in `src/node`:
4. A reader for Node without QR Code, Micro QR Code, MaxiCode, RSS, the browser code and the text encoding files. The formats left are EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, Code 93, ITF, Codabar, Data Matrix, PDF417 and Aztec.
5. `readBarcodes(image, { formats, effort, all, timeLimitMs, maxCodes })` for a grey image: a retry ladder (as it is, with a border of the colour of the edge, inverted, stretched, with the binarizer of the whole image for the 2D formats, cut out around the places of Data Matrix and Aztec codes, quarter turns, 2x; with `thorough` also 0.5x, 3x and turns every 15 degrees), a time limit (1 s fast, 3 s normal, 10 s thorough), every code of the image found by erasing each one that was read, and a text of UPC-E and EAN-8 (8 digits, a check digit that is right one time in ten by chance) that is only given when two rows give the same text.
6. `scripts/build-node.mjs`, and tests for all of this (src/test/core and src/test/node).

## Numbers (research corpus of 6,000 synthetic images, 13 kinds of damage, 12 formats)

- With the original library: UPC-E 0 of 480 clean reads, Codabar 70% clean. With this module (the ladder `normal`): 100% clean for every format, 91% of all the images, 17 wrong texts for 6,240 codes (mostly 8-digit pieces of a rotated code).
- The text of 780 images is the same as the one of the measured prototype of the research (0 differences with one pass, 2 of 780 with the ladder, both turned codes).
- Time for one image of the corpus with `normal`: median 2 ms, 90th percentile about 1.4 s, never more than the limit of 3 s plus the last step (3.9 s at most). The machine was shared, so read the numbers as a size of order.
