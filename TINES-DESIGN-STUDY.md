# Tines design and motion study

Reviewed 14 December 2026. The reference study below informed the frontend implementation on 15 December 2026.

Implemented: rebuilt landing and How It Works pages; original SVG allocation and harvest artwork; an interactive proportional-allocation demo; animated partition groups; shared cream-and-green public and operational styling; refreshed navigation, branding, sign-in, cards, tables, and chart surfaces. New animation honors motion preferences and pauses when offscreen. The illustration uses labeled sample inputs and does not dispatch food or mutate backend records.

## Scope and evidence

Visually inspected the [homepage](https://www.tines.com/), [3B product](https://www.tines.com/3b/), [security solution](https://www.tines.com/solutions/security/), [Storyboard](https://www.tines.com/stories/storyboard/), and [pricing](https://www.tines.com/pricing/). Inspected the mobile navigation and opened a pricing FAQ. Read the [about](https://www.tines.com/about/), [customer](https://www.tines.com/customers/), and [examples](https://www.tines.com/3b/examples/) page content. This covers the main page families, not every URL or interaction.

Compared those observations with the running Anna Setu homepage at http://localhost:5175/ and its landing-page, slideshow, styling, dependencies, and API configuration. The API client defaults to http://localhost:8000/api/v1; backend health was not tested as part of this visual study.

## What creates the visual identity

The homepage pairs an off-white background with purple text and generous open space. The main headline uses a regular-weight sans serif rather than heavy display lettering. Supporting editorial passages use a serif. Small labels and buttons use a monospace face. Browser-computed fonts identify Roobert, Reckless, and Roobert Mono; the initial desktop headline measured 64px at weight 400, with section headings around 48–56px. These measurements describe the observed viewport, not fixed sizes at every breakpoint.

Fine colored outlines define cards. Green, orange, lavender, and other accents distinguish related sections without changing the overall visual language. Pastel testimonial panels break up the page. Filled and outlined pill buttons establish action priority.

Custom illustrations provide the memorable detail: a garden of linked retro monitors, flowers framing sections, a shield with floating shapes, and small animated objects around interface examples. The illustrations repeat a recognizable drawing style across pages.

The page sequence moves from a clear promise to product demonstration, capabilities, customer evidence, team-specific entry points, and a final call to action. Product imagery helps visitors understand the software before they read every feature description.

## How the motion works

| Layer | Evidence observed | Practical lesson |
|---|---|---|
| Ambient illustration | The security shield composition changed between captures, with floating outlined shapes and curved strands. Several illustrations render into canvas elements. | Keep a central subject legible while secondary objects move around it. |
| Product demonstration | Homepage playback has play/pause, a timeline, timestamps, and changing workspace scenes. | Use a controlled demonstration to show a process over time. |
| Continuous marquee | Company logos drift horizontally. A computed marquee animation on pricing had a 35.8-second duration. | Slow continuous movement creates atmosphere without demanding constant attention. |
| Buttons | Computed button text and surface transitions were approximately 0.1 seconds. | Feedback should feel quicker than decorative motion. |
| Navigation | Narrow navigation expands into a lavender panel with rounded rows and nested categories. Computed menu styles included a 0.4-second entrance and 0.2-second backdrop transitions. | Give menus a distinct, readable state and a clear close action. |
| Disclosure | Opening a pricing question revealed its answer inline. | Keep secondary detail available without making every page equally dense. |

These timings are sampled browser styles, not a complete animation specification. Canvas presence does not identify a particular animation library or prove 3D rendering. The observed movement also does not establish that every effect is driven by scroll position.

## Frontend evidence

Public script and stylesheet paths include `/_next/static/immutable/chunks/` and a Turbopack chunk, supporting a Next.js frontend. The site combines HTML interface content, SVG illustration assets, canvas artwork, and video. Namespaced class names are consistent with modular styling, but do not establish its entire styling pipeline.

GSAP, Framer Motion, Rive, Lottie, and Three.js were not confirmed as Tines dependencies. Recreating its behavior does not require assuming that it uses any of them.

## Direction for Anna Setu

Anna Setu already has an appropriate foundation: warm cream, green branding, fine borders, rounded controls, React, Tailwind, Framer Motion, and Three.js. Its partition slider and relief globe are especially useful starting points.

The strongest opportunity is a visual story about allocation. My proposed sequence is:

1. **Human need:** retain the humanitarian context and a short, readable promise.
2. **Available stock:** introduce a clearly labeled supply depot and food units.
3. **Partition:** show those units separating into possible ration groups.
4. **Allocation:** connect groups to relief centres and show demand coverage.
5. **Fairness:** compare allocation strategies using actual calculated results.
6. **Action:** lead into the existing Command Centre.

This could sit below the current photographic introduction or become a later hero direction. The existing introduction and platform section currently give visitors two large introductory blocks; a redesign should decide how those blocks support one continuous story.

| Existing area | Proposed adaptation |
|---|---|
| Relief globe | Animate meaningful depot-to-camp paths and let the selected centre control the highlighted route. |
| Four capability cards | Add restrained diagrams showing demand, optimization, packaging, and explanation. |
| Partition slider | Animate blocks regrouping when n changes while retaining exact partition values. |
| How It Works | Connect stock → demand → allocation → review with a progress line. |
| Impact section | Show verified outcomes or explicitly labeled demonstrations. |
| Command Centre | Use brief transitions to explain changing state and preserve rapid access to operational controls. |

Suggested starting timings for our implementation, rather than measurements of Tines: 120–180ms for control feedback, 450–650ms for section reveals, 70–100ms between related reveal items, and 6–10 seconds for gentle illustration loops. Use small movement distances and animate opacity and transforms where possible.

Keep green as the primary brand color. Develop original food, packaging, depot, route, and community illustrations using the same visual vocabulary throughout the app. Tie numerical animation to actual state. Preserve reduced-motion support, offer static artwork fallbacks, pause offscreen continuous rendering, and avoid placing several competing loops beside dense operational data.

## Suggested implementation scope

Start with the public landing page and How It Works. Build one complete allocation illustration and adapt the existing partition demo before extending motion across other pages. Existing React, CSS/SVG, and Framer Motion can handle most of this; use Three.js where a spatial view adds useful information. No framework migration is needed for this direction.
