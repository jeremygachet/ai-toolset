---
title: "Create a QR code as a PNG or SVG file"
description: "QR code generator for web addresses, Wi-Fi access and any text. Makes up to 100 PNG or SVG files at once, on your computer, with the settings chosen for you."
lang: en
---

[Français](../fr/outils/create-qr-creer-qr-code-png-svg.md)

# Create a QR code as a PNG or SVG file

`create_qr` makes QR codes as PNG or SVG files from a web address, a Wi-Fi access or any text. It runs on your computer, without any website. You can ask for up to 100 codes at once. By default, it picks the smallest size that keeps a good error correction, so the code is easy to scan.

`create_qr` is a tool of [Toolset](../toolset.md), in the [QR codes](../toolset.md#qr-codes) family. It runs on your computer, in Claude Code.

## When should you use `create_qr`?

- Put the address of your website on a flyer, a business card or a menu.
- Print a Wi-Fi code that guests scan to join your network without typing the password.
- Make one code for each product, room or employee in a single request.

## How do you run `create_qr` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset make a QR code for https://example.com in C:/Documents/site.png
/toolset make a qrcode for my guest Wi-Fi and save it as an SVG in C:/Documents
/toolset create 20 QR codes, one for each line of C:/Documents/produits.csv
```

Or call this tool directly by its name:

```text
/toolset create_qr {"codes":[{"text":"https://example.com","output_path":"C:/Documents/site.png"}]}
```

## Which parameters does `create_qr` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `codes` | list: `text` text ; `output_path` text | Yes | The list of codes to make, from 1 to 100. Each one has a `text` (a web address or any text) and an `output_path`: the full path of a new `.png` or `.svg` file. For Wi-Fi, write `WIFI:T:WPA;S:name;P:password;;`, with a backslash before each `\`, `;`, `,`, `:` and `"` of the name or password. |
| `version` | whole number | No | The size of the code, from 1 (21 squares wide) to 40 (177 squares wide). Without it, the smallest size that fits the text is used. |
| `error_correction` | `L`, `M`, `Q`, `H` | No | How much damage the code survives: `L` about 7%, `M` 15%, `Q` 25%, `H` 30%. Without it, at least `M` is used when the text fits, and more when it costs no extra space. |
| `mask` | whole number | No | The pattern laid over the squares, from 0 to 7. Without it, the best one is chosen by the rules of the standard. |
| `module_size` | whole number | No | The size of each small square, in pixels. Default: 10. |
| `margin` | whole number | No | The empty edge around the code, in squares. Default: 4, as the standard asks. A smaller edge can make the code harder to scan. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `create_qr`

You ask: "Make a QR code for https://example.com as site.png, and one for the guest Wi-Fi as wifi.svg, in C:/Documents."

Parameters sent:

```json
{
  "codes": [
    {
      "text": "https://example.com",
      "output_path": "C:/Documents/site.png"
    },
    {
      "text": "WIFI:T:WPA;S:Guests;P:welcome2026;;",
      "output_path": "C:/Documents/wifi.svg"
    }
  ]
}
```

Answer of the tool:

```json
{
  "operation": "create_qr",
  "result": {
    "count": 2,
    "codes": [
      {
        "version": 2,
        "error_correction": "Q",
        "mask": 0,
        "pixels": 330
      },
      {
        "version": 3,
        "error_correction": "M",
        "mask": 4,
        "pixels": 370
      }
    ]
  },
  "outputs": [
    "C:/Documents/site.png",
    "C:/Documents/wifi.svg"
  ]
}
```

Two files are made in the folder: a PNG for the website and an SVG for the Wi-Fi. The response gives the size, the error correction and the mask chosen for each one.

## Good to know

- The files are all made or none is made. If one code fails, no file is written.
- An existing file is never replaced. Choose a new file name.
- The text can hold at most 2,953 bytes (with the lowest error correction). Accented letters and emojis take more than one byte.
- Only the standard QR code is made. Micro QR and rMQR are not.
- The content is fixed once the code is printed: this is a static code. It cannot be changed afterwards and it does not count scans.

## Frequently asked questions

### Is my text sent to a website?

No QR code website is used: the code is calculated on your computer. But the text you type goes through your conversation with Claude, like anything you write there. Keep this in mind for a Wi-Fi password.

### Can I change the address after printing the code?

No. The address is written in the squares themselves, so a printed code always leads to the same place. To change the destination later, point the code to an address of your own that you can redirect.

### Should I choose PNG or SVG?

Use PNG for a document, a slide or a web page. Use SVG for printing, because it stays sharp at any size.

### Can I check that the code works?

Yes. Ask Claude to read the file you just made with `read_qr`, then compare the text with the one you meant. Also scan the printed code with a phone before you print many copies.

## Related tools

- [Read or scan a QR code from an image (PNG or JPEG)](read-qr-read-qr-code-from-image.md): `read_qr`
- [Verify a file's SHA-256 or MD5 checksum](checksum-file-verify-download-hash-sha256-md5.md): `checksum_file`

---

Toolset 0.1.0, updated on 20 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-120-tools)
