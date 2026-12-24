# Step 02 notes: Designing Good Tools

Live server: https://learn-mcp-step-02.mahamhamid02.workers.dev/mcp
Route: Semester edition
Hours: in class __3_ · at home _5__ · total __8_

## What I built and how to run it

Four notes tools for Stockroom's sales reps, stored in Workers KV (namespace `learn-mcp-step-02-notes`, bound as `NOTES`):

- `list_notes`: lists notes newest first, a page at a time, without the full text.
- `get_note`: reads one note in full by its ID.
- `create_note`: saves a note with a title, a body and a category.
- `delete_note`: permanently deletes one note by its ID.

Run every command from inside `step-02-tool-design/`.

```powershell
npm install
npm run dev
npm run typecheck
npm test
npx cf deploy
```

`npm run dev` runs the server locally with a simulated KV. `npm test` runs 10 tests in the Workers runtime. There is no sign-in until step 04, so I use made-up notes only.

## My decisions

- **Fields:** title, body and category, with the customer's name in the title. I didn't add a separate customer field, because the step doesn't ask for one.
- **Categories:** `call`, `meeting`, `follow_up` and `general`, with `general` as the default.
- **Note IDs:** they start with a reversed timestamp. KV sorts by key, so the newest notes come first.
- **`get_note` text:** the full note is in both the text and the structured content, because some clients read only one. The cost is sending the body twice.
- **Annotations:** `list_notes` and `get_note` are read-only. `create_note` only adds, and isn't safe to repeat because it would save a second note. `delete_note` is destructive.
- **Errors:** each message says what went wrong and what to do next. If saving fails, it says to check `list_notes` before trying again, so a note isn't saved twice. The real KV error goes to the logs, without the note's text.
- **`create_note` description:** this is where I changed Claude's first version. My own test showed "write that down" going to Claude's memory, so I asked for a new opening with everyday phrases, and for it to say these are account notes shared with the sales team, not personal memory. I kept it even though memory still won in Claude.

For the other choices, Claude gave me options and I agreed with its recommendation.

## Finding: Claude's memory can win over my tool

**What I saw.** With memory on, "Write that down for me" saved to Claude's own memory, not to create_note. "Add an account note for Karachi Foods: …" used my tool correctly.

**What I tried.** I moved everyday phrases to the start of create_note's description, redeployed and reconnected. Memory still won.

**How I found the cause.** I changed one thing at a time:
- Test A, connector always available and memory on: memory still won.
- Test B, memory off: Claude found my connector and used create_note.

**What I learned about the cause.** I first thought memory won because my tool was loaded too late. Test A showed that was wrong. With memory on, Claude preferred memory for this phrase, and my new wording didn't change that. I ran only a few chats, so this is strong evidence, not proof.

**What I would tell Stockroom.** Reps should say "account note" when saving, or turn memory off for that chat.

## Tested in

**Claude (Pro)**

- `claude.png`: Test B. With memory off, "Write that down for me" uses `create_note`.
- `claude-test/claude-1-create.png`: "Add an account note" uses `list_notes`, then `create_note`.
- `claude-test/claude-2-list.png`: asking which accounts have notes uses `list_notes`.
- `claude-test/claude-3-get.png`: "Remind me" uses `list_notes`, then `get_note`.
- `claude-test/claude-4-edit-trap.png`: asked to change a date, Claude saves a corrected note, says notes can't be edited, and asks before deleting the old one.
- `claude-test/claude-5-delete.png`: "get rid of it" uses `delete_note` on both Karachi Foods notes.
- `claude-test/claude-6-memory.png`: with memory on, "Write that down for me" goes to Claude's memory instead.

**ChatGPT (Free)**

- `chatgpt.png`: asking which customers I've written about lists the saved notes.
- `chatgpt-test/chatgpt-01.png`: ChatGPT asks permission before creating a note.
- `chatgpt-test/chatgpt-02.png`: the note is saved.
- `chatgpt-test/chatgpt-03.png`: the original of `chatgpt.png`.
- `chatgpt-test/chatgpt-04.png`: "Remind me" lists the notes and reads their details.
- `chatgpt-test/chatgpt-05.png`: asked for a correction, ChatGPT asks permission to create a new note.
- `chatgpt-test/chatgpt-06.png`: it says it saved the new note and deleted the old one.
- `chatgpt-test/chatgpt-07.png`: ChatGPT asks permission before deleting a note.
- `chatgpt-test/chatgpt-08.png`: the note is deleted.

## Bad vs good tool

See [TOOL-COMPARISON.md](TOOL-COMPARISON.md) for the comparison and [src/bad-tool.example.ts](src/bad-tool.example.ts) for the deliberately bad tool.

## Practice

Practice: 1 B, 2 A, 3 C, 4 D, 5 A, 6 B, 7 D, 8 C, 9 C, 10 D, 11 A, 12 C, 13 D, 14 A, 15 B

## Reflection

- What I learned: Building step 2 showed me how much a tool's name, description, input schema and annotations matter. If even one of them is unclear or wrong, the model may not pick the tool, or may call it badly. A tool's name and the start of its description should use the words users actually say, so clients like Claude can find it. I also learned that the automated tests Claude wrote aren't enough on their own: my own tests in Claude and ChatGPT found a problem (Claude's memory winning over my create_note tool) that the tests would never have caught.
- What was hard, and how I got past it: The hardest part was understanding why "write that down" kept going to Claude's memory even after we improved the description. I got past it by testing one change at a time, separating what I saw from what I was only guessing, and writing down the results honestly.
- What I will learn next on my own: I want to reread book lessons 17.7 and 17.2, because I first got practice questions 8 (prompt injection) and 14 (openWorldHint) wrong, and learn more about how Claude decides between its own memory and a connector's tools.
