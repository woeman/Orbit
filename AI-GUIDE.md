# AI guide: where to save your work

You are helping build ORBIT, a mobile cosmic-horror strategy game. Read [docs/LORE_BIBLE.md](docs/LORE_BIBLE.md) first; it is the source of truth. For art, read [docs/art/STYLE_GUIDE.md](docs/art/STYLE_GUIDE.md).

## Push your work, and never merge without Will's word

These apply every time, whether or not the prompt repeats them.

1. **Use your own branch, never `main`**, for example `grok/<short-name>` or `gemini/<short-name>`.
2. **Commit and push that branch to GitHub at every checkpoint**, and always before you stop or ask Will a question. Work that is only on the computer can't be checked.
3. **Confirm the push landed:** run `git ls-remote origin <your-branch>` and check that it shows the same commit as `git rev-parse HEAD`.
4. **Then tell Will** the branch name, what changed and what is left to do.
5. **Never merge into `main`, push to `main` or publish without Will's word.** If his prompt already gives it for a named branch, that counts, for that branch only.
6. **Never force-push**, and leave every other branch alone.
7. **If a push fails**, show Will the exact error. Don't say it is done.

## Rules for every AI

1. Work on your own branch, never on `main`: `gemini/<short-name>`, `chatgpt/<short-name>`, `grok/<short-name>`.
2. Save only to the paths below. Don't edit files outside your folder unless the prompt says to.
3. Open a pull request into `main` with a short description of what you added.
4. No cubes, voxels, blocky terrain or pixel textures in any art, 3D or mockup.
5. No real brands, people or existing game and film franchises.
6. Australian spelling in anything a player reads.

## Where things go

| What | Who | Path | Format |
|---|---|---|---|
| Design docs, audits, story arc options | Gemini | `docs/design/<topic>.md` | Markdown |
| Economy and balance tables | Gemini | `data/balance/<name>.json` plus `docs/design/balance-<name>.md` | JSON + Markdown |
| Custodian Events | Gemini (drafts), Grok (voice passes) | `data/events/events-<NNN>-<NNN>.json` plus `docs/design/events-<NNN>-<NNN>.md` | JSON + Markdown |
| Ship classes | Gemini | `data/ships/ships.json` | JSON |
| Parasite archetypes | Gemini | `data/parasites/parasites.json` | JSON |
| Custodian logs, ticker headlines, flavour text | Grok | `data/text/<name>.json` | JSON |
| Concept art | ChatGPT, Gemini | `docs/art/concepts/<name>.png` | PNG |
| UI mockups | Gemini (HTML), ChatGPT (images) | `docs/art/mockups/<name>.html` or `.png` | HTML or PNG |
| Browser prototypes | Gemini | `prototypes/<name>.html` | one self-contained HTML file |
| Unity code | Claude | `Assets/_Orbit/Scripts/...` | C# |

## JSON shapes

Field names match the ScriptableObjects in [docs/ORBIT_Technical_Architecture.md](docs/ORBIT_Technical_Architecture.md) section 3. For example, one event:

```json
{
  "id": "EVT_031",
  "title": "The Billboard Probe",
  "body": "A beverage heir wants to beam an advertisement at the Oort Cloud.",
  "trigger": { "minCycle": 3, "attention": [0, 60], "veil": [40, 100], "sector": "Earth-Moon" },
  "options": [
    { "label": "Sabotage the rocket on the pad", "effects": [{ "gauge": "VEIL", "delta": -3 }, { "gauge": "CAPITAL", "delta": -40 }], "followUp": "" },
    { "label": "Bribe the board", "effects": [{ "gauge": "CAPITAL", "delta": -120 }], "followUp": "" }
  ],
  "weight": 1
}
```

Gauges are `CAPITAL`, `MASS`, `ATT`, `VEIL` (and protocol meters `HUSH`, `ARK`, `MIMIC`).

## If you can't push to GitHub

Download the files and give them to Will, with the path each one should go to.
