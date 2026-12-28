# Ember Tiles comparison guide

[Benchmarks](../../README.md#benchmarks) · [CLI](../../docs/cli.md) · [Formats](../../docs/formats.md) · [Model bridge](../../docs/models.md)

Measure how a team builds and corrects one game, using the [project](project.json), [seven briefs](team.json), the [acceptance tests](tests.json) that every condition receives, and [ten private browser checks](score.cjs) that the team never sees. The orchestrator is separate. Supplying the same acceptance tests to every condition fixes the page interface, so the scorer can drive any version through `window.thingmote`, and the user approval step is skipped.

## Prepare a clean installation

Use a dedicated checkout for each condition. Pin the same commit on all of them. Install Git, Node.js 24, Firefox, Chrome or Edge, and the authenticated Codex and Claude Code CLIs. In PowerShell 7, use the following commands. Run each terminal from the same checkout.

```powershell
git clone https://github.com/senqx/Thingmote.git Thingmote-mixed
cd Thingmote-mixed
git rev-parse HEAD
node --version
codex --version
claude --version
npm ci --ignore-scripts
node thingmote.cjs doctor
```

Check the browser path. Set `THINGMOTE_BROWSER` to the full executable path in the server and scoring terminals if detection fails. The bridge invokes native executables directly. On Windows check `Get-Command codex,claude -All` if you have only shell wrappers. Confirm model access in each provider first. Use approved accounts and data. The bridge sends prompts and project content to providers. Calls can incur charges.

## Connect without starting development

1. In terminal A, substitute exact model IDs available to your accounts. Leave this process running. The sample adapter requests low effort.

```powershell
$env:THINGMOTE_CODEX_MODEL = 'GPT_MODEL_ID'
$env:THINGMOTE_CLAUDE_MODEL = 'CLAUDE_MODEL_ID'
node thingmote.cjs bridge examples/cli-adapter.cjs 11888
```

2. In terminal B, register the bridge, set the default and host the workspace. Listing configured IDs does not verify inference access.

```powershell
node thingmote.cjs add cli http://127.0.0.1:11888/v1
node thingmote.cjs models
node thingmote.cjs bind cli GPT_MODEL_ID
$env:THINGMOTE_MODEL_SLOTS = '2'
node thingmote.cjs serve
```

3. In terminal C, create the roster, the project and its acceptance tests. Use the returned team and project IDs if they differ. For a mixed team, give three seats the Claude model. For the GPT-only team omit the foreach line.

```powershell
node thingmote.cjs team-new benchmarks/ember/team.json
$t = 0
foreach ($seat in 'A02','A04','A06') { node thingmote.cjs bind cli CLAUDE_MODEL_ID $t $seat }
node thingmote.cjs agents $t
$p = Get-Content -Raw benchmarks/ember/project.json | ConvertFrom-Json
node thingmote.cjs project-new $t $p.name $p.brief $p.criteria
node thingmote.cjs projects
$id = 1
node thingmote.cjs tests $id benchmarks/ember/tests.json
```

Check the bindings, the project ID and the acceptance tests. **Stop here until ready to spend inference time.**

## Start and monitor

Open [Thingmote](http://127.0.0.1:4317) and use Workspace or Tasks. Record the start time. Keep both servers running.

```powershell
node thingmote.cjs run $id
node thingmote.cjs watch $id
```

Record questions and time waiting separately. A blocked run is a result. Do not silently supply fixes or reveal scores. If interrupted, consult [recovery](../../docs/decisions-and-recovery.md).

## Score privately after the session

Use the actual session directory. For a first session it is usually 1. Score every version, even a declined one. Keep exports outside the repository. Use a different output directory per trial.

```powershell
$out = New-Item -ItemType Directory ../mixed-results
node thingmote.cjs audit $id > "$out/audit.txt"
node thingmote.cjs disputes $id --json > "$out/disputes.json"
node thingmote.cjs status $id --json > "$out/status.json"
node thingmote.cjs export $id "$out/activity.thingmote.json"
$files = Get-ChildItem "data/projects/$id/artifacts/1/v*.html" | Sort-Object { [int]$_.BaseName.Substring(1) }
node benchmarks/ember/score.cjs @($files.FullName) > "$out/scores.json"
Get-Content -Raw "$out/scores.json" | ConvertFrom-Json | Format-Table file,passed,total
```

The scorer accepts any standalone HTML path. Its checks load a board through `window.thingmote.load` and read `window.thingmote.state()`, `#message`, `#new` and `#theme` as [tests.json](tests.json) defines them. A version that does not implement that interface fails the affected checks. Inspect each failure before comparing results.

## Compare

- Solo GPT uses the same brief and acceptance tests in an isolated directory with no scorer access, one first version and at most two corrections. Match the testing tools and total time or token budget. Save each HTML version. A GPT-only team is a separate condition.
- Repeat with GPT-only and mixed teams on the same commit. For attribution, keep every setting except the model assignment fixed. Record provider versions, effort, slots, wall time, active time, tokens by activity, decisions, revotes, disputes, questions, delivery status and cost.
- Compare the ten outcomes by name. Count newly passing checks and previously passing checks lost at each version. Report the first, best, last and approved scores separately. An unapproved version is not a delivery. Repeat trials and add unseen tasks before drawing conclusions about accuracy.
- Keep the raw activity export private. Stop both servers with Ctrl+C after saving the results.

## Local hardware planning

Use these estimates for one text model, one active request and a modest context (start around 8K tokens). Reserve space for the OS, browser, runtime, KV cache and temporary buffers. Increase context to fit the actual prompts before comparing models. The RAM tiers are conservative starting points for CPU inference without swapping. A discrete GPU can change the cutoff. File sizes are approximate decimal GB for the linked quantizations. Check the combined size of every shard before downloading.

| Host RAM | Candidate | Weights | Suggested experiment |
| --- | --- | ---: | --- |
| 32 GB | [Gemma 4 26B A4B](https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF) UD-Q4_K_XL | 16.9 GB | Test review throughput |
| 32 GB | [Qwen3.8 27B](https://huggingface.co/ggml-org/Qwen3.8-27B-GGUF) Q4_K_M | 19 GB | First coding candidate |
| 32 GB | [Gemma 4 31B](https://huggingface.co/unsloth/gemma-4-31B-it-GGUF) Q4_K_M | 19.1 GB | Compare an independent author |
| 64 GB | [Qwen3-Coder-Next](https://huggingface.co/unsloth/Qwen3-Coder-Next-GGUF) UD-Q4_K_XL | 49.3 GB | Larger coding specialist with limited headroom |
| 96 GB or more | [GLM-4.5-Air](https://huggingface.co/unsloth/GLM-4.5-Air-GGUF) Q4_K_M | 69.4 GB | Beyond the 64 GB CPU-only budget |

Seven agents can share one server and one copy of the weights. Each active request needs its own context. Two different resident models need room for both sets of weights and caches. Integrated graphics share system memory. With a discrete GPU, leave VRAM for the display and cache. Use partial offload if necessary. Measure peak RAM, VRAM, prompt speed, generation speed, response latency and successful checks per hour before increasing parallelism. These are planning estimates. No throughput or accuracy is guaranteed.
