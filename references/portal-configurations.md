# Portal configurations

Each portal has its own file, so credentials for one portal can never leak into another. The skill
looks for a portal's file in this order (`scripts/lib/config.ts`):

1. `$QA_PORTALS_DIR/<portal>.env`, when the `QA_PORTALS_DIR` environment variable is set
2. `<skill>/portals/<portal>.env`, the normal place
3. `.env.<portal>` in the current folder (the QA Agent project's own panel files, when run from there)

**Never print, copy or edit these files, and never ask the user to paste a password into chat.** The user
creates them by copying `<skill>/portals/example.env` and filling it in. `check-setup.ts` lists the
portals it finds without showing passwords.

## Built-in portals

| Portal | `--panel` | Base URL (staging) | Login path | Who uses it |
|---|---|---|---|---|
| Admin Portal | `admin` | https://stage.admin.pactap.com | /auth/login | Pactap operations and admin users |
| Buyer Portal | `buyer` | https://stage.buyer.pactap.com | /auth/login | Buyers: products, RFQs, orders, the Pactap AI assistant |
| Supplier Portal | `supplier` | https://stage.supplier.pactap.com | see the note below | Suppliers: quotes, orders, POs |

These are the Pactap staging values as of 2026-12-09. The portal files are the source of truth, and
`browser.ts start` and `status` print the URL actually in use.

Keys in each file: `BASE_URL` (site root), `ALLOWED_HOSTS` (comma-separated exact hosts or
`*.example.com`), `LOGIN_PATH`, `QA_USER`, `QA_PASS`.

**Supplier note:** use `LOGIN_PATH=/auth/login` for the supplier portal. A full URL pasted after a slash
(for example `/https://stage.supplier.pactap.com/auth/login`) makes login open a wrong address. If
supplier login fails, ask the user to check that line in their supplier portal file. Don't edit the file
yourself.

## How login works

`browser.ts start` calls the QA Agent's `login()` (copied into `scripts/lib/page-utils.ts`), which:

1. opens `LOGIN_PATH`
2. fills the field labelled or placeholdered *email* or *username*, then the *password* field
3. clicks the button named *Log in* or *Sign in*
4. waits up to 20 s to leave the login page. If it doesn't, it reports "Login failed for the <panel>
   panel".

If login fails, check whether the credentials are missing (the error names the file), whether the URL is
wrong, or whether the login form has an OTP or captcha step. In the last case, ask the user. Never try to
bypass an OTP or captcha.

## Adding a portal later

Any web portal works, with no code change:

1. The user copies `<skill>/portals/example.env` to `<skill>/portals/<name>.env` (lower-case letters,
   digits and dashes), for example `portals/logistics.env`, and fills in `BASE_URL`, `ALLOWED_HOSTS`,
   `LOGIN_PATH`, `QA_USER` and `QA_PASS`. Filled-in portal files are git-ignored.
2. Run `browser.ts start --panel logistics`.
3. Add a row to the table above when the user asks to make the portal permanent.

## Permission testing across portals

Permission cases check what *this* portal's user can and cannot do. To compare roles (for example
"a supplier cannot see another supplier's quote"), run the case on each portal separately, one session at
a time, and reference both results in the discrepancy.
