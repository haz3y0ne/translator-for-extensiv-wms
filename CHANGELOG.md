# Changelog

## 2.0.0

First public release, for the Chrome Web Store and Microsoft Edge Add-ons.

- Renamed to **Translator for Extensiv WMS**. Independent tool, not affiliated with Extensiv.
- Works in Google Chrome (138 or later) and Microsoft Edge, using the browser's built-in on-device Translator API.
- Languages are packs under `extension/languages/`. English is always the source; French (Canada) is the first target language.
- Removed a tenant-specific job-title rule from the defaults. Saved settings now replace the packaged defaults exactly, with no automatic re-adding of rules.
- Added icons, a privacy policy and an automated test suite.

## 1.x (private releases)

Developed for an internal pilot before the public release.

- **French coverage:** Smart UI sidebar and flyout menus, Find Orders search sections, toolbars, grid headers and options, Documents menu, receipt and inventory filters, search operators and status labels, Resource Center and feedback guides, and the legacy Manage Invoices page.
- **Data protection:** preset date ranges, operators and statuses are translated only on recognized controls. Dates, order rows, saved view names, customer and facility selections and form values are never changed. Legacy submit buttons keep their English submitted value.
- **Compact labels:** in narrow filter rows, the Update/Apply pair shows "MàJ"/"OK", and the narrow menu entry shows "Achats" instead of "Bons de commande".
- **Security hardening (1.5.1):** stricter validation of messages from pages and of preference and settings input.
- **Multiple languages (1.6.0):** French moved into a language pack, with a separate cache per language.
