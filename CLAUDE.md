# csc-website: notes for Claude Code

Stack, QA and deploys are in `README.md`.

## Write like a person, and never use an em-dash

Do not use the em-dash (—, `&mdash;`) anywhere: page copy, alt text, meta tags, commit messages, PR descriptions and code comments. Rewrite the sentence with a comma, a colon, parentheses or two short sentences. Do not swap in an en-dash, a spaced hyphen or a double hyphen. `npm run check:copy` fails the build on an em-dash in a page.

Write to the visitor plainly and warmly, in British spelling. Page titles use a pipe: `Page not found | City Sound Collective`.

## Keep the site plain

- No build step and no framework. What is in `public/` is deployed as is.
- No audio in the repository. Tracks go in the `csc-media` R2 bucket (README, "Audio"). `check:sizes` refuses audio, Photoshop files and PHP in `public/`.
- When a page or URL changes, update the tests in `tests/` with it, and run `npm run qa` before opening a pull request.
