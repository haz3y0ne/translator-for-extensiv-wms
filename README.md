# Translator for Extensiv WMS

A browser extension that shows the English-only Extensiv WMS interface in French, so warehouse teams can work in their own language. Translation runs on your device. Nothing is sent anywhere.

> Independent project. Not affiliated with, endorsed by or sponsored by Extensiv. "Extensiv" is a trademark of its owner, used here only to describe compatibility.

## Features

- Translates menus, buttons, column headings, labels, filters, dialogs and messages.
- Uses a reviewed warehouse glossary (over 400 terms), with the browser's on-device translator as a fallback for a fixed list of approved interface phrases.
- Never touches your data: customer names, order numbers, SKUs, addresses, grid rows and form values stay exactly as they are.
- Switch back to English at any time. Original text is restored instantly.
- Translate automatically, or only the current page.
- Add your own terminology in Settings.

Available language: **French (Canada)**. English is always the source language, because Extensiv WMS is English only. More languages can be added as language packs; see [Adding a language](docs/TECHNICAL.md#adding-a-language).

## Install

- **Chrome Web Store:** *link coming after publication*
- **Microsoft Edge Add-ons:** *link coming after publication*

Requires Google Chrome 138 or later, or a Microsoft Edge version with the built-in Translator API.

1. Install the extension, then reload any open Extensiv tabs.
2. Click the extension icon. If the model isn't ready, choose **Model setup**, then **Start local model**. The first time, your browser downloads its English–French model.
3. Return to Extensiv and choose **Français**. Choose **English** to switch back.

## Privacy

The extension has no analytics, accounts, tracking or servers. It runs only on `https://*.extensiv.com/`. See [PRIVACY.md](PRIVACY.md).

## For IT administrators

The extension can be allowed or force-installed with your browser's standard policies (`ExtensionInstallAllowlist`, `ExtensionInstallForcelist`), using its store ID. The Chrome and Edge stores give it different IDs, which will be listed here after publication.

## Documentation

- [Technical guide](docs/TECHNICAL.md): what gets translated, settings, adding a language, architecture, troubleshooting, development
- [Security](SECURITY.md): security model and how to report a vulnerability
- [Changelog](CHANGELOG.md)
- [Store listing](store/LISTING.md): text and answers for the store submissions

## Development

```sh
node tests/run.mjs
```

Load `extension/` unpacked from `chrome://extensions` or `edge://extensions` with Developer mode on. Build the store zip with `scripts/package.ps1`.

## License

[MIT](LICENSE)
