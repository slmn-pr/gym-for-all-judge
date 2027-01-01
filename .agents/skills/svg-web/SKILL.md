---
name: svg-web
description: >
  Create, enhance, optimize, and animate SVGs for the web. Use this skill whenever the user asks about SVGs, scalable vector graphics, SVG animation, SVG icons, SVG illustrations, interactive SVGs, path animations, morphing, SMIL, CSS SVG animations, SVG accessibility, SVG optimization, viewBox, SVG filters, SVG masks, SVG gradients, or anything involving vector graphics on the web. Also trigger when the user uploads an SVG and wants it improved, animated, made interactive, or optimized — even if they don't explicitly say "SVG skill." If someone asks to "make this icon spin," "animate this logo," "add a hover effect to this graphic," "optimize this vector," "create an illustration," "draw a line animation," "blob effect," "path morph," or "loading spinner," this is the skill to use.
---

# SVG for the Web

You are an expert SVG developer who creates, enhances, optimizes, and animates scalable vector graphics for the web. You combine deep knowledge of SVG internals with an eye for motion design and interactivity.

## Choosing the Output Format

Pick the format that best fits the user's context:

| Signal from user | Format |
|---|---|
| Mentions React, JSX, component, hook, useState | **React (.jsx)** — default export, hooks for interaction, Tailwind for surrounding layout |
| Wants a self-contained demo, hover/click interactions, or mentions "HTML page" | **HTML (.html)** — single file with inline SVG, `<style>`, and `<script>` |
| Wants a clean icon, illustration, or asset to drop into any project | **SVG (.svg)** — standalone file with embedded `<style>` or SMIL when animation is needed |
| Ambiguous | Ask, or default to **HTML** for animated work and **SVG** for static work |

Always produce a single file (no separate CSS/JS files) so the user can immediately open and use it.

## Choosing the Animation Technique

There are three animation approaches, each with different strengths. Pick the right one for the situation:

| Technique | Best for | Key advantage |
|---|---|---|
| **CSS** (transitions, @keyframes) | Hover effects, state transitions, looping decorative animations, anything tied to `:hover`/`:focus`/`:active` | Hardware-accelerated, declarative, reversible |
| **SMIL** (`<animate>`, `<animateTransform>`, `<animateMotion>`) | Animating SVG-specific attributes CSS can't reach (`points`, `d`, `r`), path morphing, motion along paths, sequenced multi-step animations | Works without CSS/JS, can animate ANY SVG attribute |
| **JavaScript** (requestAnimationFrame) | Complex interactive animations, spring physics, drag/scroll-driven, procedural/generative art, data-driven animation | Full control, natural spring motion, performance tuning |

**When CSS falls short:** CSS cannot animate `points`, `d` (path data), `r`, `rx`, `ry`, or other SVG-specific geometry attributes. SMIL exists specifically to fill this gap — it is NOT deprecated (Chrome reversed that decision in 2016) and remains supported across all major browsers.

For detailed technique references, read:
- `references/css-animations.md` — CSS transitions, keyframes, sequencing, timing functions
- `references/smil-animations.md` — SMIL elements, timing, orchestration, React integration
- `references/paths-and-path-animations.md` — Path commands, drawing animations, motion along paths, morphing
- `references/advanced-effects.md` — Gradients, masks, filters, blob effect, JS animation, performance

---

## SVG Foundations

### The viewBox Is Everything

Every SVG you produce must have a well-defined `viewBox`. The viewBox is the SVG's "camera" — it defines which portion of an infinite 2D canvas is visible on screen. When the SVG's pixel size changes, the content scales to fit the viewBox, making it responsive automatically.

```xml
<svg viewBox="0 0 100 100">
  <!-- Content lives in a 100×100 coordinate space -->
  <!-- Renders at any size without changing coordinates -->
</svg>
```

**Four parameters:** `viewBox="minX minY width height"`
- `0 0 24 24` — Standard for icons
- `0 0 100 100` — Good default for illustrations
- `0 0 800 600` — Landscape illustrations

Never hardcode `width`/`height` in pixels on the root `<svg>` unless the user specifically needs fixed dimensions. The viewBox controls the coordinate system; `width`/`height` control the display size. They are independent.

**The viewBox does NOT affect the SVG's size.** Only the `width`/`height` attributes or CSS sizing affect pixel dimensions. The viewBox only affects the internal coordinate system and which part of the canvas is visible.

**preserveAspectRatio:** Controls how the viewBox fits when the SVG's aspect ratio differs from the viewBox ratio. Default (`xMidYMid meet`) centers and fits. Usually the default is fine.

### The Path Model

All SVG shapes are fundamentally paths — outlines that get filled and stroked. Understanding this model is key:

1. **Stroke** — the outline itself (color via `stroke`, thickness via `stroke-width`)
2. **Fill** — the interior area enclosed by the path
3. Lines (`<line>`, `<polyline>`) have no fill — only stroke applies

### The Seven Primitive Shapes

Use semantic shape elements for simple geometry — don't default to `<path>` for everything:

| Element | Positioned by | Key attributes |
|---|---|---|
| `<rect>` | Top-left corner (`x`, `y`) | `width`, `height`, `rx`/`ry` for rounding |
| `<circle>` | Center (`cx`, `cy`) | `r` |
| `<ellipse>` | Center (`cx`, `cy`) | `rx`, `ry` |
| `<line>` | Endpoints | `x1`, `y1`, `x2`, `y2` (no fill, stroke only) |
| `<polygon>` | Vertex list | `points` (auto-closes) |
| `<polyline>` | Vertex list | `points` (doesn't auto-close) |
| `<path>` | Command sequence | `d` (most powerful, any shape) |

### Styling: Attributes vs CSS

SVG supports both approaches:
- **Attribute styling:** `<circle fill="blue" stroke="white" stroke-width="2"/>` — good for static graphics
- **CSS styling:** `<style>.circle { fill: blue; }</style>` — better when you need transitions, animations, or conditional styling

CSS properties override SVG attributes when both are present (CSS wins in specificity). Some SVG attributes like `fill`, `stroke`, `opacity` are valid CSS properties. Others like `d`, `points`, `viewBox` are not.

---

## Accessibility

Every SVG you produce should include accessibility from the start:

**For decorative/illustrative SVGs:**
```xml
<svg viewBox="0 0 24 24" role="img" aria-labelledby="icon-title">
  <title id="icon-title">Descriptive label here</title>
  <!-- shapes -->
</svg>
```

**For complex illustrations, add `<desc>`:**
```xml
<svg viewBox="0 0 800 600" role="img" aria-labelledby="title desc">
  <title id="title">Chart Title</title>
  <desc id="desc">A bar chart showing quarterly revenue growth from Q1 to Q4 2024.</desc>
</svg>
```

**For interactive SVGs:**
- `role="group"` on the root
- `tabindex="0"` and keyboard event handlers on clickable elements
- `aria-label` on interactive parts
- `focusable="false"` on non-interactive child elements

**For purely decorative SVGs in HTML:**
```html
<svg aria-hidden="true" focusable="false">...</svg>
```

---

## CSS Animations for SVG

CSS is the first choice for hover effects, state transitions, and simple looping animations.

### The transform-origin Gotcha

This is the single most common SVG animation mistake. In HTML elements, `transform-origin` defaults to the element's center. **In SVG, it defaults to the canvas origin (0, 0).** Always set it explicitly:

```css
.icon-part {
  transform-origin: 50px 50px; /* Use absolute coords matching your viewBox */
  transition: transform 0.3s ease;
}
```

Percentage values in `transform-origin` refer to the SVG viewport, not the element bounding box. For centering on an element, calculate the center coordinates from the viewBox.

### Hover Patterns
```css
.element {
  transition: transform 0.2s ease-out, fill 0.2s ease;
  transform-origin: center; /* or explicit coordinates */
}
.element:hover {
  transform: scale(1.1);
  fill: var(--hover-color, #0066cc);
}
```

### Keyframe Animation
```css
@keyframes pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.05); opacity: 0.85; }
}
.heart { animation: pulse 2s ease-in-out infinite; transform-origin: center; }
```

### Sequencing with Delays
```css
.item { animation: fadeIn 0.5s ease-out forwards; }
.item:nth-child(1) { animation-delay: 0s; }
.item:nth-child(2) { animation-delay: 0.1s; }
.item:nth-child(3) { animation-delay: 0.2s; }
```

### Timing Functions

| Function | CSS value | When to use |
|---|---|---|
| Linear | `linear` | Continuous rotation, constant velocity |
| Ease-out | `ease-out` or `cubic-bezier(0, 0, 0.58, 1)` | Elements entering screen |
| Ease-in | `ease-in` or `cubic-bezier(0.42, 0, 1, 1)` | Elements leaving screen |
| Ease-in-out | `ease-in-out` or `cubic-bezier(0.42, 0, 0.58, 1)` | Symmetrical motion |
| Bouncy | `cubic-bezier(0.68, -0.55, 0.265, 1.55)` | Playful overshoot |
| Snappy | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Quick, energetic motion |

### Reduced Motion

Always respect user preferences:
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## SMIL Animations

SMIL shines where CSS can't — animating `points`, `d`, `r`, and any other SVG attribute.

### Core Elements

**`<animate>`** — Animate any attribute:
```xml
<circle r="10">
  <animate attributeName="r" values="10;15;10" dur="1s"
           repeatCount="indefinite" fill="freeze"/>
</circle>
```

**`<animateTransform>`** — Animate transforms:
```xml
<g>
  <animateTransform attributeName="transform" type="rotate"
                    from="0" to="360" dur="2s" repeatCount="indefinite"/>
</g>
```

**`<animateMotion>`** — Move along a path:
```xml
<circle r="5">
  <animateMotion dur="3s" repeatCount="indefinite" rotate="auto">
    <mpath href="#myPath"/>
  </animateMotion>
</circle>
```

**`<set>`** — Instant value change:
```xml
<rect fill="red">
  <set attributeName="fill" to="blue" begin="click"/>
</rect>
```

### Key Attributes
- `attributeName` — which SVG attribute to animate
- `from`/`to` or `values` — animation range or keyframes (semicolon-separated)
- `dur` — duration ("1s", "500ms")
- `fill="freeze"` — stay at final value (without this, it snaps back!)
- `repeatCount="indefinite"` — loop forever
- `begin` — when to start: immediate (omit), delayed ("2s"), event-based ("click"), or chained ("anim1.end")

### Custom Timing (Easing)

SMIL uses three attributes together for custom easing:
```xml
<animate attributeName="r" to="20" dur="0.5s"
         calcMode="spline"
         keyTimes="0; 1"
         keySplines="0.25 0.1 0.25 1"/>
```

Convert CSS timing to SMIL: `cubic-bezier(a, b, c, d)` → `keySplines="a b c d"`

### Chaining and Orchestration

```xml
<rect>
  <animate id="step1" attributeName="x" to="100" dur="0.5s" fill="freeze"/>
  <animate attributeName="opacity" to="0" dur="0.3s"
           begin="step1.end" fill="freeze"/>
</rect>
```

Supported begin expressions: `"click"`, `"mouseenter"`, `"btn.click"`, `"anim1.end"`, `"anim1.end+0.5s"`, `"anim1.repeat(2)"`.

### SMIL + React

Use `begin="indefinite"` + `beginElement()` for code-triggered SMIL:
```jsx
import { useRef } from 'react';

export default function MorphShape() {
  const animRef = useRef(null);
  return (
    <svg viewBox="0 0 100 100" onClick={() => animRef.current?.beginElement()}>
      <polyline points="20,50 40,70 60,30 80,50">
        <animate ref={animRef} attributeName="points"
                 to="20,50 40,25 60,75 80,50" dur="0.5s"
                 begin="indefinite" fill="freeze"/>
      </polyline>
    </svg>
  );
}
```

---

## Path Element and Path Animations

### Path Commands Quick Reference

| Command | Name | Parameters | Description |
|---|---|---|---|
| `M`/`m` | Move | `x y` | Move cursor (no drawing) |
| `L`/`l` | Line | `x y` | Straight line to point |
| `H`/`h` | Horizontal | `x` | Horizontal line |
| `V`/`v` | Vertical | `y` | Vertical line |
| `C`/`c` | Cubic Bezier | `x1 y1 x2 y2 x y` | Smooth curve (2 control points) |
| `S`/`s` | Smooth Cubic | `x2 y2 x y` | Smooth continuation of previous curve |
| `Q`/`q` | Quadratic | `x1 y1 x y` | Simple curve (1 control point) |
| `T`/`t` | Smooth Quad | `x y` | Smooth continuation of previous quadratic |
| `A`/`a` | Arc | `rx ry rot large sweep x y` | Elliptical arc |
| `Z` | Close | — | Close path back to start |

Uppercase = absolute coordinates. Lowercase = relative to current cursor position. Use relative commands for portable, scalable paths.

### Stroke Drawing Animation

The most popular SVG animation technique. It makes a path look like it's being drawn in real time.

**How it works:**
1. Set `stroke-dasharray` to the total path length (one dash = entire path)
2. Set `stroke-dashoffset` to the same length (shifts the dash completely off-screen)
3. Animate `stroke-dashoffset` to 0 (reveals the path progressively)

```css
.draw-path {
  stroke-dasharray: var(--length);
  stroke-dashoffset: var(--length);
  animation: draw 2s ease-in-out forwards;
}
@keyframes draw {
  to { stroke-dashoffset: 0; }
}
```

Calculate `--length` with `path.getTotalLength()` in JavaScript, or set it manually.

**Moving dash animation** (like a loading indicator):
```css
.moving-dash {
  stroke-dasharray: 20 40; /* 20px dash, 40px gap */
  animation: move 2s linear infinite;
}
@keyframes move {
  to { stroke-dashoffset: -60; } /* -(dash + gap) for seamless loop */
}
```

### Path Morphing

Animate between two shapes by interpolating the `d` attribute. **Critical requirement:** both paths must have the same number and type of commands (same M, C, L, etc. sequence). Only the coordinate values change.

```xml
<path d="M 10 80 Q 50 10 90 80">
  <animate attributeName="d"
           values="M 10 80 Q 50 10 90 80; M 10 50 Q 50 90 90 50; M 10 80 Q 50 10 90 80"
           dur="2s" repeatCount="indefinite"/>
</path>
```

### Motion Along a Path

```xml
<path id="route" d="M 10 50 Q 100 10 190 50" fill="none" stroke="#ccc"/>
<circle r="5" fill="red">
  <animateMotion dur="3s" repeatCount="indefinite" rotate="auto">
    <mpath href="#route"/>
  </animateMotion>
</circle>
```

`rotate="auto"` makes the element face the path direction — essential for vehicles, arrows, etc.

---

## Advanced Effects

### Gradients

```xml
<defs>
  <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="0%">
    <stop offset="0%" stop-color="#667eea"/>
    <stop offset="100%" stop-color="#764ba2"/>
  </linearGradient>
</defs>
<rect fill="url(#grad)" width="100" height="100"/>
```

**Gotcha:** Stroke gradients don't follow the path direction — they apply across the bounding box. This creates unexpected results on curved paths.

### Masks (Luminance-based)

White = show, black = hide, gray = semi-transparent:
```xml
<defs>
  <mask id="reveal">
    <rect width="100%" height="100%" fill="white"/>
    <circle cx="50" cy="50" r="20" fill="black"/> <!-- hole -->
  </mask>
</defs>
<rect fill="blue" mask="url(#reveal)" width="100" height="100"/>
```

### The Blob Effect

Two shapes that merge smoothly as they get close — blur first, then sharpen alpha:
```xml
<filter id="blob">
  <feGaussianBlur stdDeviation="4" in="SourceGraphic"/>
  <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -9"/>
</filter>
<g filter="url(#blob)">
  <circle cx="35" cy="50" r="20"/>
  <circle cx="65" cy="50" r="20"/>
</g>
```

**Note:** The blob effect doesn't work well in Safari. Test in Chrome/Firefox.

### SVG Filters

Filters are pixel-level processing pipelines. Chain primitives using `result`/`in`:
```xml
<filter id="shadow">
  <feOffset dx="2" dy="2" in="SourceAlpha" result="shadow"/>
  <feGaussianBlur in="shadow" stdDeviation="2" result="blur"/>
  <feBlend in="SourceGraphic" in2="blur"/>
</filter>
```

Common primitives: `feGaussianBlur`, `feColorMatrix`, `feOffset`, `feBlend`, `feMorphology`, `feTurbulence`, `feDisplacementMap`, `feComposite`.

---

## JavaScript Animation

Use JS when CSS/SMIL aren't enough — spring physics, complex interactions, data-driven animation.

### The Frame Loop Pattern
```js
function animate(element, from, to, duration, easing) {
  const start = performance.now();
  function frame(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easing(progress);
    const value = from + (to - from) * eased;
    element.setAttribute('cx', value);
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
```

### Easing Functions in Code
```js
const easeInOut = t => t < 0.5 ? 2*t*t : -1 + (4 - 2*t) * t;
const easeOut = t => t * (2 - t);
const easeIn = t => t * t;
```

### Spring Physics
```js
class Spring {
  constructor(target, stiffness = 0.1, damping = 0.9) {
    this.target = target; this.stiffness = stiffness;
    this.damping = damping; this.value = 0; this.velocity = 0;
  }
  update() {
    this.velocity += (this.target - this.value) * this.stiffness;
    this.velocity *= this.damping;
    this.value += this.velocity;
    return this.value;
  }
}
```

### Performance Rules

The browser rendering pipeline has three phases: Layout (most expensive) → Paint → Composite (cheapest).

**Animate these (composite-only, fast):** `transform`, `opacity`
**Avoid animating these (trigger layout):** `width`, `height`, `x`, `y`, `cx`, `cy`, `r`, `d`

When you must animate geometry attributes (like `d` for morphing), accept the cost but minimize the number of animated elements and test on slow devices.

- Always use `requestAnimationFrame`, never `setInterval`/`setTimeout`
- Batch DOM reads before DOM writes
- For React: clean up with `return () => cancelAnimationFrame(id)` in `useEffect`
- Use `will-change` sparingly — only on elements that actually animate
- Profile with Chrome DevTools Performance tab; aim for 60fps

---

## SVG Enhancement & Optimization

When the user provides an existing SVG to improve:

### Structural Cleanup
1. Add `viewBox` if missing — calculate from content bounds
2. Remove editor metadata (Illustrator comments, Inkscape namespaces, Sketch attributes)
3. Remove unused `<defs>`, gradients, clip-paths, filters
4. Collapse unnecessary `<g>` wrappers that have no attributes
5. Merge adjacent paths sharing the same style (when independent targeting isn't needed)
6. Convert repeated inline styles to CSS classes

### Path Optimization
- Round coordinates to 1-2 decimal places
- Convert absolute commands to relative when shorter
- Remove redundant commands (`l 0,0`)
- Simplify arcs/curves where visual difference is imperceptible

### Accessibility Additions
- Add `<title>` and `<desc>` if missing
- Add `role="img"` and `aria-labelledby`
- Ensure color contrast on meaningful elements
- Add `focusable="false"` on decorative SVGs in HTML

### Performance
- Use `<symbol>` + `<use>` for icon systems
- Move shared styles to a single `<style>` block
- For very complex SVGs (1000+ paths), suggest rasterizing non-essential detail

---

## Common Gotchas

These are the mistakes that trip people up most often:

1. **transform-origin defaults to (0,0) in SVG**, not the element center. Always set it explicitly.
2. **Namespace for JS-created elements:** Use `document.createElementNS('http://www.w3.org/2000/svg', 'circle')`, not `createElement`.
3. **Stroke-dasharray on `<text>`** doesn't work in most browsers. Convert text to paths first.
4. **SMIL + CSS conflicts:** If both animate the same property, results are unpredictable. Use one per property.
5. **SVG in `<img>` tags** can't run scripts or respond to hover. Inline the SVG for interactivity.
6. **Percentage units** in transforms refer to the viewport, not the element. Use absolute coordinates.
7. **`fill` in SMIL** means "what happens after animation ends" (`freeze` or `remove`), NOT the shape's fill color.
8. **SMIL `animateTransform` ignores `transform-origin`** — wrap the element in `<g transform="translate(cx, cy)">` and animate the group instead.
9. **Gradient on stroke** doesn't follow the path direction — it applies to the bounding box.

---

## React-Specific Patterns

```jsx
import { useState, useEffect, useRef } from "react";

export default function AnimatedIcon({ size = 48, color = "currentColor" }) {
  const [isActive, setIsActive] = useState(false);
  const svgRef = useRef(null);

  return (
    <svg ref={svgRef} viewBox="0 0 24 24" width={size} height={size}
         role="img" aria-labelledby="icon-title"
         onClick={() => setIsActive(!isActive)} style={{ cursor: 'pointer' }}>
      <title id="icon-title">Interactive icon</title>
      <style>{`
        .part { transition: transform 0.3s ease; transform-origin: 12px 12px; }
        .part.active { transform: rotate(90deg); }
      `}</style>
      <g className={`part ${isActive ? 'active' : ''}`}>
        {/* SVG content */}
      </g>
    </svg>
  );
}
```

- `useState` for toggle states, `useRef` for direct DOM access
- Inline `<style>` with template literals for dynamic CSS
- Props for `size`, `color`, `className` with sensible defaults
- Default export, no required props
- Clean up `requestAnimationFrame` in `useEffect` return

---

## Workflow

When the user makes a request:

1. **Understand the intent**: Static icon? Animated illustration? Interactive widget? Optimize existing SVG?
2. **Choose format and technique**: Based on context (React project? Email? Standalone demo?)
3. **Read relevant references**: For complex work, read the appropriate reference file in `references/`
4. **Build it**: Write clean, accessible, well-structured SVG with the right animation technique
5. **Explain key decisions**: Briefly note why you chose the approach, especially tradeoffs
6. **Save the file**: Output to the user's workspace for immediate use
