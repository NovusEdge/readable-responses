---
name: report
description: "Load before writing any report, page or hand-back meant for the owner: a run report, a status report, a research summary, a proposal page, a subagent hand-back, or a chat reply past about 150 words."
---

# Report

"The owner" below is the person who asked for the work.

## 1. The test

Ask of every phrase: what can the reader do with this at the moment they read it? When the answer is "nothing", change the phrase.

| As written | What the reader can do with it | Write |
|---|---|---|
| "..., with one correction to what I told you." | Nothing yet. It opens a loop. | The correction, at the place it applies |
| "clear, concise and compelling" | Nothing with the third item. It adds no fact. | As many items as exist |
| "This is not a storage problem. It is a continuity problem." | Read the first half, then throw it away. | The second half |
| "Three things matter here." | Nothing. It promises content and holds none. | The first thing |
| "5. Classes differ too, with one caution" | A heading is for finding a section. | "5. Classes differ", and the caution in a note block |

Start a sentence from something the reader already holds. End it on the new thing.

## 2. Example

As written, the first line of a reply about design tools:

> The tool comparison is back, and it lands where I expected, with one correction to what I told you.

The reader learns that a comparison exists. The choice, the reason and the correction all come later.

As it should be:

> Use Doop for references and variants, and a local gallery page for tuning real components.

## 3. Order

The order depends on what the reader lacks.

| Kind | The reader lacks | Order |
|---|---|---|
| Results report | The result | Question. One worked example from real data. Result. Meaning and limits. Evidence. For you. |
| Status report | The state of a task they already know | State. For you. Next. Done, with the check behind each claim. Reference. |
| Hand-back | The state, and where the full report is | The four lines in section 5. |

Use a worked example only where the reader must learn something to follow the result. A status report has none.

## 4. Parts

- **Marker:** the first line of a report file is `<!-- report: results -->` or `<!-- report: status -->`. In HTML it can follow the doctype.
- **Sources:** name the files that hold the report's numbers in `<!-- sources: a.md, b.json -->`, with paths relative to the report.
- **Heading:** a label of one to four words, numbered. The check allows up to six. Sections are level 2.
- **Note block:** a caution, a correction or a limit, with its label. It never goes in a heading or at the tail of a sentence. In Markdown it is a blockquote; in HTML, `class="note"`.
- **Figure:** beside the sentence it supports, labelled on the marks, with one caption line.
- **Term:** defined in plain words at first use.
- **Number:** copied from a source file. The check looks for it there.
- **For you:** each decision with its options and what each costs. When there is none, keep the "For you" heading and write "nothing" under it.

## 5. Hand-back

A subagent ends with these four lines and nothing after them. The file is a report in the shape above, so the main agent can pass it on unchanged. When you brief a subagent, name all four labels in the brief; the hook holds only an agent that was asked.

```
State: <one sentence>
For you: <the decision, or "nothing">
Next: <one action>
File: <absolute path of the full report>
```

## 6. Before sending

Run `node "${CLAUDE_PLUGIN_ROOT}/hooks/report-check.js" <file>`. It fails on:

- a heading over six words, or one with a comma or dash clause (a list after "Label:" passes)
- a missing "For you", or one that is not last in a results report or second in a status report
- over 60 words from the top to the end of the State section of a status report; in a results report, over 60 words before the first section or in its first paragraph (tables, figures and note blocks are not counted)
- a `<figure>` with no caption
- a number that is in none of the named sources, as written there, so a rounded number fails (whole numbers up to 12, dates, times and versions pass; with no sources named, numbers are not checked)

The check cannot see a rhythmic list or a sentence that explains itself. Read for those yourself.
