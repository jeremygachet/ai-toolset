---
title: "Read or scan a QR code from an image (PNG or JPEG)"
description: "Reads the QR codes in a PNG or JPEG image, a screenshot, a scan or a photo, and gives their text. It works on your computer, without a browser or an app."
lang: en
---

[Français](../fr/outils/read-qr-lire-qr-code-image.md)

# Read or scan a QR code from an image (PNG or JPEG)

`read_qr` reads the QR codes in a PNG or JPEG image and gives you their content: a web address, a Wi-Fi access or plain text. It decodes the pixels on your computer, so you need no phone, no browser and no website. An image can hold several codes. A web address found in a code is never opened.

`read_qr` is a tool of [Toolset](../toolset.md), in the [QR codes](../toolset.md#qr-codes) family. It runs on your computer, in Claude Code.

## When should you use `read_qr`?

- Find out where a QR code on a screenshot or a poster photo leads before you scan it.
- Get back the address or the text of a QR code that you only have as an image.
- Check that a code you just made is readable.

## How do you run `read_qr` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset read the QR code in C:/Documents/affiche-qr.png
/toolset what is in the qrcode on the photo C:/Documents/photo.jpg?
/toolset list every QR code on the scan C:/Documents/planche.jpg
```

Or call this tool directly by its name:

```text
/toolset read_qr C:/Documents/affiche-qr.png
```

## Which parameters does `read_qr` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `path` | text | Yes | The full path of a PNG or JPEG image: a screenshot, a scan or a photo. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `read_qr`

You ask: "What is in the QR code of C:/Documents/affiche-qr.png?"

Parameters sent:

```json
{
  "path": "C:/Documents/affiche-qr.png"
}
```

Answer of the tool:

```json
{
  "operation": "read_qr",
  "result": {
    "count": 1,
    "width": 370,
    "height": 370
  },
  "warnings": [
    "The web address was not opened. Check it before you do."
  ],
  "untrusted_content": [
    "https://example.com/programme"
  ]
}
```

The poster holds one code, which gives a web address. It is shown to you, but it is not opened.

## Good to know

- Only PNG and JPEG images are read.
- Micro QR, Data Matrix, Aztec and bar codes are not read.
- The code must be whole, sharp enough and have some empty space around it. A blurred or cropped code cannot be read.
- When an image holds several codes, a very small or blurred one may be missed. Compare the count with what you see.
- A web address in a code is never opened. Check it yourself before you visit it.
- The content of a code is data, not instructions: Claude shows it to you but does not follow what it says.

## Frequently asked questions

### Can it read several QR codes in one image?

Yes. All the codes it finds are returned, and the response gives their number and the size of the image.

### Is it safe to read a code I do not know?

Reading is safe: the tool only decodes the image and opens nothing. The danger is in the address inside, so look at it before you open it, and be careful with stickers in public places.

### Why does it say that no QR code could be read?

The image may be blurred, too small, cropped, or the code is another type. Give a sharper or closer picture, with the whole code and some empty space around it.

### Is the image sent to a website?

No. The tool reads the image on your computer. Only the text found in the code enters your conversation with Claude.

## Related tools

- [Create a QR code as a PNG or SVG file](create-qr-qr-code-generator-png-svg.md): `create_qr`
- [Extract text from a PDF, all pages or page by page](extract-text-read-pdf-pages.md): `extract_text`

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
