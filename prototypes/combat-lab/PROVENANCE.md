# Sources and separation

Read before implementation on 21 December 2026, Australia/Sydney:

- Current working log: https://docs.google.com/document/d/11GxE3plO44d3gsSx3JySTHV1WqbIWqRbNgZSJvcExas/edit . Read through the connected Google Docs tool. It supplies the vault/Flux, auto-chess and spherical-positioning direction. Its “no synergies as such” discussion and later prototype role-count examples are not reconciled into new canon here: the lab deliberately omits role-count bonuses to isolate physical positioning.
- Integrated main: `e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec`. Read AI-GUIDE.md, LORE_BIBLE.md, STYLE_GUIDE.md and BattleTypes.cs/BattleSim.cs. This baseline has three C# decks. Its real-time paused commands and fixed-point engine are not this JS laboratory.
- Claude's separate `claude/pole-cells` branch: `5f20319f301b4255308f1ba52de96b2f673de715`; BattleTypes.cs adds Far and pole stations. It was checked separately, not labelled integrated into main.
- PR #11: https://github.com/woeman/Orbit/pull/11 . Merged documentation/mockup, not a combat-code merge or blanket approval of every grid decision.
- Pinned Polar Silence browser source: `ea46f05043564a3d06f876d936acb333dc7974d5`, `prototypes/polar-combat/index.html` and `src/sim.js`. Four radii 16/24/34/48, three scouts, sampled routes that climb to Far. Read through GitHub. The hosted reference was not executed here.
- Separate Polar Unity review branch: `chatgpt/polar-combat-review`, head `230ee630742ba5d319fc8fc6cc52b251fc874c7a`; inspected BattleTypes.cs. Its two-scout encounter and Unity behaviour are not represented by this new six-against-six engine. No Unity runtime verification.

Repository: https://github.com/woeman/Orbit
Reference preview: https://raw.githack.com/woeman/Orbit/ea46f05043564a3d06f876d936acb333dc7974d5/prototypes/polar-combat/index.html

New code is confined to `prototypes/combat-lab/` on `chatgpt/orbit-combat-lab`, branched from the pinned main baseline. It does not edit existing prototypes, Assets, canonical docs or active Claude branches. No dependency on original art/font files and no imported font files. No publishing, merging or sharing-permission changes beyond the requested review-branch work and private Drive materials.

Art is original procedural Canvas hardware and ice: a functional uncrewed industrial scaffold, not finished photographic art. Both teams use the same hull catalogue and combat algorithm; hostile silhouettes differ visually, not through hidden stat privileges. There is no Cosmic Attention meter or hidden canonical attention value in this experiment.
