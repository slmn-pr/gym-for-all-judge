# CSS Animations for SVG — Deep Reference

## CSS Transitions

Transitions smoothly interpolate between property values when they change (e.g., on hover).

```css
transition: property duration timing-function delay;
```

### Animatable SVG Properties via CSS
- `transform` (translate, rotate, scale, skew)
- `opacity`
- `fill`, `stroke`, `stroke-width`, `stroke-dashoffset`, `stroke-dasharray`
- `filter`

### Properties CSS CANNOT Animate on SVG
- `points` (polygon/polyline vertices)
- `d` (path data)
- `r`, `rx`, `ry` (circle/ellipse radii)
- `viewBox`
- Use SMIL or JavaScript for these.

## Transform-Origin in SVG (Critical)

**Default in SVG: (0, 0)** — the canvas origin, NOT the element center.

```css
/* Wrong — uses viewport origin */
.icon { transform: rotate(45deg); }

/* Correct — explicit origin at element center */
.icon {
  transform: rotate(45deg);
  transform-origin: 50px 50px; /* Match viewBox center */
}
```

**Percentage values** in `transform-origin` refer to the SVG viewport, not the element bounding box. Use absolute pixel values matching your viewBox coordinates for predictable results.

**Workaround for centering:** If the element's center is hard to calculate, wrap it in a `<g>` translated to center, then animate the `<g>`.

## CSS Keyframe Animations

```css
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.spinner {
  animation: spin 1.2s linear infinite;
  transform-origin: 50px 50px;
}
```

### animation Shorthand
```css
animation: name duration timing-function delay iteration-count direction fill-mode;
```

- `animation-fill-mode: forwards` — stays at final state
- `animation-fill-mode: backwards` — applies first keyframe during delay
- `animation-play-state: paused | running` — for interactive start/stop

## Sequencing Animations

### Using animation-delay
```css
.item:nth-child(1) { animation-delay: 0s; }
.item:nth-child(2) { animation-delay: 0.1s; }
.item:nth-child(3) { animation-delay: 0.2s; }
```

### Staggered with CSS Custom Properties
```css
.item { animation: fadeIn 0.5s ease-out forwards; animation-delay: calc(var(--i) * 0.1s); }
```
```html
<g class="item" style="--i: 0">...</g>
<g class="item" style="--i: 1">...</g>
<g class="item" style="--i: 2">...</g>
```

### Coordination Patterns
- **Sequential:** Each starts after previous finishes (calculate delays)
- **Staggered:** Small offsets between identical animations
- **Parallel:** Multiple at once
- **Choreographed:** Complex timing relationships

## Timing Functions

### Standard Functions (with cubic-bezier equivalents)

| Name | cubic-bezier | Feel |
|---|---|---|
| `linear` | `(0, 0, 1, 1)` | Constant speed, mechanical |
| `ease` | `(0.25, 0.1, 0.25, 1)` | Default, natural |
| `ease-in` | `(0.42, 0, 1, 1)` | Slow start, speeds up |
| `ease-out` | `(0, 0, 0.58, 1)` | Fast start, slows down |
| `ease-in-out` | `(0.42, 0, 0.58, 1)` | Slow start and end |

### Custom Easing Curves

```css
/* Bouncy overshoot */
cubic-bezier(0.68, -0.55, 0.265, 1.55)

/* Snappy, energetic */
cubic-bezier(0.34, 1.56, 0.64, 1)

/* Smooth deceleration */
cubic-bezier(0.33, 0.66, 0.66, 1)

/* Back swing / elastic */
cubic-bezier(0.175, 0.885, 0.32, 1.275)
```

### When to Use Which
- **Linear:** Continuous rotation (spinners), scrolling marquees
- **Ease-out:** Elements entering the screen, appearing
- **Ease-in:** Elements leaving the screen, disappearing
- **Ease-in-out:** Symmetrical motions, toggle animations
- **Bouncy:** Playful interactions, notifications
- **Snappy:** Button clicks, quick feedback

## Reduced Motion

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

## Performance Tips

### Animate Only Composite-Phase Properties
- **Fast (composite):** `transform`, `opacity`
- **Medium (paint):** `fill`, `stroke`, `stroke-width`, `filter`
- **Slow (layout):** `width`, `height`, `x`, `y`, `cx`, `cy`, `r`

### GPU Acceleration Hints
```css
.animated { will-change: transform; }
```
Use sparingly — too many `will-change` elements consume memory.

### Keep Animations Under 500ms for UI Interactions
Longer animations feel sluggish for hover/click feedback. Reserve longer durations for decorative, ambient animations.
