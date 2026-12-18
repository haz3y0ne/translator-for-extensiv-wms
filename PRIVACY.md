# Privacy policy

*Translator for Extensiv WMS. Last updated 18 December 2026.*

Translator for Extensiv WMS does not collect, transmit, sell or share any personal or business data. It runs entirely inside your browser.

## What the extension reads

On pages at `https://*.extensiv.com/`, the extension reads visible interface text such as menu items, buttons, column headings and labels. It compares that text with a fixed list of known English interface phrases. Text that does not exactly match a known phrase, such as customer names, order numbers, addresses and other records, is ignored. Grid rows, form values and editable fields are excluded entirely.

## Where translation happens

Translation uses the browser's built-in Translator API, which runs on your device. The extension sends no text to any server, its developer's included. The first time you use a language, your browser (Google Chrome or Microsoft Edge) may download a translation model from its vendor. That download is made by the browser and governed by the browser vendor's own privacy policy.

## What the extension stores

These items are kept in your browser's local extension storage, never sent anywhere, and removed when you uninstall the extension:

- your chosen language and the "translate automatically" and "debug mode" settings;
- any custom terminology rules you save on the Settings page;
- a cache of up to 400 translated interface phrases per language, used to avoid translating the same phrase twice. It holds only phrases from the fixed list, never page data. **Clear cache** in the popup deletes it.

## What the extension does not do

- No analytics, telemetry, tracking, advertising or crash reporting.
- No accounts, cookies or remote servers.
- No access to websites other than `https://*.extensiv.com/`.
- No reading of form contents, passwords or keystrokes.

## Contact

Questions about this policy: open an issue at https://github.com/haz3y0ne/translator-for-extensiv-wms/issues.
