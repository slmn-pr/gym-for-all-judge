# SVG-SKILLS

An AI agent skill for creating, animating, optimizing, and reviewing SVGs for the web.

## What It Does

This skill turns your AI agent into an SVG expert that can:

- **Create** icons, illustrations, loaders, and interactive graphics from scratch
- **Animate** using CSS, SMIL, or JavaScript — picking the right technique for the job
- **Optimize** bloated SVGs (e.g., Illustrator exports) by stripping unnecessary attributes, collapsing groups, and simplifying paths
- **Review** existing SVGs for accessibility, performance, and best practices
- **Output** in three formats: standalone `.svg`, inline SVG in `.html`, or React `.jsx` components

## What's Covered

The skill is built from hands-on SVG course material and covers:

- **Foundations** — viewBox coordinate system, the path model, seven primitive shapes
- **CSS Animations** — transitions, keyframes, timing functions, `transform-origin` gotchas, hardware acceleration
- **SMIL Animations** — `<animate>`, `<animateTransform>`, `<animateMotion>`, `<set>`, timing orchestration, React integration
- **Path Mastery** — all path commands (M/L/H/V/C/S/Q/T/A/Z), stroke drawing animations, motion along paths, path morphing
- **Advanced Effects** — gradients, masks, filters, the blob effect, spring physics, `requestAnimationFrame` loops
- **Accessibility** — `<title>`, `<desc>`, `role="img"`, `aria-labelledby`, `prefers-reduced-motion`
- **Performance** — composite-only animations, avoiding layout thrashing, GPU-friendly transforms

## File Structure

```
├── SKILL.md                              # Main skill file (~585 lines)
├── references/
│   ├── css-animations.md                 # CSS transitions, keyframes, sequencing
│   ├── smil-animations.md                # SMIL elements, timing, orchestration
│   ├── paths-and-path-animations.md      # Path commands, drawing, morphing, motion
│   └── advanced-effects.md               # Gradients, masks, filters, JS animation
└── svg-web.skill                         # Packaged skill file (ready to install)
```

`SKILL.md` contains everything needed for most tasks. The reference files are loaded on demand when a task requires deeper technique knowledge.

## Installation

```bash
npx skills add willyanfx/SVG-SKILLS
```

Learn more about skills at [skills.sh](https://skills.sh/).

## Key Design Decisions

**Progressive disclosure** — the main file covers essentials concisely; deep-dive references are only loaded when the task demands it. This keeps context usage efficient.

**Technique selection, not technique preference** — the skill doesn't default to one animation approach. It picks CSS, SMIL, or JS based on what the animation actually requires (e.g., SMIL for path morphing, CSS for hover effects, JS for spring physics).

**SMIL is not deprecated** — Chrome reversed that decision in 2016. The skill treats SMIL as a first-class citizen for animating SVG-specific attributes that CSS cannot reach.

## Benchmark Results

Tested against 4 eval cases (loading spinner, hamburger menu, interactive heart, SVG optimization):

- **96.4% pass rate** with skill vs 91.4% baseline
- Biggest gains in accessibility compliance and technique selection
