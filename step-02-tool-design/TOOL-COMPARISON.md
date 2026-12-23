# Bad tool or good tool: the same job, designed twice

Both tools save a note. The good one is `create_note` in [`src/server.ts`](src/server.ts). The bad one is `process` in [`src/bad-tool.example.ts`](src/bad-tool.example.ts), which is bad on purpose and is never loaded by the real server.

The model never sees the code inside a tool. It chooses from the name, the description and the input schema, and then reads the result.

| What the model sees | Bad: `process` | Good: `create_note` | What probably goes wrong with the bad one |
| --- | --- | --- | --- |
| **Name** | `process` | `create_note` | It could mean anything. A client that searches tools for the word "note" won't find it. |
| **Description** | None | Says what it does, what it returns, when to use it, and that it can't change an existing note | The model has to guess, so it may skip the tool or use it for the wrong request. |
| **Input** | `data`: any text | `title` and `body` with length limits, and `category` from four choices | The model invents its own format each time. An empty note is accepted. |
| **Result** | "ok" | The new note's ID, title, category and date | The model can't open or delete the note later, because it never learns the ID. |
| **Annotations** | None | Not read-only, only adds, not safe to repeat | The client doesn't know if the tool reads, adds or deletes. |
| **Errors** | None for bad input | Say what is wrong and what to send instead | Bad data is saved silently, so the model never learns that it should fix the call. |

## One request, two results

A sales rep says: *"Note that Ali at Karachi Foods wants a price list on Friday."*

**With `process`**, the model may not connect "note" with "process" at all. If it does, it might send any of these, and all of them are accepted:

- `{ "data": "Ali price list Friday" }`
- `{ "data": "{\"customer\":\"Karachi Foods\",\"task\":\"price list\"}" }`
- `{ "data": "" }`

**With `create_note`**, the name and description match the request, and the schema shows which details to fill in:

```json
{
  "title": "Karachi Foods: price list",
  "body": "Ali wants a price list on Friday.",
  "category": "follow_up"
}
```

## Why the good version should be called correctly more often

1. **It is easier to find.** Its name and description use the words that people use.
2. **It is harder to call wrongly.** The schema shows the right shape and refuses the wrong one.
3. **It is easier to recover from.** Errors say how to fix the call, and the result gives the ID for the next step.

This comparison is reasoning from what the model can see. It is not a measurement, because the bad tool was not tested in Claude or ChatGPT.
