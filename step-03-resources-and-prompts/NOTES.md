# Step 03 notes: Resources and Prompts

Live server: (added after I deploy in instruction 6)
Route: Semester edition
Hours: in class ___ · at home ___ · total ___

## Why MCP prompts are rarely used today, and how a skill differs

**Why prompts are rare.** A prompt waits for a person to find it in a menu and pick it. Many people just type what they want, and not every app shows a server's prompts, or shows them in the same place. Prompts are still in the MCP spec and not deprecated, but this step's README says few servers use them, and that MCP's maintainers say they have mostly fallen out of use.

**How a skill served over MCP (step 10) differs:**

| | Prompt (`summarize_notes`) | Skill |
| --- | --- | --- |
| What it is | A ready-made message | Instructions, and optional files, for doing a job well |
| Who picks it | The user, from a menu | The model, when the task matches the skill's description |
| When it loads | When the user runs it | A short description first, and the full instructions only when needed. The app may ask the user to approve it |

**Why a skill works better across clients.** A prompt depends on each app building a menu for it. A skill doesn't need one: the user asks in their own words, and the model finds the right instructions. The app must still support the skills extension, which is in beta, and ChatGPT's support is partial (step 10's README, December 2026). So neither works everywhere yet, and my notes tools stay the dependable way in.
