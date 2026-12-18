# Security

## Reporting a vulnerability

Please report security problems privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Don't open a public issue for security problems. You should get a reply within a week.

## Security model

- **Runs only on Extensiv pages.** The extension's only host permission is `https://*.extensiv.com/*`. It requests no access to other sites, cookies, history, downloads or tabs.
- **No network access of its own.** The extension makes no requests to any server. The only `fetch` calls load files bundled in the extension. Translation uses the browser's on-device Translator API.
- **No remote code.** All code ships in the package. There is no `eval`, dynamic code or remote script.
- **Pages are untrusted.** Web pages cannot message the extension. Its content scripts can make only two requests (`sync`, `batch`), and the background worker checks their shape and size. Every other request must come from the extension's own pages.
- **Narrow input.** Only exact matches against a fixed phrase list are passed beyond the page script. Preference changes are limited to known keys and values. Settings are validated before they're saved.
- **No HTML injection.** Translated text is written only as plain text or attribute values.
