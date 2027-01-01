# Paths and Path Animations — Deep Reference

## The Path Element

`<path>` is the most powerful SVG element. It can draw any shape using a series of commands in the `d` attribute.

### The Cursor Model

The browser maintains an invisible "pen" cursor. Each command:
1. Starts from the cursor's current position
2. Draws or moves as specified
3. Updates the cursor position for the next command

### Command Reference

#### Line Commands

| Cmd | Name | Params | Description |
|---|---|---|---|
| `M x y` | Move | destination | Move cursor without drawing |
| `L x y` | Line | destination | Straight line to point |
| `H x` | Horizontal | x-coord | Horizontal line |
| `V y` | Vertical | y-coord | Vertical line |
| `Z` | Close | none | Line back to path start |

#### Curve Commands

| Cmd | Name | Params | Description |
|---|---|---|---|
| `C x1 y1 x2 y2 x y` | Cubic bezier | 2 control pts + end | Smooth curve, most control |
| `S x2 y2 x y` | Smooth cubic | 1 control pt + end | Continues previous curve smoothly |
| `Q x1 y1 x y` | Quadratic | 1 control pt + end | Simpler curve |
| `T x y` | Smooth quad | end point | Continues previous quadratic |
| `A rx ry rot large sweep x y` | Arc | radii + flags + end | Elliptical arc |

#### Absolute vs Relative

- **Uppercase (M, L, C...):** coordinates relative to SVG origin
- **Lowercase (m, l, c...):** coordinates relative to current cursor

Relative commands make paths more portable and often shorter. Use absolute for the first `M` (starting position), then relative for the rest.

### Cubic Bezier Curves (C) — Most Important

```
C x1 y1 x2 y2 x y
   └─┬──┘ └─┬──┘ └┬┘
   ctrl1   ctrl2  end
```

- **Control point 1** (x1,y1): Handles how the curve leaves the start point
- **Control point 2** (x2,y2): Handles how the curve arrives at the end point
- **End point** (x,y): Where the curve ends

```xml
<path d="M 10 80 C 40 10, 65 10, 95 80"/>
```

### Arc Command (A) — For Circular/Elliptical Shapes

```
A rx ry rotation large-arc-flag sweep-flag x y
```

- `rx, ry`: Ellipse radii
- `rotation`: How the ellipse is rotated (degrees)
- `large-arc-flag`: 0 = smaller arc (<180°), 1 = larger arc (>180°)
- `sweep-flag`: 0 = counterclockwise, 1 = clockwise
- `x, y`: End point

```xml
<!-- Semicircle -->
<path d="M 10 50 A 40 40 0 0 1 90 50"/>

<!-- Full donut segment -->
<path d="M 50 10 A 40 40 0 1 1 49.99 10"/>
```

---

## Stroke Drawing Animation

The most popular SVG animation technique — makes paths look like they're being drawn in real time.

### How It Works

Two CSS properties work together:

1. **`stroke-dasharray`**: Creates a dashed line pattern
   - Single value: `stroke-dasharray: 10` → 10px dash, 10px gap, repeating
   - Two values: `stroke-dasharray: 10 5` → 10px dash, 5px gap
   - Key insight: Set it to the total path length → one dash = entire path

2. **`stroke-dashoffset`**: Shifts where the dash pattern starts
   - Positive: shifts pattern forward (hides from the start)
   - Negative: shifts pattern backward

### The Drawing Reveal Pattern

```css
.draw-line {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: var(--len);
  stroke-dashoffset: var(--len);
  animation: draw 2s ease-in-out forwards;
}

@keyframes draw {
  to { stroke-dashoffset: 0; }
}
```

### Calculating Path Length

**In JavaScript:**
```javascript
const path = document.querySelector('path');
const length = path.getTotalLength();
path.style.setProperty('--len', length);
```

**Manually:** For simple paths, add up segment lengths. For complex paths, use `getTotalLength()` or an online SVG path length calculator.

### Moving Dash Animation (Loading Indicator)

```css
.loading-path {
  stroke-dasharray: 20 80;  /* short dash, long gap */
  animation: dash-move 1.5s linear infinite;
}

@keyframes dash-move {
  to { stroke-dashoffset: -100; }  /* -(dash + gap) for seamless */
}
```

### Reverse Drawing (Erase Effect)

```css
@keyframes erase {
  from { stroke-dashoffset: 0; }
  to { stroke-dashoffset: var(--len); }
}
```

### Multiple Path Drawing with Stagger

```css
.line-1 { --len: 150; animation-delay: 0s; }
.line-2 { --len: 200; animation-delay: 0.3s; }
.line-3 { --len: 180; animation-delay: 0.6s; }
```

### Tips
- Always set `fill="none"` on stroked paths
- Use `stroke-linecap="round"` for cleaner line endings
- Use `stroke-linejoin="round"` for smoother joins
- `ease-in-out` timing looks most natural for reveal animations
- `animation-fill-mode: forwards` keeps the drawn state

---

## Motion Along a Path

Move an element smoothly along a predetermined path curve.

### SMIL `<animateMotion>`

```xml
<!-- The path to follow -->
<path id="route" d="M 20 50 C 60 10, 140 90, 180 50" fill="none" stroke="#ccc"/>

<!-- The moving element -->
<circle r="5" fill="red">
  <animateMotion dur="3s" repeatCount="indefinite" rotate="auto">
    <mpath href="#route"/>
  </animateMotion>
</circle>
```

### Rotation Options

- `rotate="auto"` — element rotates to face path direction (forward)
- `rotate="auto-reverse"` — faces opposite direction (backward)
- `rotate="45"` — fixed 45° rotation throughout

### Speed Control with keyPoints

```xml
<animateMotion dur="4s" repeatCount="indefinite"
               keyPoints="0; 0.3; 0.7; 1"
               keyTimes="0; 0.1; 0.9; 1"
               calcMode="linear">
  <mpath href="#route"/>
</animateMotion>
```

This makes the element move fast at start and end (0→0.3 in 10% of time) and slow in the middle (0.3→0.7 in 80% of time).

### JavaScript Alternative

For more control, use `getPointAtLength()`:

```javascript
const path = document.querySelector('#route');
const total = path.getTotalLength();
const element = document.querySelector('.mover');
let start = null;
const duration = 3000;

function frame(timestamp) {
  if (!start) start = timestamp;
  const progress = Math.min((timestamp - start) / duration, 1);
  const point = path.getPointAtLength(progress * total);
  element.setAttribute('cx', point.x);
  element.setAttribute('cy', point.y);
  if (progress < 1) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

---

## Path Morphing

Transform one shape into another by animating the `d` attribute.

### Critical Rule: Command Matching

**Both paths MUST have the exact same number and type of commands.** Only the coordinate values change. If path A has `M C C C Z` and path B has `M L L L Z`, morphing will not work smoothly (or at all).

**Good (same structure):**
```
From: M 10 80 C 40 10 60 10 90 80
To:   M 10 50 C 40 90 60 90 90 50
```

**Bad (different commands):**
```
From: M 10 80 C 40 10 90 80
To:   M 10 80 L 50 10 L 90 80
```

### SMIL Path Morphing

```xml
<path d="M 10 80 Q 50 10 90 80">
  <animate
    attributeName="d"
    values="M 10 80 Q 50 10 90 80;
            M 10 50 Q 50 90 90 50;
            M 10 80 Q 50 10 90 80"
    dur="2s"
    repeatCount="indefinite"
    calcMode="spline"
    keyTimes="0; 0.5; 1"
    keySplines="0.42 0 0.58 1; 0.42 0 0.58 1"
  />
</path>
```

### Multi-State Morphing

Use `values` with semicolons for multiple keyframes:
```xml
<animate attributeName="d"
         values="path1; path2; path3; path1"
         dur="3s" repeatCount="indefinite"/>
```

### Tips for Path Morphing

1. **Design both shapes with the same command structure** from the start
2. **Add extra points** to the simpler shape to match the complex one (place them along existing edges)
3. **Use cubic beziers** for both shapes — they morph most smoothly
4. **Convert arcs to cubics** if needed for morphing (arcs don't interpolate well)
5. **Keep path complexity manageable** — very complex paths with many points can look chaotic during morphing
6. **Test the transition** — sometimes the midpoint between two shapes creates unexpected intermediate shapes
