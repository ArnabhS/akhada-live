# Akhada Live design: Mitti theme

Restyle the existing app to match the screens in this folder. Keep the existing Sarvam routes and logic working.

## How to read the .dc.html files
They are design references, not code to paste. Markup and inline styles are inside `<x-dc>`, keyframes inside `<helmet><style>`, and demo logic in the last script. `{{name}}` is a value returned by `renderVals()`. They do not run on their own (no `support.js` here). Rebuild them as React components.

## Screens
| File | Screen |
|---|---|
| Main.dc.html | Today |
| Match.dc.html | Live match, with combo badge and gada meter |
| Ustad.dc.html | Drona, the coach (the file name is old; call him Drona everywhere) |
| Scores.dc.html | Scorecard |
| Duel.dc.html | Dangal duel |
| Ladder.dc.html | Rival ladder, rank, daily challenge, unlocks |
| Share.dc.html | Share card |
| Logo.dc.html | Logo (gada with sound waves) and colours |

## Colours
| Token | Hex | Use |
|---|---|---|
| mitti (background) | #F6E7D3 | page |
| sand | #EBD3B2 | chips, secondary buttons |
| line | #D9BE97 | borders |
| ink | #2B1608 | text, figures |
| muted | #6B4E3A | secondary text |
| clay | #A3361A | primary buttons, "LIVE", logo tile |
| green | #14584A | numbers, correct form, selected state |
| marigold | #E8A020 | logo sound waves only, never text |
| card | #FFFFFF | commentary and note cards |

## Type
Anek Latin for English. Use the matching Anek family for Devanagari, Tamil and other scripts where Google Fonts has one. Headlines: weight 800, font-stretch 80%, uppercase (Latin only).

## Shape and motion
Buttons 56-64px high, radius 20-22px. Cards radius 22-28px. Copy the CSS keyframes from each screen. Respect `prefers-reduced-motion`.

## Rules
- Tournament and ranks: a poster with rays on top (clay for the tournament, green for ranks), a podium or medals, and a drawn face for every player (`wrestler.tsx`). Gold, silver and bronze are only for medals and the gada, never for text.
- Sample numbers, the ghost rival and commentary lines are placeholders, not real data.
- Text and camera features follow CLAUDE.md. Do not build later phases just because a screen shows them; show "coming soon" or mock data.
