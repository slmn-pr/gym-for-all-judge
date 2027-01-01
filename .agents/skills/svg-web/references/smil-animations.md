# SMIL Animations — Deep Reference

SMIL (Synchronized Multimedia Integration Language) is the SVG-native animation system. It can animate ANY SVG attribute, including those CSS can't touch.

**SMIL is NOT deprecated.** Chrome considered deprecating it in 2015 but reversed the decision in 2016. It works in all modern browsers.

## The Four SMIL Elements

### 1. `<animate>` — Animate Any Attribute

```xml
<circle r="10" fill="blue">
  <animate
    attributeName="r"
    from="10" to="20"
    dur="1s"
    fill="freeze"
    repeatCount="indefinite"
  />
</circle>
```

**Key attributes:**
- `attributeName` — which SVG attribute to animate (required)
- `from` — starting value (defaults to current value if omitted)
- `to` — ending value
- `values` — semicolon-separated keyframe values (alternative to from/to): `"10;20;15;10"`
- `dur` — duration: `"1s"`, `"500ms"`, `"0:0:1.5"`
- `fill` — what happens when animation ends:
  - `"remove"` (default) — snaps back to original value
  - `"freeze"` — stays at final value
- `repeatCount` — `"indefinite"` or a number like `"3"`
- `begin` — when to start (see Orchestration section)

**Important:** The `fill` attribute in SMIL controls post-animation behavior. It has nothing to do with shape fill color. This naming collision trips everyone up.

### 2. `<animateTransform>` — Animate Transforms

```xml
<g>
  <animateTransform
    attributeName="transform"
    type="rotate"
    from="0 50 50"
    to="360 50 50"
    dur="2s"
    repeatCount="indefinite"
  />
</g>
```

**Type values:** `rotate`, `scale`, `translate`, `skewX`, `skewY`

**For rotation:** values are `"angle centerX centerY"`. Always specify the center of rotation — without it, rotation happens around (0,0).

**transform-origin does NOT work with animateTransform.** Use the rotation center parameters directly, or wrap elements in a `<g>` positioned at the desired center.

### 3. `<animateMotion>` — Motion Along a Path

```xml
<circle r="5" fill="red">
  <animateMotion dur="3s" repeatCount="indefinite" rotate="auto">
    <mpath href="#motionPath"/>
  </animateMotion>
</circle>
<path id="motionPath" d="M 10 50 Q 100 10 190 50" fill="none"/>
```

- `rotate="auto"` — element faces path direction (essential for vehicles, arrows)
- `rotate="auto-reverse"` — faces opposite direction
- `rotate="90"` — fixed angle
- `keyPoints` + `keyTimes` — control speed along path segments

### 4. `<set>` — Instant Value Change

```xml
<rect fill="red" width="50" height="50">
  <set attributeName="fill" to="blue" begin="click"/>
</rect>
```

No interpolation — jumps to the new value instantly. Useful for discrete changes (color swaps, visibility toggles).

## Custom Timing (Easing)

SMIL defaults to linear interpolation. For natural-feeling animation, add easing:

```xml
<animate
  attributeName="cx"
  from="20" to="180"
  dur="1s"
  calcMode="spline"
  keyTimes="0; 1"
  keySplines="0.42 0 0.58 1"
  fill="freeze"
/>
```

**All three attributes must be present together:**

1. `calcMode="spline"` — enables bezier interpolation
2. `keyTimes` — normalized time positions (0 to 1, semicolon-separated)
3. `keySplines` — bezier control points for each segment

**Converting CSS timing to SMIL:**
- CSS: `cubic-bezier(0.42, 0, 0.58, 1)` → SMIL: `keySplines="0.42 0 0.58 1"`
- Note: SMIL uses spaces, CSS uses commas

**Multi-keyframe with easing:**
```xml
<animate
  attributeName="width"
  values="20; 60; 40"
  dur="2s"
  calcMode="spline"
  keyTimes="0; 0.5; 1"
  keySplines="0.25 0.1 0.25 1; 0.42 0 1 1"
/>
```
- N values → N keyTimes → (N-1) keySplines

### Other calcMode values:
- `"linear"` (default) — straight interpolation
- `"discrete"` — jumps between values (no interpolation)
- `"paced"` — uniform speed regardless of keyTimes

## Orchestration — Chaining and Triggering

### begin Attribute Options

| Pattern | Example | When it triggers |
|---|---|---|
| Omitted | — | Immediately on SVG load |
| Time offset | `begin="2s"` | 2 seconds after load |
| User event | `begin="click"` | When parent element is clicked |
| External event | `begin="btn.click"` | When element with id="btn" is clicked |
| Chain to end | `begin="anim1.end"` | When animation "anim1" finishes |
| Chain with offset | `begin="anim1.end+0.5s"` | 0.5s after "anim1" finishes |
| Repeat trigger | `begin="anim1.repeat(2)"` | After "anim1" repeats twice |
| Multiple triggers | `begin="click; btn.click"` | On either event |
| Indefinite | `begin="indefinite"` | Only via JavaScript `beginElement()` |

### Sequential Animation Pattern

```xml
<g>
  <animate id="step1" attributeName="opacity" from="0" to="1" dur="0.5s" fill="freeze"/>
  <animateTransform id="step2" type="translate" from="0 20" to="0 0" dur="0.3s"
                    begin="step1.begin" fill="freeze"/>
  <animate id="step3" attributeName="fill" to="green" dur="0.2s"
           begin="step2.end" fill="freeze"/>
</g>
```

### Bar Chart Stagger Pattern

```xml
<rect id="bar1" y="80" width="20" height="0">
  <animate id="a1" attributeName="height" to="60" dur="0.4s" fill="freeze"
           calcMode="spline" keyTimes="0;1" keySplines="0 0 0.58 1"/>
</rect>
<rect id="bar2" x="30" y="80" width="20" height="0">
  <animate attributeName="height" to="40" dur="0.4s" fill="freeze"
           begin="a1.begin+0.1s"
           calcMode="spline" keyTimes="0;1" keySplines="0 0 0.58 1"/>
</rect>
```

## JavaScript / React Integration

### The `beginElement()` Pattern

Set `begin="indefinite"` to prevent auto-start, then trigger from code:

```javascript
// Vanilla JS
document.querySelector('#myAnim').beginElement();

// React
const animRef = useRef(null);
const trigger = () => animRef.current?.beginElement();
```

### Dynamic Animation Values in React

```jsx
const animRef = useRef(null);

function zoomTo(x, y, w, h) {
  const el = animRef.current;
  el.setAttribute('from', el.parentElement.getAttribute('viewBox'));
  el.setAttribute('to', `${x} ${y} ${w} ${h}`);
  el.beginElement();
}
```

### Combining SMIL Chains with React

Define the chain declaratively in SVG, trigger the first animation from React:

```jsx
<svg viewBox="0 0 100 100">
  <circle r="10" cx="20" cy="50">
    <animate ref={animRef} id="move" attributeName="cx" to="80" dur="0.5s"
             begin="indefinite" fill="freeze"/>
    <animate attributeName="r" to="15" dur="0.3s"
             begin="move.end" fill="freeze"/>
  </circle>
</svg>
```

## SMIL vs CSS Decision Guide

| Need | Use SMIL | Use CSS |
|---|---|---|
| Animate `points`, `d`, `r` | Yes | No (can't) |
| Hover/focus effects | No | Yes |
| Chain animations declaratively | Yes (begin="id.end") | Hack with delays |
| Motion along path | Yes (animateMotion) | No |
| Path morphing | Yes (animate d) | No |
| Interactive state transitions | No | Yes |
| Reverse on state change | No (manually) | Yes (automatic) |
| Works in `<img>` tag | Yes | Yes |
| Works without CSS | Yes | No |
