# Technical guide

How Translator for Extensiv WMS decides what to translate, how to configure it, and how it is built.

## What gets translated

Each Extensiv page and embedded frame runs its own copy of `translator.js`. It walks the page and collects text and a few attributes (`placeholder`, `aria-label`, `title`, `alt` and similar) that sit inside interface regions such as navigation, buttons, headings, column headers, menus, dialogs and tooltips.

A piece of text is translated only when **all** of these hold:

- after trimming, it exactly matches a known English phrase: a glossary entry for the chosen language, or a phrase in `approved.json` (case-sensitive);
- it sits inside an interface region (`include`) and outside every protected region (`exclude` and the built-in exclusions below);
- for dropdown options, the list is known to contain only interface choices (`options`), and the option has an explicit `value`.

Text split across several elements is never joined. Unknown text, sentences with identifiers and anything not on the lists stays in English.

**Built-in exclusions:** scripts, code, editable regions, text-area contents, hidden inputs, addresses, grid cells and rows, elements marked `translate="no"`, `.notranslate`, `data-protected` or `data-operational`, and customer, facility and product selectors. Input values, option values, page structure and event handlers are never changed. On legacy pages, translated submit-button captions are drawn as an image so the submitted value stays English.

Only matched phrases and their position index leave the page script, to the extension's own background worker. The glossary answers first; approved phrases without a glossary entry go to the browser's on-device Translator API.

## Settings

The Settings page edits one JSON document. **Load defaults into editor** only replaces the draft. **Save rules** validates it, clears the cache and refreshes open Extensiv tabs. Saved settings replace the packaged defaults until you load the defaults and save again.

| Key | Meaning |
|---|---|
| `include` | CSS selectors for interface regions whose text may be translated |
| `exclude` | CSS selectors for regions that must never be translated |
| `options` | CSS selectors for dropdowns that contain only interface choices |
| `extra` | Extra fixed English interface phrases the on-device translator may handle, in every language. Never add names, records or identifiers |
| `languages.<code>.terms` | Your own English → translation entries for that language. They override the packaged glossary |
| `languages.<code>.contexts` | Ordered list of `{"selector": "...", "terms": {...}}`. Inside a matching element, these terms win over the glossary, for example a shorter label in a narrow menu |

Use stable class, ID, role or attribute selectors. Avoid layout-dependent ones such as `:hover`.

**Test before relying on it.** Generic selectors cannot recognize every record. A customer named "Warehouse" shown as an unmarked heading could be translated. Add exclusions for tenant-specific panels, check representative screens, and check that longer translated text fits.

## Adding a language

English is always the source, because Extensiv WMS is English only. To add a target language, for example Spanish (`es`):

1. Create `extension/languages/es.json`: a glossary of exact English labels to Spanish, in the same format as `fr.json`.
2. Add `"es": {"name": "Español", "englishName": "Spanish", "dictionary": "languages/es.json"}` to `extension/languages/index.json`. `name` is the popup button label. `compact` is optional; see the French entry, which shortens a pair of buttons in narrow filter rows.
3. Add `"es": {"terms": {}, "contexts": []}` under `languages` in `extension/defaults.json`, plus any location-specific overrides.
4. Run the tests, raise the version in `manifest.json`, and add a line to `CHANGELOG.md`.

The browser must support the English–Spanish pair in its Translator API. Each language keeps its own cache.

## Architecture

| File | Role |
|---|---|
| `manifest.json` | Manifest V3. Permissions `storage`, `offscreen`, `webNavigation`; runs only on `https://*.extensiv.com/*` |
| `translator.js` | Content script in every Extensiv frame: finds eligible text, swaps it, restores originals on English |
| `background.js` | Service worker: preferences, settings, language packs, and the trust boundary for messages |
| `engine.js` with `offscreen.html` / `engine.html` | Hosts the Translator API session, hidden by default or in a visible setup tab when the browser needs a click to start or download the model |
| `cache.js` | Web worker: glossary and context lookup, plus a 400-phrase cache per language |
| `popup.*`, `options.*` | Toolbar popup and Settings page |
| `languages/` | One glossary per target language, and `index.json` listing them |
| `approved.json`, `defaults.json` | Approved phrase list, and default selectors and context rules |

Pages cannot message the extension directly. Content scripts can send only two requests, `sync` and `batch`, which the background worker validates. Every other request must come from the extension's own pages.

**Debug mode** (popup footer) lists the active tab's frames, their URLs without query strings, and how many items each has translated. Nothing is logged or sent.

## Troubleshooting

- **Translator API unavailable / model unavailable.** Update the browser (Chrome 138 or later). Try **Model setup** in a normal profile. Managed browsers may disable the API by policy. The page stays in English.
- **Model download stalls.** Keep the setup tab open, check your connection, restart the browser and click **Start local model** again.
- **Ready, but nothing is translated.** Reload the Extensiv tab once after installing. Check that the language is selected and turn on Debug mode to see whether frames respond. Labels must match exactly.
- **A label was translated that shouldn't be.** Switch to English, add an `exclude` selector or a context rule in Settings, save, and switch back.

## Development

Load the `extension/` folder unpacked: open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, choose **Load unpacked**.

Tests need Node.js 20 or later, with no packages to install:

```sh
node tests/run.mjs
```

They run the real background, engine and cache code in a simulated browser with a stand-in translator. They check translations, language switching, cache separation, input validation and the compact-label logic. They don't replace trying it on a real Extensiv tenant.

Build the store upload with `scripts/package.ps1` (Windows PowerShell 5.1 or PowerShell 7), or zip the contents of `extension/` so that `manifest.json` sits at the root of the zip.
