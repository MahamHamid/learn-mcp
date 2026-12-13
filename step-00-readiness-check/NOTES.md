# Step 00: Readiness check notes

## Tool versions

- node: v24.23.0
- npm: 11.21.3
- git: 2.55.0.windows.3
- wrangler: 4.172.1 (via npx)

## Checks

| Check | Passed? | What I read / did |
| --- | --- | --- |
| 1. Git and GitHub | Yes | Main README "Set up: fork, clone and sync". Installed GitHub Desktop, signed in, forked panaversity/learn-mcp to MahamHamid/learn-mcp, cloned it and selected "For my own purposes". I have committed, tagged and pushed it in GitHub Desktop. |
| 2. The terminal | Yes | First clone landed in OneDrive, so I re-cloned to C:\dev\learn-mcp (OneDrive syncing would fight node_modules and .git). nodejs.org defaulted to v26, so I picked the v24.23.0 LTS .msi, left "Tools for Native Modules" unticked, and ignored the npm 12 upgrade notice. Git was already installed. Env var test: $env:STOCKROOM_ENV printed "dev", and nothing in a new window, because it only lives in that session. |
| 3. Reading TypeScript | Yes | Went through checkStock line by line with Claude, then compared with "Check your answers". quantity 2.5 fails .int(), so it returns the validation message without calling fetch; await waits for fetch's promise; a 404 returns "Stock service answered 404". |
| 4. HTTP, JSON and APIs | Yes | Ran curl.exe -i (not curl, which is a different command in PowerShell). Status 200, content-type application/json, default_branch "main". A missing repo would give 404. |
| 5. SQL basics | Yes | Worked through it step by step: JOIN, then WHERE total > 100 drops the 50 order, then GROUP BY/SUM gives one row, Karachi Foods 500. Lahore Traders disappears. Reviewed primary vs foreign key. |
| 6. Keeping secrets safe | Yes | Found the .dev.vars lines in .gitignore. Locally the Worker reads NEON_URL from .dev.vars; in production from npx wrangler secret put NEON_URL. If a key leaks, revoke/rotate it first, then clean the history. |
| 7. Working with Claude in a Claude project | Yes | README "How we work" and "Built-in skills". Created the project with C:\dev\learn-mcp and my fork, added the "never commit or push" instruction, turned on file creation, installed the mcp-server-dev plugin (the Settings search showed "No results" until I used Browse plugins), and ran build-mcp-server: it answered "remote server over HTTP". |

## Reflection

## What I learned:

- I learned the basics of TypeScript and read some of the chapters of The AI Agent Factory book that this bootcamp refers to. I learned how to fork a repo. I also learned that a Claude project can work with a coordinator, and that if I ever accidentally push a secrets file such as (.env) or (.dev.vars) to GitHub, I need to create a completely new secret key.
- I also learned that coordinator projects always run in Auto mode, so "never commit or push" is an instruction, not a lock. My control is reviewing every diff and committing and pushing only in GitHub Desktop.
- I learned to check what Claude can really reach by asking it about its permissions and comparing its answer with my project settings, instead of just trusting my instructions.
- I learned that a rule in my instructions is not the same as a real permission lock.

## What was hard and how I got past it:

Learning TypeScript was a little hard, so I used the Claude extension to learn the basics of it.

Setting up the seven checks in Step 00 took a lot of time initially, but once they were done, I got a better understanding of those checks.

## What I'll learn next on my own:

I will keep working in my Claude project, try to understand the responses Claude gives me, and verify them before moving forward.