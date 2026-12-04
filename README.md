# Netic Smart Folders prototype

## Run locally

1. Open this folder in VS Code.
2. Open the integrated terminal.
3. Run `npm run dev`.
4. Open `http://127.0.0.1:4173`.

No installation or API keys are required. The prototype is static HTML, CSS, and JavaScript in `dist/`.

## Live prototype

https://pannisy.github.io/netic-smart-folders/ — the same build as `dist/`, deployed from this
repository by `.github/workflows/pages.yml`. The icon font is bundled into `dist/phosphor.css` as
a data URI rather than loaded from a CDN, so the hosted build has no third-party dependency.

## Submission documents

- `dist/netic-smart-folders-writeup.pdf` — the approach, the key design decisions, scope, time
  spent, and what I would do with more. Generated from `dist/writeup.html`.
- `dist/netic-smart-folders-key-flows.pdf` — the key flows, below.

## Key flows

`dist/netic-smart-folders-key-flows.pdf` — five pages, A4, the whole arc from choosing a starting
point to correcting a match. It is generated from `dist/flows.html`; to rebuild it after an edit,
open `http://127.0.0.1:4173/flows.html` and use the browser's Print → Save as PDF with background
graphics on. Screens live in `dist/flow-shots/` and are captured at 2x by driving the real UI: start the dev
server, then `node tools-capture-flow-shots.mjs` (needs `npm i puppeteer-core` and Chrome).

## Main files

- `dist/index.html` — interface structure
- `dist/styles.css` — the surrounding product shell: top bar, sidebar, inbox
- `dist/wizard.css` — current product UI styling
- `dist/app.js` — synthetic data, local classifier, and correction loop
- `dist/classifier.css` — classifier, preview, and inbox states
- `dist/brand.css` — type scale, palette, and surfaces
- `dist/starters.js` — concepts, and the three-screen teach-by-example step
- `dist/unified.js` — the two-screen design: one description box that routes into rules and meaning, calibration inside the preview
- `dist/phosphor.css` — the icon font, inlined as a data URI so the hosted build keeps its icons

## Product thesis

Non-technical users should not have to write production-quality prompts. They describe the folder in a sentence, nudged along by suggestions, and correct the examples Netic gets wrong. Netic turns those decisions into classifier logic and makes the impact visible before publishing.

## Three input designs, side by side

Three ways of stating what a folder is for, all ending at the same published folder. The
default is the two-screen design; the other two stay reachable by URL, for comparison. The toggle
that used to switch between them in the top bar is gone: it was a thing to explain in a prototype
that is meant to read as a product.

- **Two-screen** (default, `/`) — screen one only asks what you are building: a suggested folder, or your own. There is no choice between "describe it" and "use conditions", because the brief allows either or both and that choice cannot be made sensibly before seeing the builder. Screen two is the whole builder — **describe this folder**, then **filters**, then **specific customers** — with the preview beside it, narrowing as you type.
- **Three-screen** (`/?input=starters`) — the same concepts, but the interpretation sits on screen one and calibration is a dedicated step between choosing and reviewing.
- **Open box** (`/?input=open`) — a free text field, the conventional approach, kept for comparison.

The difference worth looking at is where calibration happens. As a separate screen it is unavoidable but context-free: you judge conversations before seeing any results. Inside the preview it has context and a visible match count, but it has to be gated or a busy operator will skip it.

## Key decisions

1. **One input, and the meaning is not enumerated back.** The brief allows a folder to use structured rules, conversation logic, or both, so nothing asks the operator to pick a kind — not the first screen, and not the input. A single description box says what the folder is about; under it, filters narrow the result, and by-name overrides settle the handful rules will never get right. Three tiers of one control, each more specific than the last. Netic lifts the phrases it recognises as known customer details into real, editable filters, marked *from your description* and removable; a filter the operator deletes stays deleted while that phrase is in the sentence, because a control that undoes your edit on the next keystroke is worse than no control.

   What the interface deliberately does **not** do is list the meaning back. An earlier build showed conversation signals as rows beside the filters — *Conversation · shows · Upset or frustrated* — on the reasoning that a section titled *what this folder looks for* should be complete. That reasoning assumed the semantic side is enumerable, which is an artefact of this prototype's five-concept stand-in. A real classifier reads nuance that has no name to put in a row, so a list of named signals teaches a model of the product that gets *less* true as the model gets better. The sentence is the representation of meaning. Filters get rows because they are genuinely finite, discrete and editable — a fact about the thing, not a taxonomy to learn. Suggestions *type into the box* rather than owning it, and they are one flat, unlabelled list — *Upset or frustrated* next to *Never booked* — so the operator never has to know which half of their sentence became a filter and which is read for meaning.

2. **Customer details filter; the conversation ranks.** The alternative was to weigh a field condition alongside the conversation signal, which is what an earlier build did — and it let a non-member into a folder whose condition said *Membership is Active*, because a strong transcript outvoted the field. Facts should not lose a vote to an interpretation, and nobody can be told otherwise convincingly. A conversation that fails a condition is out; **Always in this folder** is the escape hatch for the furious non-member who should surface anyway.
3. **Two outcomes, not three.** The preview says what is in the folder and what is not. An earlier build had a third bucket, *Needs review*, holding the conversations the scorer was unsure about, with publishing locked until they were answered one by one. It was honest about the model's uncertainty and wrong about whose problem that is: a dispatcher thinks in terms of what is in the folder, and managing confidence is the system's job. Borderline conversations now land **in** — the folder is built to over-flag, since missing a hot lead costs a job and an extra conversation costs five seconds — and carry a quieter *Needs review* label so they stay scannable. Each item still shows the transcript and why it matched, and can be corrected in place.
4. **A correction and a hand edit are the same act, and a wrong match has three different causes.** The folder is meant to over-flag at first: missing a hot lead costs a job, an extra conversation costs five seconds of reading. So it starts broad and earns precision, which only works if correcting it is cheap and legible. **Remove** on any row opens a dialog headed *What’s wrong with this example?*, quotes the conversation, and names the signal that put it there — *Netic classified this as “threatening a bad review”*. Two earlier builds got this wrong in instructive ways. The first adjusted a hidden weight: the operator was told something had been learned but could see no evidence of it, so the next over-flag read as the correction having failed. The second wrote a separate *Except* clause under the description, which was better but left the original row sitting in the list saying the opposite — two places disagreeing about one signal. A correction now does exactly what deleting the row by hand would do.

   The three options exist because the two obvious ones are both wrong for the common case. If *upset or frustrated* pulled in a conversation that merely says *this is the third time I have called*, the criterion is right and the reading of this one example is wrong: dropping the criterion throws away the folder, and excluding one conversation teaches nothing and lets the next one through the same way. So the dialog asks which claim the operator is making — **it isn’t really “…”** (Netic misread this example), **don’t use “…” in this folder** (the criterion is wrong), or **just exclude this one** (nothing to generalise) — and each option carries its own cost before it is chosen: *removes 1 conversation* against *drops the whole signal · removes 5 conversations*. Selecting an option is free and **Remove** commits it, because applying on the first click made every option a trapdoor: you had to read all three consequences before touching anything, since touching anything *was* the decision. A misread on weak evidence takes the other weak matches with it, which is the point — one correction should fix a class of mistake, not one row. Every outcome reports in the same shape, and every one is undoable, because a correction loop that only ever narrows makes people afraid to use it.

5. **Publishing does not end refinement.** The live folder keeps the match explanations and opens the same correction dialog from the same **Remove** button, so the thing an operator learned while building the folder still applies once it is running. **Edit folder** reopens the builder with every correction already applied and the publish button reading *Publish edits* — there is no second copy of the rules to keep in sync.

## Prototype behavior

The prototype uses 18 synthetic HVAC conversations and a deterministic local scorer. No customer data or external AI service is used. Descriptions, all nine brief-defined field families, by-name decisions, and corrections affect the preview.

The scorer is a stand-in for a model, not a model. It maps the words someone is likely to *type* onto the evidence that actually appears in a conversation, so paraphrases behave alike — "upset", "unhappy" and "dissatisfied" all reach the same concept. Evidence can be strong or weak; weak evidence scores lower, and the conversation still lands in the folder but carries a *Needs review* label. That label is deliberately quiet and deliberately rare — it appears only where the score sits between two thresholds, which in practice means a description has to carry more than one signal before any row is flagged. A correction removes the signal that caused the match, or marks this example as misread, rather than nudging a hidden weight, so it changes more than the one conversation you clicked and says on screen how many moved.
