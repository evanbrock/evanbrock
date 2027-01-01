// The bottom of every page

/* CURRENT YEAR (footer + Selected Work heading) */

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".year").forEach(year => { year.textContent = new Date().getFullYear() })
})

/* INFINITY GRAPHIC */

let infinityWaits = false  // true while the footer text is still arriving, see below

// Fans out once when it scrolls into view, then flows left to right on hover (one position per tap)
document.addEventListener("DOMContentLoaded", () => {

  const img = document.querySelector("footer > img[src$='infinity.svg']")
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  if (!img || reduceMotion || !("IntersectionObserver" in window)) return

  // Settings, in seconds
  const introLength = 2
  const secondsPerCircle = 2

  // Swap the image for a live copy at the same size, with an invisible 12px hover area around it
  const ns = "http://www.w3.org/2000/svg"
  const make = (name, attributes) => {
    const el = document.createElementNS(ns, name)
    Object.keys(attributes).forEach(key => el.setAttribute(key, attributes[key]))
    return el
  }
  const svg = make("svg", {width: 33, height: 30, viewBox: "0 0 33 30", fill: "none", stroke: "#F0F0F0", "aria-hidden": "true"})
  svg.style.overflow = "visible"
  svg.appendChild(make("rect", {x: -12, y: -12, width: 57, height: 54, stroke: "none", "pointer-events": "all"}))
  const ellipses = [0, 1, 2, 3].map(() => svg.appendChild(make("ellipse", {cy: 14.627, ry: 14.127})))

  // Shape at each step: 0 = left circle, 1 = middle oval, 2 = right oval (each half as wide as the last)
  const shape = step => ({
    cx: 14.627 + 7.3135 * step + 0.044625 * step * (step - 1),
    rx: 14.627 * Math.pow(2, -step) - 0.5
  })
  const left = shape(0), middle = shape(1), right = shape(2)
  const between = (a, b, amount) => ({cx: a.cx + (b.cx - a.cx) * amount, rx: a.rx + (b.rx - a.rx) * amount})
  const ease = x => {
    x = Math.max(0, Math.min(1, x))
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
  }

  let intro = 0       // 0 to 1
  let flow = 0        // how far the circles have moved, 0 to 1, then repeats
  let speed = 0
  let stopAt = null   // where the flow comes to rest
  let hovering = false
  let frame = null
  let lastTime = null

  const draw = () => {
    const open = ease((intro - 0.12) / 0.88)
    const shapes = intro < 1
      ? [left, between(left, right, open), between(left, middle, open), left]
      : [left, right, shape(1 + flow % 1), shape(flow % 1)]
    ellipses.forEach((el, i) => {
      el.setAttribute("cx", shapes[i].cx.toFixed(3))
      el.setAttribute("rx", shapes[i].rx.toFixed(3))
    })
  }

  const topSpeed = 1 / secondsPerCircle
  const acceleration = topSpeed * 1.6

  // the nearest resting point it can still slow down for
  const nextStop = () => Math.ceil(flow + speed * speed / (2 * acceleration))
  const rest = () => { flow = 0; speed = 0; stopAt = null }

  const move = seconds => {
    if (intro < 1) {
      intro = Math.min(1, intro + seconds / introLength)
      return
    }
    if (hovering) {
      stopAt = null
      flow %= 1
      speed = Math.min(topSpeed, speed + acceleration * seconds)
    } else {
      // slow down and land exactly on the original graphic
      if (stopAt === null) stopAt = nextStop()
      if (stopAt - flow < 0.001) return rest()
      speed = Math.min(topSpeed, speed + acceleration * seconds, Math.sqrt(2 * acceleration * (stopAt - flow)))
    }
    flow += speed * seconds
    if (stopAt !== null && flow >= stopAt) rest()
  }

  const tick = time => {
    move(lastTime === null ? 0 : Math.min(0.05, (time - lastTime) / 1000))
    lastTime = time
    draw()
    // only keep running while something is moving
    if (intro < 1 || hovering || speed > 0 || stopAt !== null) {
      frame = requestAnimationFrame(tick)
    } else {
      frame = null
      lastTime = null
    }
  }
  const start = () => { if (frame === null) frame = requestAnimationFrame(tick) }

  draw()
  img.replaceWith(svg)

  let ready = false, waiting = null
  svg.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") { hovering = true; if (ready) start() } })
  svg.addEventListener("pointerleave", () => { hovering = false })
  svg.addEventListener("pointerup", event => { if (ready && event.pointerType !== "mouse") { stopAt = nextStop() + 1; start() } })

  const begin = () => {
    if (infinityWaits) return waiting = setTimeout(begin, 30)
    ready = true
    start()
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    waiting = setTimeout(begin, 60)
  }, {threshold: 0.9})
  observer.observe(svg)

  // Play again when coming back with the Back button
  whenKept(() => {
    observer.disconnect()
    clearTimeout(waiting)
    cancelAnimationFrame(frame)
    frame = lastTime = null
    ready = hovering = false
    intro = 0
    rest()
    draw()
  }, () => observer.observe(svg))
})

/* FOOTER */

// Each time you arrive at the page: each line draws and its text rises beneath it. Then the infinity graphic
// and Back to top fade up together, and the infinity graphic fans out.
document.addEventListener("DOMContentLoaded", () => {
  const section = document.querySelector(".details")
  const bottom = document.querySelector("footer")
  if (!arriving || !document.querySelector(".hero, .bio, .debris, .work-grid, .arrives") || !section || !bottom) return root.classList.remove("arriving")

  // Settings, in milliseconds
  const columnGap = 90    // between columns, side by side
  const stackedGap = 330  // between blocks, stacked on phones
  const rushedGap = 70    // between either, after a flick
  const textDelay = 190   // from a line to its text
  const rowGap = 65       // between rows of text
  const glide = "cubic-bezier(.19,1,.22,1)"

  const columns = [...section.querySelectorAll("p")]
  const bottomRow = [...bottom.children].filter(el => el.matches("svg, img, a"))
  const originals = columns.map(column => column.innerHTML)
  let lastStart, textArrived, timer = null

  const play = column => {
    // Keeps the blocks in order, however fast someone scrolls
    const before = columns[columns.indexOf(column) - 1]
    const stacked = before && before.offsetTop !== column.offsetTop
    const now = performance.now()
    lastStart = Math.max(now, lastStart + (justRushed() ? rushedGap : stacked ? stackedGap : columnGap))
    const wait = lastStart - now

    const rows = [[]]
    for (const node of [...column.childNodes]) {
      if (node.nodeName === "BR") rows.push([])
      else rows[rows.length - 1].push(node)
    }

    const running = []
    let count = 0
    for (const nodes of rows) {
      const text = nodes.map(node => node.textContent).join("").replace(/[\s\u200d]/g, "")
      if (!text) continue

      // Each row sits behind its own invisible edge, which it rises from
      const edge = document.createElement("span"), row = document.createElement("span")
      edge.style.display = row.style.display = "inline-block"
      nodes[0].before(edge)
      edge.append(row)
      row.append(...nodes)

      if (text === "\u2014") {
        row.style.transformOrigin = "0 50%"
        running.push(row.animate([{transform: "scaleX(0)"}, {transform: "scaleX(1)"}], {fill: "both", delay: wait, duration: 800, easing: glide}))
      } else {
        const timing = {fill: "both", delay: wait + textDelay + count++ * rowGap}
        edge.style.clipPath = "inset(0 -.35em)"
        running.push(
          row.animate([{transform: "translateY(102%)"}, {transform: "translateY(0)"}], {...timing, duration: 950, easing: glide}),
          row.animate([{opacity: 0}, {opacity: 1}], {...timing, duration: 420, easing: "ease-out"})
        )
      }
    }
    column.style.opacity = ""
    textArrived = Math.max(textArrived, lastStart + textDelay + (justRushed() ? 260 : 480))
    Promise.all(running.map(animation => animation.finished)).then(() => { column.innerHTML = originals[columns.indexOf(column)] }, () => {})
  }

  // Someone who flicked here isn't waiting for the section above
  const sectionAbove = () => !justRushed() && listBusy()

  const showBottomRow = () => {
    if (sectionAbove() || arrivals.lining()) return timer = setTimeout(showBottomRow, 60)
    const wait = textArrived - performance.now()
    if (wait > 0) return timer = setTimeout(showBottomRow, wait)
    bottomRow.forEach(el => {
      el.style.opacity = ""
      el.animate([{opacity: 0, transform: "translateY(14px)"}, {opacity: 1, transform: "translateY(0)"}], {duration: 1000, easing: "cubic-bezier(.22,1,.36,1)"})
    })
    timer = setTimeout(() => { infinityWaits = false }, 100)
  }

  const hide = () => {
    lastStart = textArrived = -Infinity
    infinityWaits = true
    columns.concat(bottomRow).forEach(el => { el.style.opacity = 0 })
  }

  const arrivals = watchFor(columns, 10, play, column => { column.style.opacity = "" }, () => sectionAbove(), () => 0.3, false)

  const bottomObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    bottomObserver.disconnect()
    timer = setTimeout(showBottomRow, 60)
  }, {threshold: 0.25})

  const watch = () => {
    arrivals.start()
    bottomObserver.observe(bottom)
  }
  hide()
  root.classList.remove("arriving")
  watch()

  // Play again when coming back with the Back button
  whenKept(() => {
    arrivals.stop()
    bottomObserver.disconnect()
    clearTimeout(timer)
    columns.forEach((column, i) => { column.innerHTML = originals[i] })
    hide()
  }, () => watch())
})
