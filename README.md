# Universal QA Tester (Claude Code skill)

An AI manual tester that runs inside Claude Code. Give it a requirement document, a test-case sheet or
a Jira ticket. It writes test cases and waits for your approval. Then it runs them in a Chrome window
you can watch and writes a discrepancy report (HTML, PDF, CSV) with a screenshot of every step.

It uses your Claude Code subscription for the thinking. It needs no AI API keys.

## What you need

- **Claude Code** (CLI, desktop app or VS Code extension), signed in
- **Node.js 22.18 or newer** (https://nodejs.org). Check with `node -v`
- A test account for each portal you want to test

## Install (one time, about 5 minutes)

### 1. Put the folder in your Claude Code skills folder

The folder must be named `universal-qa-tester` and sit here:

| System | Path |
|---|---|
| Windows | `C:\Users\<you>\.claude\skills\universal-qa-tester\` |
| macOS / Linux | `~/.claude/skills/universal-qa-tester/` |

If you got a **zip**: unzip it and move the `universal-qa-tester` folder there.
If you got a **GitHub link**:

```
git clone <link> ~/.claude/skills/universal-qa-tester
```

(On Windows, use `%USERPROFILE%\.claude\skills\universal-qa-tester` as the target.)

To share it with only one project instead of all your projects, put it in that project's
`.claude/skills/universal-qa-tester/` folder.

### 2. Install its packages and browser

Open a terminal in that folder and run:

```
npm install
npx playwright install chromium
```

### 3. Add your portal login

Copy `portals/example.env` to `portals/<portal>.env`, one file per portal (for example `buyer.env`,
`admin.env` or `supplier.env`), and fill it in:

```
BASE_URL=https://stage.buyer.pactap.com
ALLOWED_HOSTS=stage.buyer.pactap.com
LOGIN_PATH=/auth/login
QA_USER=your-test-account@example.com
QA_PASS=your-password
```

Keep these files to yourself. They hold your password and are never part of what you share.
`ALLOWED_HOSTS` is a safety fence: the tester refuses to open any site not listed there.

### 4. Check the setup

```
node scripts/check-setup.ts
```

Every line should say `OK`. A `FIX` line tells you what is missing.

### 5. Restart Claude Code

Claude Code loads skills when it starts. Type `/skills` (or ask "what skills do you have?") to see
`universal-qa-tester` in the list.

## Use it

Open Claude Code in any folder and ask in plain words, for example:

- "Test the My Orders module on the buyer portal using this PRD" (attach or point to the file)
- "Run the test cases in `AI Chatbot Test Cases.xlsx` on the buyer portal, high priority only"
- "Test Jira ticket PP3-123 on the admin portal"

The tester will:

1. ask which portal, if that isn't clear
2. read the documents and write test cases, then **wait for your approval** (you can edit them, and you
   can get them as an Excel file)
3. open a visible Chrome window and run the approved cases. Don't click in that window while it runs.
4. write the report to `qa-runs/<run>/` in the folder you opened Claude Code in:
   - `report-share.html`: one file with every screenshot inside and a Download button. Send this one.
   - `report.pdf`
   - `discrepancies.csv`

Findings come from an AI tester. Confirm each one before filing a bug.

### Safety built in

- Only sites in `ALLOWED_HOSTS` are opened.
- Buttons such as Delete, Remove, Pay, Purchase, Send, Cancel and Log out are refused unless you name
  them as allowed for that run (for example "you may click Approve and Reject").
- It never files Jira bugs, comments or emails unless you ask.
- Passwords stay in your portal files and never appear in chat or reports.

## Options

| Setting | What it does |
|---|---|
| `QA_RUNS_DIR` environment variable | Write runs to another folder instead of `./qa-runs` |
| `QA_PORTALS_DIR` environment variable | Keep portal files in another folder instead of `portals/` |
| "run headless" | Ask for it in chat to run without a visible window (not recommended) |

## Updating

- Zip copy: replace the folder with the new one, keeping your `portals/*.env` files, and run
  `npm install` again.
- Git copy: run `git pull`, then `npm install`.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Cannot find package 'playwright'` | Run `npm install` in the skill folder |
| `Executable doesn't exist` | Run `npx playwright install chromium` in the skill folder |
| `No settings for the "x" portal` | Create `portals/x.env` from `portals/example.env` |
| `Login failed ... still on /auth/login` | Check `QA_USER`, `QA_PASS` and `LOGIN_PATH` in your portal file. OTP or captcha logins can't be automated. |
| `Refusing to run against <host>` | Add that host to `ALLOWED_HOSTS` if it is part of the app under test |
| `A browser ... is already running` | Ask Claude to stop the browser session, or run `node scripts/browser.ts stop` |
| `ERR_UNKNOWN_FILE_EXTENSION ".ts"` | Your Node is too old: install Node 22.18 or newer |
| The skill doesn't show up | Check that the folder is named `universal-qa-tester` and that `SKILL.md` is directly inside it, then restart Claude Code |

## What's inside

```
SKILL.md              instructions Claude follows
references/           test-design, execution, safety, reporting and Pactap rules
scripts/browser.ts    visible browser driver with per-step screenshots and safety guards
scripts/read-doc.ts   reads DOCX, XLSX, CSV, TXT and PDF files, and imports test-case sheets
scripts/export-cases.ts   test cases to Excel and CSV
scripts/write-report.ts   HTML, PDF and CSV report
scripts/lighten-report.ts keeps big reports light enough to open
scripts/check-setup.ts    setup checker
scripts/lib/          helpers adapted from the QA Agent (no AI calls)
portals/example.env   portal settings template
```
