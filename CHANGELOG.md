# Changelog

Notable changes for people who run Thingmote. Saved sessions keep the voting rule they started with, so an upgrade never changes a recorded outcome.

## 0.2.0 · Unreleased

Thingmote is in beta. A workspace or a saved session of 0.1.0 is not read by this version.

### Changed

- **New name.** The project is now Thingmote, after the assembly mound where Dublin's Norse community met to make laws. Run `node thingmote.cjs`. Settings start with `THINGMOTE_`, workspace files in `data/` start with `Thingmote-` or `thingmote.`, and built apps expose `window.thingmote`. Workspaces from earlier versions are not read.
- **One workflow.** Every session starts from acceptance tests that the orchestrator drafts from the brief, an agent from another model family cross-checks blind, and you approve once per project. Developers take turns on builds and repairs, a tester from another model family writes hidden tests, and a blind prediction settles a test that disagrees with the build. You are asked only for decisions the brief does not settle. See [Workflow](docs/workflow.md#task-workflow) and [Formats](docs/formats.md).
- **Repair** starts a session from the latest approved version. The report first updates the acceptance tests.
- **Acceptance tests.** `node thingmote.cjs tests PROJECT` shows the approved tests. Add `FILE.json` to replace them or `--clear` to have the orchestrator draft new ones. [examples/tests.2048.json](examples/tests.2048.json) is a complete example.
- **Browser suites** can hold up to 64 cases and use contract steps that read `window.thingmote.state()`.
- **Live teams.** The 95% accuracy goal is advisory across simulation, smoke tests and live projects. The optimizer accepts your own target. A team can launch with three or more members. With seven members, one author can submit to six independent reviewers.
- **Ember Tiles** gives every condition the same [acceptance tests](benchmarks/ember/tests.json) and scores each version on ten private checks through that interface.
- **Open results.** New sessions use `consensus-v9`. Agents see the whole goal, the whole source and how each ballot fell. Only the identity behind a ballot stays hidden. A developer receives every objection, every abstention with its reason and the count. Facts such as `0:59` or `3-2` are no longer removed from a reason. The author of a version does not vote on the resolution of its dispute, and resolution voters read the complete source. Abstentions are listed apart from objections. Sessions recorded as `consensus-v8` replay unchanged. See [Voting](docs/voting.md#what-agents-see).
- **Offline pages.** In new sessions a page that loads a file from the network or calls it is returned to its developer with the reason before it becomes a version. Every accepted version carries the content security policy its tests ran under, so it sends and loads nothing when you open the released file. See [Formats](docs/formats.md) and [Operations](docs/operations.md).
- **Voting.** `consensus-v8` set the thresholds that `consensus-v9` keeps. The author of a version does not vote on it. A ballot reason longer than 220 characters is shortened instead of refused. A clear 80% decision in either direction can finish in one ballot, so with five or more voters a lone unproven NO no longer opens discussion. A split or a proven NO gets one anonymous discussion and revote. A proof that still stands returns the work for revision. Verified blockers and mandatory checks still apply. See [Voting](docs/voting.md).
- **Local models.** Optional downloads now focus on Qwen3.8 27B and Gemma 4 31B. GPU mode checks for layer offload at startup. See [Models](docs/models.md) before upgrading.
- **Code layout.** Modules are grouped by area under `src/cli`, `src/server`, `src/team`, `src/workflow`, `src/voting`, `src/browser`, `src/models`, `src/chat` and `src/storage`. Run `node src/storage/audit.cjs PROJECT_ID` instead of `node src/audit.cjs PROJECT_ID`.
- **Repository layout.** Contributing, security, code of conduct and governance live in `.github/`. The name and logo guidelines are part of [governance](.github/GOVERNANCE.md#name-and-logo). Prettier settings are in `package.json`. `examples/seven.json` is now `examples/team.seven.json`. The 22-profile team example is removed. [Individual initialization](docs/models.md#individual-initialization) shows how to load briefs from files.
- **Documentation.** The operator guide is split into [operator guide](docs/operator-guide.md), [models](docs/models.md), [operations](docs/operations.md) and [plugins](docs/plugins.md). [Voting](docs/voting.md) is the single reference for the decision rule.
- **Team edits** are refused while a project of that team is interrupted and can be resumed. Resume or discard it first. Editing the team by hand withdraws the plan Undo.
- **Remote session control.** On the primary channel with project control, `/pause`, `/resume` and `/stop` act on the team's running project. `/resume` also continues an interrupted session. `/stop` waits for `approve`, like a project proposal. See [Chat plugins](docs/plugins.md#choose-a-primary-channel).
- **Complete acceptance checks.** In new sessions the independent check of drafted acceptance tests predicts every expected value of every scenario, not only the last one, so a wrong value anywhere is rechecked before you see the tests. Interrupted sessions recover with their original check.
- **Cache-friendly reviews.** Ballot prompts start with the shared evidence and end with each voter's focus (`deliberation-v3`), so llama.cpp and other prefix-caching providers read the evidence once per round. The Codex and Claude bridge runs every request in one folder, so Claude through Codex reuses its cached instructions. Token reports show cached input separately.
- **Local models use the GPU automatically.** Starting a built-in model checks the runtime's devices and uses a real GPU when it finds one. A software renderer such as llvmpipe does not count. Without a GPU, or if the GPU cannot load the model, the model runs on the CPU and Models says why. Linux x64 now gets the verified Vulkan build too. The GPU checkbox is removed. `public start-gpu` still requires a GPU. A host with 48 GB or more gives each local request 32,768 tokens of context. See [GPU acceleration](docs/models.md#gpu-acceleration).
- **Model responses** larger than 32 MB are refused.
- **Team setup** asks only about the goal, the first result and the focus. Every team is reached through built-in chat and chat plugins. The chat-or-inbox choice, the model question and the unlinked team contact page are removed. Assign models in Models or Workspace.
- **Acceptance tests.** Each retry shows the orchestrator its previous draft with every problem found at once. When three attempts fail, the orchestrator asks you to try again or describe a smaller first version, and the session waits instead of stopping.
- **Answers without codes.** A chat channel no longer asks for a question code or the team prefix. While a team question is open, your next message answers it, as the Workspace chat composer does. A number or the opening words of a choice, such as `2`, `approve` or `stop`, pick that choice in every channel, Workspace chat and the CLI. Any other reply is your own answer. `approve` or `reject` decides an open proposal. Buttons keep their codes, so a stale button never acts. See [Formats](docs/formats.md#questions-to-you).
- **Teams private channel.** The [example module](examples/teams-channel.cjs) posts each Thingmote message as a full-width card with a border and a colored header for its purpose, so Thingmote's posts stand apart from yours although both appear under your name.
- **Review panel.** In a team with more than four voters, four agents from different model families and roles screen each version before the full vote. Two or more NO votes return the version without a team vote. A reviewer whose NO did not stop a version writes one scenario that shows the problem. If it misses its expectation with the same result on every browser run and triage keeps it, the version is returned and the scenario becomes a binding test. A reviewer is asked once per version. A version the panel passes on shows as **Sent to the team vote**, not as accepted. New sessions record `panel-v1`. See [Voting](docs/voting.md#review-panel).
- **Smaller model bridge requests.** The Codex bridge replaces the CLI's built-in coding-agent instructions with one line, which saves about 5,000 input tokens per request.
- **Test conflicts.** When the team rejects a version and two repairs that follow the review both break the same approved test, the team asks you which one is right instead of building against both. Dropping the test removes it from the project's acceptance tests. See [Workflow](docs/workflow.md#task-workflow).
- **Chat plugins.** Each operator picks one primary channel in Team Hub. Only the primary channel can chat, answer team questions or approve projects. Other channels send notifications and answer `/status`, `/teams` and `/projects`. Every channel uses the same commands, labels and replies, each Thingmote message starts with 🤖 Thingmote, and chat with the orchestrator starts with `/chat`. Telegram also shows the commands as buttons. Thingmote reads a channel every 2 seconds while you chat or a question or approval is open, and every 15 seconds otherwise. Choosing chat, answers or approvals on a channel makes it primary after one confirmation. A channel that is not set up lists the server settings it needs. Connections saved by an earlier version are suspended until you confirm the recipient and enable them again. See [Chat plugins](docs/plugins.md#choose-a-primary-channel).

### Fixed

- A page with an endless loop no longer ends the session as blocked. When the browser still completes a trivial page, the cases that never reported fail and become a repair task.
- Browser checks click SVG controls, keep expected lists and objects from page code, and report the observed value when the expected one is long.
- Acceptance tests that the browser runner would refuse, such as a text of more than 180 characters, are rejected while they are drafted. Carried regression scenarios no longer grow a suite past 64 cases, and an unreadable regression suite of an earlier session no longer stops later sessions.
- In new sessions a bare `yes`, `ok` or `no` answers a question that offers that choice. `no` or `stop` at the build question stops the session instead of continuing it.
- A version that repeats an earlier one is checked again after you drop a test.
- Activity export and import include `tests.json` and `regression.json`, so an imported task session can be recovered.
- `/resume` from a chat channel reports a failed recovery instead of ending the service. A `/stop` approved for an earlier session no longer stops the next one, and a typed `approve` answers a team question that arrived after the proposal.
- An answer that cannot be written to the journal ends the session instead of leaving the project locked. A damaged chat file no longer turns an approved session into a stopped one.
- A team with an interrupted project cannot be deleted, and an interrupted project cannot be finished or archived, until the session is resumed or stopped.
- One unreadable team file no longer keeps the service from starting.
- Each agent of a launched team keeps one identity. An applied plan or a roster edited in Team Lab no longer hands the skills and handoff notes of an earlier agent to whoever takes its seat, and group numbers are not reused. Seats are counted from one again after a roster change.
- Activity of a team changed in Team Lab or by a plan can be saved and opened again. It records the repair role and efforts of the running team, and a brief of up to 4,000 characters is accepted.
- A skill assigned to a role stays assigned when the role of a launched team is renamed, and the library files of each agent are rewritten after a roster change, an applied plan or its undo.
- In team setup one changed answer no longer removes the channel and blocks the remaining steps, a new goal replaces the one the interview recorded, and suggested briefs contain only the answers you gave and stay within 2,500 characters.
- After a damaged journal is restored from a checkpoint, later checkpoints and files that no longer fit are set aside, so the restore is not repeated at every start and the resumed session can publish its files. A damaged checkpoint no longer triggers a restore of a healthy journal.
- `audit` refuses an approved version that no accepted release vote precedes, and an activity chain whose blocks do not link.
- A chat message the provider keeps refusing is dropped after one minute instead of after 20 attempts, which a fast channel used up in about 40 seconds.
- Workspace has a Stop button for a running session, shows an abstention as an abstention in the activity list, keeps a pending question flagged until you answer it, and offers Request correction only when an approved version exists.
- A rollback that fails, or that the service does not finish, puts the project back as it was. Before, a failure while files were in use could delete the project's versions.
- Token and utilization figures of an opened activity file are shown as numbers only, so a prepared file cannot run script in Workspace.
- **Roll back to this step** acts on the project and the latest step shown when you opened the step, names the project before you confirm, and shows a refusal where you can see it.
- A chat channel no longer refuses every message after the Orchestrator's question was answered elsewhere, and the answer you write after **Other** goes to the question you tapped.
- Removing a role of a launched team no longer moves its skills to the role that takes its position.
- A released page that tries to send its user to another address is returned to its developer in new sessions, and the network policy is no longer lost when a comment before the head mentions it.
- The Codex and Claude bridge passes the ballot schema to the CLI, so compact ballots are valid again.
- Recovery after one failed model request retries the requests it cancelled instead of replaying them as failures.
- A session saved by an earlier version may not replay after these fixes. Discard it with `stop` and start again.
- A project that never ran can be finished or archived.
- A question that a chat provider rejects no longer stops the inbox.
- The dashboard keeps the project status on every tab.
- Workspace chat shows messages that arrive through chat plugins without a page reload.
- A chat plugin shows why the orchestrator refused a message, as built-in chat does, instead of asking you to open Thingmote. The orchestrator now sends only the change for a new session, so a correction to an existing project is no longer refused for repeating the whole brief.
- Chat plugins send a long team question in numbered parts instead of cutting it off, so acceptance tests can be reviewed and approved remotely.
- Browser checks run a page's submit handler when a test clicks a submit button, so pages built on forms no longer fail. Navigation and network access stay blocked.
- The comparison runner no longer marks every row as over budget because the pilot request has no cap.

### Removed

- The Ollama example adapter and the review benchmark's Ollama mode. Local models run on the built-in llama.cpp runtime.
- The DeepSeek-R1 7B and 32B catalog models, which newer Qwen and Gemma models replace. Downloaded weights stay on disk and no longer start automatically.
- The earlier development workflow and its options: `run --distributed`, `--interfaces`, `--resume`, `--audit-grid`, the Implementation binding, `THINGMOTE_VOTING_POLICY`, `THINGMOTE_IMPLEMENTATION_THINKING`, executable challenges and the Estuary and Orbit benchmarks. Recorded sessions remain readable and `audit` still verifies their ballots, decisions and files. An interrupted session of the earlier workflow cannot be resumed. Stop it and start a new session.

### Added

- **Roll back to a saved step.** On a stopped project, open a saved step in Team activity and choose **Roll back to this step**, or run `node thingmote.cjs rollback PROJECT EVENT`. That step becomes the latest one. Later steps, sessions, files and checkpoints are deleted, and **Resume activity** continues from it. See [Decisions and recovery](docs/decisions-and-recovery.md#roll-back-to-a-saved-step).
- [Four-way comparison kit](benchmarks/comparison/README.md) with two development tasks, aggregate Gemma baselines and a [Codex handoff](benchmarks/comparison/PROMPT.md) for GPT and Claude.
- [Independent repair investigation](docs/workflow.md#task-workflow) for new sessions. A failed repair stays in the history while the next developer works from the retained version. Older checkpoints keep their original repair sequence.
- An optional [live direct-review monitor](benchmarks/review/README.md#monitor-in-workspace) shows active requests, returned ballots and completed comparisons. It stays disabled unless you select a run label.
- **Roster proposals.** In Create team, **Ask the orchestrator** asks the orchestrator’s model for roles and counts that fit the team’s purpose. Nothing changes until you choose **Use suggested team**.
- **Token report.** Team activity and `node thingmote.cjs audit PROJECT_ID` show reported tokens by model and activity, including retries and calls without usage data.
- **Recovery** of a failed review in the same session, without repeating completed ballots.
- Optional Microsoft Teams self-chat with `THINGMOTE_TEAMS_<TEAM>_SELF=1`, and interactive Teams cards through a Power Automate workflow.
- An example [private Teams channel module](examples/teams-channel.cjs) for two-way chat, answers and approvals through Microsoft Graph, including tenants that block reading Teams chats. Load it with `THINGMOTE_CHANNEL_MODULES`.
- A documentation link check in the test suite.

## 0.1.0

First public release. The implementation review for this release is [archived](https://github.com/senqx/Thingmote/blob/c08f1a4af7329685e99e4e337c4875c0660f140b/docs/archive/implementation-review.md).
