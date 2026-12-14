# ANNA-SETU Video Design System

Version: 1.0  
Purpose: a reusable visual and motion specification for product launch videos, explainers, feature films, and short social cuts that should feel like the ANNA-SETU website.

This system translates the current Anna Setu frontend into a video language. It keeps the product warm, human, mathematical, and operational. The visual reference is the application itself: cream workspace surfaces, forest-green brand color, fine borders, rounded controls, editorial serif emphasis, monospace labels, and diagrams that explain allocation without inventing live results.

## Product idea

ANNA-SETU helps relief teams understand need, manage resources, prepare feasible ration kits, allocate food fairly, redistribute surplus, test emergencies, measure impact, explain decisions, and export an audit trail.

Use this narrative spine when the video explains the product:

`need → stock → kit → allocation → redistribution → simulation → impact → explanation → audit`

The product promise is:

> Mathematical intelligence. Human impact.

The humanitarian framing line is:

> When food is limited, fairness shouldn’t be.

Keep feature claims grounded in the application. Label conceptual examples as `ILLUSTRATIVE FEATURE EXPLANATION` or `DEVELOPMENT DEMO`.

## Brand palette

Use cream as the default canvas. Use forest as a full chapter background only when it improves rhythm or creates a strong contrast break. Green is the action and data accent; it should not flood every surface.

| Token | Hex | Use |
|---|---|---|
| `ground.cream` | `#F6F3EC` | Main background and light chapter canvas |
| `surface.paper` | `#FBF9F3` | Cards, paper panels, diagram interiors |
| `ink.forest` | `#183F34` | Main text, dark chapter background |
| `brand.green` | `#0C7A58` | Logo, active state, routes, primary action |
| `brand.greenHover` | `#096348` | Hover or pressed state |
| `sage` | `#DFEBCF` | Positive card, available stock, supported state |
| `peach` | `#F5DBC5` | Need, warning, demand, human context |
| `yellow` | `#EFE6AD` | Attention, priority, selected calculation |
| `blueWash` | `#DCE8E9` | Secondary analytical state |
| `text.secondary` | `#53665B` | Supporting copy and captions on cream |
| `text.muted` | `#6A776A` | Metadata only; never use for key copy |
| `border` | `#CCD7C7` | Fine card outlines and separators |
| `divider` | `#E6ECE6` | Quiet rules and table dividers |
| `success` | `#168653` | Verified, delivered, complete |
| `warning` | `#A96808` | Expiry, attention, incomplete |
| `critical` | `#C43D43` | Shortage or emergency alert |
| `info` | `#2563A6` | Neutral informational state |

Dark chapters use `#183F34` as the background, `#F6F3EC` as primary text, `#C9D8CB` as secondary text, and `#DFEBCF` for the light action accent. Do not use pure black or pure white as the visual identity.

### Color rules

- Keep one dominant accent per scene: green for action, peach for need, yellow for priority, sage for available stock.
- Use outlines before shadows. A card may have a 1–2px border and a very soft shadow; never make it look like a floating dashboard template.
- Pair every color with a text or label. Color alone must not communicate meaning.
- On cream, use forest or green for readable text. On forest, use cream or sage.
- Use red only for a clearly named shortage or emergency state.

## Typography

The website combines a practical sans, an editorial serif, and a technical mono. Video uses the same hierarchy.

| Role | Font | Weight | Reference size at 1920×1080 |
|---|---|---:|---:|
| Display headline | Inter | 400 | 78–112px |
| Editorial emphasis | Fraunces | 400 italic | 78–112px |
| Body explanation | Inter | 400/500 | 30–36px |
| Card title | Inter | 500/600 | 32–54px |
| Small label | JetBrains Mono | 400 | 24–29px |
| Metadata/footer | JetBrains Mono | 400 | 26–28px |

Use sentence case. Headlines are short and calm. Avoid all-caps paragraphs. Mono is for labels, chapter numbers, status, dates, and process steps—not for the main message.

Recommended type rhythm:

```text
KICKER / MONO / 28px / tracking 1px
Headline / Inter 400 / 86px / line-height 1.12
Explanation / Inter 400 / 34px / line-height 1.4
Feature label / Inter 500 / 31–33px
```

Keep the headline inside a 160px left margin and a 160px right margin. Never compress a sentence until it becomes difficult to read.

## Logo and illustration

Use the original ANNA-SETU arch-and-sprout mark from the product. The mark may appear as:

- a 42–48px header lockup;
- a 90–120px end-card lockup;
- a large outlined mark inside a quiet halo for the final frame.

Do not redraw the logo, add gradients to it, or replace it with a generic food icon.

Illustration vocabulary:

- rounded ration parcels with a visible center band;
- fine route lines with rounded ends;
- three to five node diagrams;
- outlined rings and progress bars;
- soft paper cards with pastel fills;
- botanical or sprout details used as quiet corner decoration.

Illustrations should explain a relationship. A parcel moves from surplus to shortage; a line branches from supply to centres; blocks regroup into a feasible kit. Avoid decorative particles, random confetti, fake 3D dashboards, or unexplained neon effects.

## Composition and safe areas

Default output is landscape 1920×1080 at 30fps.

- Action-safe margin: 160px left/right, 90px top/bottom.
- Title-safe margin: 160px left/right, 130px top/bottom.
- Header: logo at x=160, y=54; chapter counter at right x=1760, y=64.
- Kicker: x=160, y≈150.
- Headline: x≈156, y≈205.
- Explanation: x≈162, y≈322.
- Diagram stage: x=160, y≈450, width=1600, height≈475.
- Footer: x=160, baseline≈1018.

For vertical or square edits, preserve the hierarchy and crop the diagram stage; do not shrink every line until it is unreadable. Keep the product mark and the main sentence inside the title-safe area.

## Scene grammar

Every chapter has five layers:

1. Ground: cream or forest.
2. Brand: logo and chapter number.
3. Kicker: feature name in mono.
4. Message: one headline and one explanatory sentence.
5. Demonstration: one diagram, transition, or purposeful object movement.

Recommended chapter template:

```text
ANNA-SETU                                      04 / 12
RESOURCE INVENTORY
Use the right stock first.
Track food, expiry dates and nutrition.

[diagram: expiry queue / parcel / meter / route]

TEAM INFINOVA · ILLUSTRATIVE FEATURE EXPLANATION
```

Use one primary idea per chapter. If a feature has multiple controls, animate the relationship between them instead of listing every control.

## Motion language

Motion should feel deliberate and useful. The website is warm and editorial; the video should never feel like a generic SaaS template.

### Timing

- Control feedback: 120–180ms.
- Text or card entrance: 420–650ms.
- Related-item stagger: 70–110ms.
- Diagram route draw: 650–1100ms.
- Large object move: 900–1400ms.
- Chapter transition: 250–420ms.
- Gentle ambient loop: 6–10s, only when the scene is otherwise still.
- Hold explanatory copy for at least 0.5s plus 0.3s per word; a final line holds at least 2s.

### Easing

- Arrival: `expo.out` or `power4.out`.
- Camera or color change: `power2.inOut`.
- Exit: `power3.in`, 40–50% shorter than the entrance.
- Progress and route drawing: `linear` only when constant speed is meaningful.
- Avoid bouncing UI, repeated breathing on headlines, and the same fade-up entrance in every chapter.

### Preferred transitions

- Object carry: a parcel or selected node travels into the next chapter.
- Route reveal: a line draws from the current feature into the next one.
- Color flood: cream shifts to forest while the focal object stays stable.
- Morph: a card widens into the next concept.
- Blur swap: outgoing diagram softens while the next diagram sharpens.
- Whip or dip cut: use sparingly at a meaningful action.

Use a hard cut only when the motion has a visible cause. Do not crossfade unrelated screens.

## Feature-to-motion mapping

| Feature | What the video should explain | Motion metaphor |
|---|---|---|
| Command Centre | One operational overview of supply, demand, alerts, and fairness | Streams converge into one overview node |
| Relief Pulse | Redistribution intelligence and approved transfers | Parcel travels surplus → shortage through Proposed → Approved → Delivered |
| Relief Centres | Hubs, priority weights, and shortage alerts | Centre nodes sort by urgency |
| Family Demands | Household needs and vulnerable members | Demand groups grow into a prioritized queue |
| Resource Inventory | Reserves, shelf life, and available stock | First-expiring parcel moves to the front |
| Mathematical Lab | Partitions, Hardy–Ramanujan estimates, congruences | One weight splits into multiple valid kits |
| Allocation Engine | Constraints, strategies, FEFO, and nutrition | Six connected steps produce comparable shares |
| Emergency Simulator | Supply shocks and demand surges | Sliders move; coverage bars respond |
| Impact Analytics | Fairness, coverage, vulnerability, and historical trends | Ring fills and a trend line draws |
| AI Decision Assistant | Explanations grounded in verified records | Question connects to evidence; never fake a live answer |
| Reports | Downloadable Markdown/JSON/CSV and print/PDF | One decision branches into export formats |
| Settings | Defaults, theme, and accessibility preferences | Toggle changes a preference state |

## Audio

Narration is optional and off by default. The preferred ANNA-SETU product film uses a warm, restrained music bed and sparse short accents.

- Music target: 18–24% volume, gentle fade-in, 1.0–1.2s fade-out.
- SFX target: 15–25% volume; use a soft reveal or click at a meaningful action.
- Strong cue moments: solver inputs lock; transfer parcel begins; final mark lands.
- Never use a constant click on every word or an aggressive riser under humanitarian copy.
- Audio-reactive behavior may modulate a halo or tiny accent dot. It must never create a waveform, equalizer, strobe, or generic particle field.

## Data and truth rules

- Use actual feature names and actual capabilities from the application.
- Use labeled development values or conceptual examples in shareable video.
- Do not show database rows, personal information, credentials, or successful backend operations unless explicitly approved and safe to share.
- Do not imply that a conceptual animation is a live allocation dispatch.
- Show FEFO and nutritional optimization as capabilities; use “illustrative” when the diagram is not a real solver result.
- AI visuals must say “verified records” or “explanation” rather than inventing a response.

## Accessibility and rendering

- Maintain readable contrast: target WCAG AA for visible text.
- Never rely on color alone; add labels, arrows, or status text.
- Keep explanatory copy static after it lands.
- Honor reduced-motion preferences in any website implementation.
- Pause continuous loops when offscreen.
- Use local fonts, local media, deterministic timelines, and no network fetches during render.
- Validate 1920×1080, 30fps, exact duration, audio presence, and frame zero poster.

## Reusable prompt

```text
Create a polished ANNA-SETU product-launch explainer in the attached theme.
Use cream #F6F3EC, forest #183F34, green #0C7A58, sage #DFEBCF,
peach #F5DBC5 and yellow #EFE6AD. Use Inter for headlines, Fraunces italic
for one editorial emphasis, and JetBrains Mono for labels. Explain each feature
with a purposeful diagram or object transformation, not a screenshot tour.
Follow need → stock → kit → allocation → redistribution → simulation → impact
→ explanation → audit. Keep copy short, readable, and grounded in ANNA-SETU.
Use fine borders, rounded pastel cards, route lines, ration parcels, quiet
editorial motion, sparse music/SFX, no narration unless requested, no invented
metrics, and no backend or database mutation.
```

