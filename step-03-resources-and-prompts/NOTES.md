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
