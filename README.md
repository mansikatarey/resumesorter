# Resume Sorter

Enter what a role needs and get a short list of people to contact, with phone, email and the resume lines that support each match. Matching uses rules, not an AI service, so there is no charge per search.

## Put it online with Vercel

1. In Vercel, choose **Add New > Project** and import this GitHub repository.
2. Add the environment variable `APP_PASSWORD`: a long password (12 characters or more) your team will use to sign in.
3. In the project's **Storage** tab, create a **Neon** Postgres database and connect it. This sets `DATABASE_URL`. Pick a region near your users.
4. Redeploy so both settings take effect. The tables are created automatically on first use.

If you use preview deployments, give them their own database so tests never touch real candidates.

## Load your first resumes

1. **Resumes > Import resumes.json** loads the reviewed details. Do this before uploading those same files.
2. Upload the original PDF and Word files. They attach to the imported records, whichever folder you pick.

After that, upload new resumes at any time. Each is searchable at once. **Download Excel** builds the file from the database, so download it again to get the latest version.

## How matching works

- A requirement is a must-have unless its line or heading says "nice to have", "asset", "preferred" or similar. Must-haves count three times as much.
- "Azure or AWS" is met by either one.
- A skill scores 100% if it appears early in the work history, 80% later in the work history, and 60% if it only appears elsewhere, such as a skills list.
- Years or location that a resume does not state show as "Not stated" and do not lower the score.
- Two resumes with the same phone or email count as one person.
- Matches under 30% are hidden.

Matching finds what a resume says, not how good someone is. Read the evidence and the resume before deciding.

To teach it new skills or wording, edit `lib/skills.ts`, redeploy, then press **Re-scan skills**.

## Limits

- PDF and Word (.docx), up to 4 MB each. Older .doc files need saving as .docx or PDF.
- Scanned PDFs are read in the uploader's browser, up to 15 pages. Check those details afterwards.
- Name, years, education and similar details are picked out by rules and can be wrong. Use **Edit** to correct them.
- Everyone shares one password. Add individual accounts before giving access to people outside your team.

## Run it on your computer

Needs Node.js 20.9 or newer and a Postgres database.

    npm install
    cp .env.example .env.local   # then fill in both values
    npm run dev

`npm test` runs the matching tests.

## Candidate data

Resumes live in the database, never in this repository. `.gitignore` blocks PDF, Word, Excel and resume JSON files, so leave those rules in place.
