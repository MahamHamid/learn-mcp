# Step 03 notes: Resources and Prompts

Live server: https://learn-mcp-step-03.mahamhamid02.workers.dev/mcp
Route: Semester edition
Hours: in class 2 · at home 5 · total 7

## What I built and how to run it

The Step 02 notes server, with two new ways to reach the notes. The four tools are unchanged.

- **Resources:** every note has an address, `note://{id}`. Apps can list the notes, 50 at a time, and read one.
- **Prompt:** `summarize_notes` asks the model for a summary of the last 7 days, with an optional `tag`.
- **List-changed notification:** clients that are listening hear when a note is created or deleted.

Run every command from inside `step-03-resources-and-prompts/`.

```powershell
npm install
npm run dev
npm run typecheck
npm test
npm run deploy
```

`npm test` runs 17 tests in the Workers runtime. The notes are in their own KV namespace, `learn-mcp-step-03-notes`, so Step 02's notes aren't touched. There is no sign-in until step 04, so I use made-up notes only.

## My decisions

Claude gave me options for the first three, and I agreed with its recommendations.

- **`tag` uses the note's category:** `call`, `meeting`, `follow_up` or `general`. Notes have no tags of their own, and adding them would have changed `create_note`, which this step doesn't ask for.
- **The last 7 days:** Stockroom's managers want the week's notes, and reading every note would get slow and long.
- **Pages of 50 in `resources/list`:** the SDK's simple list can't be split into pages, so the server uses its lower-level handler. Every note can still be listed.
- **`compatibilityDate` is 2026-12-22, not the day I made the step:** the installed local runtime doesn't support a later date, and the tests wouldn't start.
- **The notification test runs inside one request:** the test runtime blocks one request from writing to another's stream. I checked delivery between two real requests myself with curl against `npm run dev` (`curl-notification.png`).

## Why MCP prompts are rarely used today, and how a skill differs

**Why prompts are rare.** A prompt waits for a person to find it in a menu and pick it. Many people just type what they want, and not every app shows a server's prompts, or shows them in the same place. Prompts are still in the MCP spec and not deprecated, but this step's README says few servers use them, and that MCP's maintainers say they have mostly fallen out of use.

**How a skill served over MCP (step 10) differs:**

| | Prompt (`summarize_notes`) | Skill |
| --- | --- | --- |
| What it is | A ready-made message | Instructions, and optional files, for doing a job well |
| Who picks it | The user, from a menu | The model, when the task matches the skill's description |
| When it loads | When the user runs it | A short description first, and the full instructions only when needed. The app may ask the user to approve it |

**Why a skill works better across clients.** A prompt depends on each app building a menu for it. A skill doesn't need one: the user asks in their own words, and the model finds the right instructions. The app must still support the skills extension, which is in beta, and ChatGPT's support is partial (step 10's README, December 2026). So neither works everywhere yet, and my notes tools stay the dependable way in.

## Tool, resource or prompt? A review of the whole server

The question I asked for each feature: **who should decide to use it, and does it change anything?**

| Feature | What it is | Why |
| --- | --- | --- |
| `list_notes` | Tool | The model needs it in the middle of an answer, to find a note's ID or see what exists. It chooses how many notes to get and which page. |
| `get_note` | Tool | The model picks which note answers the question ("What did Karachi Foods want?"). |
| `create_note` | Tool | It changes data. Only a tool may do that, and its annotations tell the app it adds something. |
| `delete_note` | Tool | It changes data and can't be undone. `destructiveHint` lets the app ask the user first. |
| Each note, `note://{id}` | Resource | It is read-only text at a fixed address, which a rep attaches on purpose. Reading it changes nothing. |
| `summarize_notes` | Prompt | A manager starts it by choice, and it is the same request every week. It only returns a message; the model does the work. |

The list-changed notification is none of the three. It is a signal that tells listening apps to ask for the resource list again.

**Is `get_note` a duplicate of the resource?** They return the same text, but different people choose them: the model calls the tool, and a rep attaches the resource. Some apps don't show resources, so the tool is also the dependable way to the same note. One function, `noteAsText`, writes the text for both, so they can't drift apart.

**What should move?**

- **Now: nothing.** Moving `create_note` or `delete_note` to a resource would be wrong, because reading a resource must not change anything. Dropping `get_note` would leave some apps with no way to read a note.
- **In step 10: `summarize_notes` could become a skill.** Then a manager could just ask for a weekly summary, without finding it in a menu.
- **A gap, not a move:** Stockroom's reps want to attach an *account's* notes, but a resource here is one note. A rep with five notes on Karachi Foods attaches five. One address for each customer would need a customer field, which notes don't have, and this step doesn't ask for one.

## What each app showed

| | Tools | Notes as resources | `summarize_notes` prompt |
| --- | --- | --- | --- |
| Claude | Work | Under **+**, **Plugins**, **Files** | In the **+**, **Plugins** list |
| ChatGPT | Work | Not shown | Not shown |
| MCP Inspector | Not tested there | Listed and read | Runs, with the tag filled in |

**ChatGPT.** I scrolled to the end of the **+** list, opened **Add from library** and typed `/`. The notes and the prompt weren't in any of them, so only the tools work there today (December 2026).

**Finding them in Claude.** They weren't where MCP's guide said. Under **Connectors** I saw only on and off switches. I found the notes under **Files**, and the prompt at the end of the **Plugins** list, next to the skills.

**A bug my testing found.** In Claude I left the tag empty and got "Failed to attach prompt". The live server refused an empty tag (`""`), although it accepted no tag at all. The tests had covered only "no tag". Now an empty tag means all notes, there is a check for it, and the same prompt works in Claude.

**Screenshots**

- `claude.png`: a note attached as a resource, and Claude's answer from it.
- `claude-test/claude-prompt-answer.png`: the prompt run in Claude, with a summary of both customers.
- `claude-test/claude-resource-attached.png` and `claude-prompt-menu.png`: where Claude shows the notes and the prompt.
- `claude-test/claude-prompt-empty-tag-failed.png` and `claude-prompt-error.png`: the bug, before the fix.
- `claude-test/claude-create.png`: a note saved with `create_note`.
- `claude-test/inspector-resource.png`, `inspector-prompt-tag.png` and `inspector-prompt.png`: the resource and the prompt in the MCP Inspector.
- `chatgpt.png`: ChatGPT answering from a note with the tools.
- `chatgpt-test/`: the note list, and ChatGPT's menus without the notes or the prompt.

## Practice

Practice: 1 D, 2 A, 3 B, 4 C, 5 D, 6 A, 7 B, 8 C, 9 D, 10 C, 11 C, 12 B, 13 D, 14 D, 15 C

## Reflection

- What I learned: In this step I finally understood the difference between tools, resources and prompts. It basically comes down to who chooses it. The model decides when to call a tool, the user picks a resource (like attaching a specific note to the chat), and the user also picks a prompt from the menu. I also noticed that every app shows different things. ChatGPT only showed my tools, but Claude and the MCP Inspector showed everything, so now I understand why we still keep a tool that reads the same note as the resource.
- What was hard, and how I got past it: Testing was the hardest part for me. The automated notification test failed even though the code was actually fine, the prompt broke in Claude when I left the tag empty even though all the tests passed, and at one point I thought Claude didn't support resources at all. I got past it by testing things myself instead of just accepting the first answer. I watched the notification come through in three terminals, tried again in Claude, and kept checking every menu until I found the options.
- What I will learn next on my own: I want to understand skills properly before Step 10, because I still can't explain clearly why they work better than prompts in different apps. I also want to read more about why a resource address is not the same as permission, because that will matter in Step 04 when notes belong to different users.
