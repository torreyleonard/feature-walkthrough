# Feature Walkthrough

Turn a working feature into a narrated product demo with Codex or Claude Code. The agent follows one task through your app, records the screen at normal speed, and checks the finished MP4.

## Install

```sh
npx -y skills add torreyleonard/feature-walkthrough -g -a codex claude-code -y
```

Run once with [Node.js](https://nodejs.org/) and Git to install for both agents across your projects. The [Skills CLI](https://github.com/vercel-labs/skills/blob/main/docs/commands.md) skips confirmation, so back up local edits before reinstalling.

<details>
<summary>Install manually or for a single project</summary>

Open [SKILL.md](SKILL.md) and copy the **raw Markdown**, including the opening YAML block, into one of these locations. Create the parent directories if needed. The file contains the complete method, sample timelines, and optional narration and export code. Nothing else from this repository is needed at runtime.

| Agent | All your projects | Just this project |
| --- | --- | --- |
| [Codex](https://learn.chatgpt.com/docs/build-skills) | `~/.agents/skills/feature-walkthrough/SKILL.md` | `.agents/skills/feature-walkthrough/SKILL.md` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `~/.claude/skills/feature-walkthrough/SKILL.md` | `.claude/skills/feature-walkthrough/SKILL.md` |

Here `~` means your home folder. Project paths start at the repository root. Pick one scope per agent. If you use both agents, you can point both skill folders at the same local checkout with directory symlinks.

</details>

## Watch an example

> Show what happens when someone submits a train fare without a receipt. Follow the same expense all the way to approval.

<video controls src="https://github.com/user-attachments/assets/fd231cc1-d61e-4154-bd16-4ac0aec40716" width="810" aria-label="A missing receipt, from submission to approval"></video>

**Turn on sound for narration** · [Download the MP4 (46 seconds, 2.5 MB)](https://raw.githubusercontent.com/torreyleonard/feature-walkthrough/media/expense-review.mp4)

This is one continuous Mac screen recording of a working sample app with fictional data. Kokoro generated the voice locally.

<details>
<summary>Read the transcript (0:46)</summary>

**0:00** What happens if you submit an expense without a receipt? Let’s follow Alex’s train fare in this sample app.

**0:06** I’ll switch to Nora, who reviews expenses. She can ask for the missing receipt right here on the charge.

**0:12** She adds a quick note, so Alex knows exactly what to send.

**0:17** Back in Alex’s account, the request is waiting on that same Lakeside Rail expense.

**0:22** The receipt inbox has already picked out a match. Same date, same eighty-six dollars and forty cents.

**0:29** Alex can attach it and send it back without filling out the form again.

**0:33** Nora opens the ticket. It’s the trip from Portland to Seattle, and the fare matches. She can approve it.

**0:40** Back in Alex’s account, you can see who approved the fare, and the receipt is still attached.

</details>

## Try it

Start a fresh session in the project with a working build. Use the command for your agent.

**Codex**

```text
$feature-walkthrough Show the new expense review flow in the test workspace.
Follow one expense through both roles and reopen it. Attach the narrated MP4 here.
```

**Claude Code**

```text
/feature-walkthrough Demonstrate the save fix. Edit a draft, reload it,
and show that the edit survived. Keep this one under a minute.
```

Expect a playable video, its duration, useful timestamps, and any steps that used scripted inputs or could not be verified. The agent should record the actual interaction and check the finished file before delivering it.

### Make it a default

For automatic handoffs, add this optional rule to your own `AGENTS.md` for Codex or `CLAUDE.md` for Claude Code.

> Use the feature-walkthrough skill whenever you build, change, fix, or hand off working software. Deliver one narrated, native recording of the whole change in chat. Honor requests to skip it. For questions and planning, record only on request.

## What the agent needs

- **A real place to work.** Use a running build, an authorized test account when needed, and fictional data. A terminal and real client are enough for a command-line tool or API.
- **Capture access.** Use an approved recorder on macOS, Windows, or Linux. Check that the agent can actually control and record the target. A headless session without a desktop cannot demonstrate a graphical workflow on its own.
- **A voice.** Use a human recording or a local speech engine. The file includes platform examples and an optional offline Kokoro recipe for compatible Apple silicon machines with the dependencies, model and voice already available.
- **An editor.** The included exporter needs Python 3.9 or later, FFmpeg with libx264 and AAC, and ffprobe. It uses only the Python standard library. An equivalent local editor works too.

Keep sign-ins, private tabs and notifications off camera. The included exporter ignores desktop audio unless you opt in for a particular take. Review the result before sharing. External sends and publication require specific permission.

## Keep it current

Tell the agent what you want to change. “Explain the outcome before the first click from now on” updates your writable copy. “Skip narration for this one” applies only to that recording. Keep personal preferences in your own instructions when using a shared checkout.

For maintainers, edit [SKILL.md](SKILL.md) as the single source of truth. Run `python3 tests/check.py` with the export tools available. The check copies only the skill into a temporary folder, extracts its recipes, and tests the exporter on generated clips and tones. It requires neither a model download nor a screen recording. Verify the real capture and listen to the narration on the target platform when changing those steps.

Review local edits before publishing. A copied skill or downloaded ZIP stays at its current version until you update it.

## License

[Apache License 2.0](LICENSE) · [Official license text](https://www.apache.org/licenses/LICENSE-2.0)

The optional tools, models and voices are distributed separately under their own terms.
