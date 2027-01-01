# Advanced SVG Effects — Deep Reference

## Gradients

### Linear Gradients

```xml
<defs>
  <linearGradient id="sunset" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#ff6b35"/>
    <stop offset="50%" stop-color="#f7c59f"/>
    <stop offset="100%" stop-color="#efefd0"/>
  </linearGradient>
</defs>
<rect fill="url(#sunset)" width="100" height="100"/>
```

**Key attributes:**
- `x1, y1, x2, y2` — gradient line endpoints (default: horizontal left-to-right)
- `gradientUnits` — `"objectBoundingBox"` (default, percentage-based) or `"userSpaceOnUse"` (absolute coords)

### Radial Gradients

```xml
<defs>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="white"/>
    <stop offset="100%" stop-color="blue"/>
  </radialGradient>
</defs>
<circle fill="url(#glow)" cx="50" cy="50" r="40"/>
```

**Key attributes:**
- `cx, cy` — gradient center
- `r` — gradient radius
- `fx, fy` — focal point (where the inner color radiates from, can differ from center)

### Gradient Gotcha: Stroke

Gradients applied to `stroke` do NOT follow the path direction. The gradient is applied across the element's bounding box. This means a gradient on a curved path won't flow along the curve — it applies as if stretched across a rectangle surrounding the path.

### Animating Gradients

Animate stop colors or offsets via JavaScript:
```javascript
const stop = document.querySelector('#grad stop:first-child');
let hue = 0;
function animate() {
  hue = (hue + 1) % 360;
  stop.setAttribute('stop-color', `hsl(${hue}, 70%, 50%)`);
  requestAnimationFrame(animate);
}
animate();
```

---

## SVG Masks

Masks use luminance to control visibility: white = show, black = hide, gray = semi-transparent.

### Basic Mask

```xml
<defs>
  <mask id="spotlight">
    <rect width="100%" height="100%" fill="black"/>  <!-- hide all -->
    <circle cx="50" cy="50" r="30" fill="white"/>      <!-- reveal circle -->
  </mask>
</defs>
<image href="photo.jpg" mask="url(#spotlight)" width="100" height="100"/>
```

### Animated Mask (Reveal Effect)

```xml
<defs>
  <mask id="reveal">
    <circle cx="50" cy="50" r="0" fill="white">
      <animate attributeName="r" from="0" to="80" dur="1s" fill="freeze"/>
    </circle>
  </mask>
</defs>
<g mask="url(#reveal)">
  <!-- content revealed as circle grows -->
</g>
```

### Mask vs Clip-Path

- **Masks:** Luminance-based, support gradual transparency, more expensive
- **Clip-paths:** Sharp edges only, no gradients, cheaper to render
- Use clip-path for simple rectangular or shape-based clipping
- Use masks when you need soft edges or gradient-based reveals

---

## SVG Filters

Filters are pixel-level processing pipelines. Think of them as an assembly line where each primitive processes pixels and passes them to the next.

### Filter Architecture

```xml
<filter id="effect">
  <!-- Each primitive takes input (in) and produces output (result) -->
  <fePrimitive1 in="SourceGraphic" result="step1"/>
  <fePrimitive2 in="step1" result="step2"/>
  <fePrimitive3 in="SourceGraphic" in2="step2"/>  <!-- combines original with processed -->
</filter>
<rect filter="url(#effect)" .../>
```

**Special inputs:**
- `SourceGraphic` — the element as rendered
- `SourceAlpha` — the element's opacity as a black silhouette

### Common Filter Primitives

#### feGaussianBlur
```xml
<feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur"/>
```
- `stdDeviation` — blur amount (can be `"3"` for uniform or `"3 5"` for x/y separately)

#### feColorMatrix
```xml
<!-- Grayscale -->
<feColorMatrix type="saturate" values="0"/>

<!-- Hue rotation -->
<feColorMatrix type="hueRotate" values="90"/>

<!-- Custom matrix (5x4) -->
<feColorMatrix type="matrix" values="
  1 0 0 0 0
  0 1 0 0 0
  0 0 1 0 0
  0 0 0 18 -9"/>
```

The matrix rows control R, G, B, A channels. Each row has 5 values: multipliers for R, G, B, A, and an offset.

#### feOffset
```xml
<feOffset dx="3" dy="3" in="SourceAlpha" result="shadow"/>
```

#### feBlend
```xml
<feBlend in="SourceGraphic" in2="shadow" mode="normal"/>
```
Modes: `normal`, `multiply`, `screen`, `darken`, `lighten`

#### feMorphology
```xml
<feMorphology operator="dilate" radius="2"/>  <!-- thicken -->
<feMorphology operator="erode" radius="1"/>   <!-- thin -->
```

#### feTurbulence
```xml
<feTurbulence type="turbulence" baseFrequency="0.05" numOctaves="3" result="noise"/>
```
Generates Perlin noise patterns. Higher `baseFrequency` = finer detail.

#### feDisplacementMap
```xml
<feDisplacementMap in="SourceGraphic" in2="noise" scale="20"/>
```
Distorts an image using another image's pixel values as displacement.

### Classic Recipes

#### Drop Shadow
```xml
<filter id="shadow">
  <feOffset dx="2" dy="2" in="SourceAlpha" result="offset"/>
  <feGaussianBlur in="offset" stdDeviation="2" result="blur"/>
  <feBlend in="SourceGraphic" in2="blur"/>
</filter>
```

#### Soft Glow
```xml
<filter id="glow">
  <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur"/>
  <feComposite in="SourceGraphic" in2="blur" operator="over"/>
</filter>
```

#### Emboss/3D Effect
```xml
<filter id="emboss">
  <feOffset dx="1" dy="1" in="SourceAlpha" result="light"/>
  <feOffset dx="-1" dy="-1" in="SourceAlpha" result="dark"/>
  <feBlend in="light" in2="dark" mode="screen"/>
</filter>
```

---

## The Blob Effect

A technique where shapes visually merge into each other as they overlap or get close.

### How It Works

1. **Blur** the shapes so their edges bleed together
2. **Sharpen the alpha** so semi-transparent blurred pixels become fully opaque
3. Result: shapes that were close together now appear merged

### Implementation

```xml
<defs>
  <filter id="blob">
    <feGaussianBlur stdDeviation="4" in="SourceGraphic"/>
    <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -9"/>
  </filter>
</defs>

<g filter="url(#blob)" fill="currentColor">
  <circle cx="40" cy="50" r="20"/>
  <circle cx="60" cy="50" r="20"/>
</g>
```

### Parameter Tuning

**`stdDeviation` (blur amount):**
- Higher (6-10) = more merging, blobber, softer
- Lower (2-4) = tighter merging, sharper transitions
- Too high = everything merges into one blob

**Alpha matrix values (`0 0 0 18 -9`):**
- The `18` multiplies the alpha channel
- The `-9` shifts it down
- Together they create a hard threshold: semi-transparent → fully opaque, very-transparent → fully transparent
- Increase `18` for sharper edges, decrease for softer
- Adjust `-9` to control the threshold point

### Animated Blob

```javascript
const circles = document.querySelectorAll('circle');
let time = 0;

function animate() {
  time += 0.02;
  circles[0].setAttribute('cx', 40 + Math.sin(time) * 15);
  circles[1].setAttribute('cx', 60 + Math.cos(time) * 15);
  requestAnimationFrame(animate);
}
animate();
```

### Browser Note
The blob effect has issues in Safari. Test in Chrome/Firefox for reliable results.

---

## JavaScript Animation

### When to Use JS Over CSS/SMIL

- Spring physics (overshoot, settle)
- User interaction-driven (drag, scroll position, mouse follow)
- Complex interdependent animations
- Data-driven dynamic values
- Frame-by-frame procedural animation

### The Frame Loop

```javascript
function createAnimation(element, attr, from, to, duration, easing) {
  const start = performance.now();

  function frame(now) {
    const elapsed = now - start;
    const rawProgress = Math.min(elapsed / duration, 1);
    const progress = easing(rawProgress);
    const value = from + (to - from) * progress;

    element.setAttribute(attr, value);

    if (rawProgress < 1) {
      requestAnimationFrame(frame);
    }
  }

  requestAnimationFrame(frame);
}
```

### Interpolation Formula

```
currentValue = startValue + (endValue - startValue) × progress
```

Where `progress` is 0→1, potentially eased.

### Easing Functions

```javascript
// Linear (no easing)
const linear = t => t;

// Quadratic
const easeIn = t => t * t;
const easeOut = t => t * (2 - t);
const easeInOut = t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

// Cubic
const easeInCubic = t => t * t * t;
const easeOutCubic = t => (--t) * t * t + 1;
const easeInOutCubic = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
```

### Spring Physics

Springs feel natural because they overshoot the target and settle.

```javascript
class Spring {
  constructor(target = 0, stiffness = 0.1, damping = 0.9) {
    this.target = target;
    this.stiffness = stiffness;
    this.damping = damping;
    this.value = 0;
    this.velocity = 0;
  }

  update() {
    const force = (this.target - this.value) * this.stiffness;
    this.velocity += force;
    this.velocity *= this.damping;
    this.value += this.velocity;
    return this.value;
  }

  isSettled(threshold = 0.01) {
    return Math.abs(this.velocity) < threshold &&
           Math.abs(this.target - this.value) < threshold;
  }
}
```

**Parameter guide:**
- `stiffness`: 0.05 (gentle) → 0.15 (snappy)
- `damping`: 0.8 (bouncy) → 0.95 (minimal overshoot)

### SVG Namespace for Dynamic Elements

When creating SVG elements in JavaScript:
```javascript
// WRONG — creates HTML element
document.createElement('circle');

// CORRECT — creates SVG element
document.createElementNS('http://www.w3.org/2000/svg', 'circle');
```

### React Animation Cleanup

```jsx
useEffect(() => {
  let frameId;
  function animate() {
    // ... animation logic
    frameId = requestAnimationFrame(animate);
  }
  frameId = requestAnimationFrame(animate);
  return () => cancelAnimationFrame(frameId); // cleanup on unmount
}, []);
```

---

## Performance

### Browser Rendering Pipeline

When a style changes, the browser runs up to three phases:

1. **Layout** (most expensive) — recalculates positions/sizes
2. **Paint** (medium) — redraws visual content
3. **Composite** (cheapest) — combines layers

Each phase triggers all subsequent phases.

### What to Animate

| Cost | Properties | Notes |
|---|---|---|
| **Cheap (composite)** | `transform`, `opacity` | GPU-accelerated, 60fps |
| **Medium (paint)** | `fill`, `stroke`, `filter` | Repaints element |
| **Expensive (layout)** | `width`, `height`, `x`, `y`, `cx`, `cy`, `r`, `d` | Recalculates geometry |

**When you must animate expensive properties** (like `d` for path morphing):
- Minimize the number of animated elements
- Keep path complexity reasonable
- Test on low-powered devices
- Consider pre-computing frames

### Optimization Checklist

- Prefer `transform` and `opacity` for animation
- Use `requestAnimationFrame` for JS animation, never `setInterval`
- Batch DOM reads before DOM writes (avoid layout thrashing)
- Use `will-change: transform` sparingly on animated elements
- Profile with Chrome DevTools Performance tab
- Target 60fps; accept 30fps on complex effects
- Reduce animated element count if dropping frames
- Use CSS for simple animations (lower overhead than JS)
- Consider CSS `containment` for complex SVG scenes
- Respect `prefers-reduced-motion`

### SVG vs Canvas for Animation

- **SVG:** Better for interactive, accessible graphics with moderate element counts
- **Canvas:** Better for thousands of elements, particle systems, generative art
- **Hybrid:** SVG for UI/controls, Canvas for heavy animation
