# Store listing

Text and answers to paste into the Chrome Web Store Developer Dashboard and Microsoft Edge Partner Center. Upload the zip built by `scripts/package.ps1` to both stores.

## Basics

| Field | Value |
|---|---|
| Name | Translator for Extensiv WMS |
| Short description (max 132 characters) | Shows the Extensiv WMS interface in French, translated on your device. Not affiliated with Extensiv. |
| Category | Chrome: Workflow & Planning (Productivity). Edge: Productivity |
| Language | English |
| Privacy policy URL | https://github.com/haz3y0ne/translator-for-extensiv-wms/blob/main/PRIVACY.md |
| Homepage / support URL | https://github.com/haz3y0ne/translator-for-extensiv-wms |
| Pricing | Free |
| Visibility | Public |

## Detailed description

```text
Extensiv WMS is available only in English. Translator for Extensiv WMS shows its interface in French (Canada), so warehouse teams can work in their own language.

HOW IT WORKS
• Translates menus, buttons, column headings, labels, filters and messages in the Extensiv WMS interface.
• Uses a reviewed warehouse glossary of over 400 terms, plus your browser's built-in on-device translator for a fixed list of approved interface phrases.
• Leaves your data alone: customer names, order numbers, SKUs, addresses, grid rows and form values are never translated or changed.
• Switch back to English at any time from the toolbar. Original text is restored instantly.
• Translate automatically, or only the current page.
• Add your own terminology on the Settings page.

PRIVATE BY DESIGN
• Translation runs on your device. No page content is sent anywhere.
• No accounts, analytics, tracking or ads.
• Only runs on Extensiv pages (https://*.extensiv.com/).

REQUIREMENTS
• Google Chrome 138 or later, or a version of Microsoft Edge with the built-in Translator API.
• The first time, your browser may download its English–French translation model. Open the popup and choose "Model setup" to start it.

More languages may be added later.

Translator for Extensiv WMS is an independent tool. It is not affiliated with, endorsed by or sponsored by Extensiv. "Extensiv" is a trademark of its owner, used here only to describe compatibility.
```

## Single purpose

```text
Displays the English-only Extensiv WMS web interface in another language (currently French) by translating its interface labels on the user's device.
```

## Permission justifications

| Permission | Justification to paste |
|---|---|
| `storage` | Saves the user's language choice, their optional custom terminology rules, and a local cache of translated interface phrases so the same phrase is not translated twice. |
| `offscreen` | Hosts the browser's on-device Translator API session and a web worker for phrase lookup in a hidden extension page, because a service worker cannot run them. |
| `webNavigation` | Identifies the frames on the active Extensiv tab, so "Translate current page" applies only to that page and its embedded frames. No browsing history is read or stored. |
| Host permission `https://*.extensiv.com/*` | The extension only translates the Extensiv WMS interface, so it runs only on Extensiv pages, including frames embedded in them. |
| Remote code | No. All code is packaged in the extension. |

## Data usage disclosures

Answer **no** to every category of data collection (personally identifiable information, health, financial, authentication, personal communications, location, web history, user activity, website content). The extension processes interface text locally and transmits nothing.

Then certify:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

## Assets still needed

| Asset | Chrome Web Store | Edge Partner Center |
|---|---|---|
| Store icon | `extension/icons/icon128.png` | `store/edge-store-icon-300.png` |
| Screenshots | 1–5 at 1280×800 or 640×400 | 1–10 at 640×480 or 1280×800 |
| Small promo tile | 440×280 (optional) | 440×280 (optional) |

**Take screenshots on a test or demo tenant.** Make sure no real customer names, orders, addresses or other business data are visible, because the screenshots are public.

## Notes for reviewers (optional field)

```text
The extension only runs on https://*.extensiv.com/, which requires an Extensiv WMS account. It translates interface labels using the browser's built-in Translator API (Chrome 138+). No data leaves the device. Source code: https://github.com/haz3y0ne/translator-for-extensiv-wms
```
