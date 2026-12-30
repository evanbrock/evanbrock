/* LIGHT + DARK */

// Dark unless this visitor has switched to light before. Runs before the page draws, so there's no flash.
const root = document.documentElement
const savedMode = () => {
  try { return localStorage.getItem("mode") } catch (error) { return null }
}
root.classList.toggle("light", savedMode() === "light")

/* REFRESHING PARTWAY DOWN THE HOMEPAGE */

// Browsers draw the top of the page for a moment before jumping back to where you were.
// This keeps the big name hidden until they have (see .restoring in style.css).
const place = "scroll " + location.pathname
const arrival = performance.getEntriesByType("navigation")[0]
const returning = arrival && ["reload", "back_forward"].includes(arrival.type)
let lastPlace = 0
try { lastPlace = Number(sessionStorage.getItem(place)) } catch (error) {}

if (returning && lastPlace > 20) {
  root.classList.add("restoring")
  const show = () => {
    if (!root.classList.contains("restoring")) return
    root.classList.remove("restoring")
    window.dispatchEvent(new Event("scroll"))
  }
  window.addEventListener("scroll", () => { if (window.scrollY > 20) root.classList.remove("restoring") }, {passive: true})
  window.addEventListener("load", () => setTimeout(show, 100))
  setTimeout(show, 1000)
}
window.addEventListener("pagehide", () => {
  try { sessionStorage.setItem(place, window.scrollY) } catch (error) {}
})

// The moon is the switch
document.addEventListener("DOMContentLoaded", function(){

  const moon = document.querySelector(".moon a")
  if (!moon) return

  const button = document.createElement("button")
  button.type = "button"
  button.append(...moon.childNodes)
  const image = button.querySelector("img")
  if (image) image.alt = ""
  moon.replaceWith(button)

  const setMode = light => {
    root.classList.toggle("light", light)
    button.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode")
  }
  setMode(root.classList.contains("light"))

  button.addEventListener("click", function(){
    const light = !root.classList.contains("light")
    try { localStorage.setItem("mode", light ? "light" : "dark") } catch (error) {}

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduceMotion || !document.startViewTransition) return setMode(light)

    root.classList.add("switching")
    const fade = document.startViewTransition(() => setMode(light))
    fade.ready.catch(() => {})
    fade.finished.catch(() => {}).then(() => root.classList.remove("switching"))
  })

  // Keep up when going Back to a page, or switching in another tab
  const catchUp = () => setMode(savedMode() === "light")
  window.addEventListener("pageshow", event => { if (event.persisted) catchUp() })
  window.addEventListener("storage", event => { if (event.key === "mode") catchUp() })
})

/* SCROLL TO TOP */

$(document).ready(function(){
    // Add smooth scrolling to all links
    $("a").on('click', function(event) {
  
      // Make sure this.hash has a value before overriding default behavior
      if (this.hash !== "") {
        // Prevent default anchor click behavior
        event.preventDefault();
  
        // Store hash
        var hash = this.hash;
  
        // Using jQuery's animate() method to add smooth page scroll
        // The optional number (800) specifies the number of milliseconds it takes to scroll to the specified area
        $('html, body').animate({
          scrollTop: $(hash).offset().top
        }, 800, function(){
     
          // Add hash (#) to URL when done scrolling (default click behavior)
          window.location.hash = hash;
        });
      } // End if
    });
  });

  /* PREV AND NEXT WITH ARROW KEYS */

  // when the document is ready, run this function
jQuery(function( $ ) {
    var keymap = {};

    // LEFT
    keymap[ 37 ] = "#prev";
    // RIGHT
    keymap[ 39 ] = "#next";

    $( document ).on( "keyup", function(event) {
        var href,
            selector = keymap[ event.which ];
        // if the key pressed was in our map, check for the href
        if ( selector ) {
            href = $( selector ).attr( "href" );
            if ( href ) {
                // navigate where the link points
                window.location = href;
            }
        }
    });
});

/* HERO HOVER STATE */

// The name leans toward the mouse, easing flat as it scrolls out of view and back into the lean as it returns.
// Phones have no mouse to follow, so the name stays still there.
$(document).ready(function(){
  const target = document.querySelector(".hero")
  if (!target || !window.matchMedia("(any-hover: hover)").matches) return
  const section = target.parentElement

  const follow = 0.09  // seconds; higher is softer
  const settle = 0.17

  let angleX = 0, angleY = 0  // where the name is now
  let goalX = 0, goalY = 0    // where it's heading
  let ease = settle, lastTime = null, mouseX = null, mouseY = null

  const step = time => {
    const amount = 1 - Math.exp(-Math.min((time - lastTime) / 1000, 0.05) / ease)
    lastTime = time
    angleX += (goalX - angleX) * amount
    angleY += (goalY - angleY) * amount

    if (Math.abs(goalX - angleX) + Math.abs(goalY - angleY) < 0.02) {
      angleX = goalX
      angleY = goalY
      lastTime = null
    }
    target.style.transform = angleX || angleY ? "rotateX(" + angleX + "deg) rotateY(" + angleY + "deg)" : ""
    if (lastTime !== null) requestAnimationFrame(step)
  }

  const leanTo = (x, y, speed) => {
    goalX = x
    goalY = y
    ease = speed
    if (lastTime === null && (goalX !== angleX || goalY !== angleY)) {
      lastTime = performance.now()
      requestAnimationFrame(step)
    }
  }

  const update = speed => {
    if (mouseX === null) return leanTo(0, 0, settle)

    const box = section.getBoundingClientRect()
    const centerX = box.left + box.width / 2
    const centerY = box.top + parseFloat(getComputedStyle(section).paddingTop) + target.offsetHeight / 2

    // 1 at the top of the page, down to 0 once the name has scrolled out of view
    const scrolled = Math.max(window.scrollY, 0)
    const bottom = centerY + target.offsetHeight / 2
    const inView = Math.min(Math.max(bottom / (bottom + scrolled), 0), 1)
    const strength = inView * inView * (3 - 2 * inView)

    leanTo(Math.max((centerY - mouseY) / 25, -45) * strength, (centerX - mouseX) / 25 * strength, speed)
  }

  const forgetMouse = () => {
    mouseX = mouseY = null
    update(settle)
  }

  document.addEventListener("mousemove", function(event) {
    mouseX = event.clientX
    mouseY = event.clientY
    update(follow)
  })

  window.addEventListener("scroll", () => update(settle), {passive: true})
  root.addEventListener("mouseleave", forgetMouse)
  window.addEventListener("pagehide", forgetMouse)
})

/* ARRIVING (homepage) */

// Everything below plays as you reach it, each time you arrive at the page. Anything already above you,
// say after a refresh partway down, is simply there.
const arriving = !window.matchMedia("(prefers-reduced-motion: reduce)").matches && "animate" in Element.prototype && "IntersectionObserver" in window
root.classList.toggle("arriving", arriving)  // hides the list and footer before the page draws, see style.css

// Each word sits behind its own invisible edge, which it rises from
const wrap = (text, className) => {
  const edge = document.createElement("span"), word = document.createElement("span")
  edge.style.cssText = "display:inline-block;clip-path:inset(0 -.35em)"
  word.style.cssText = "display:inline-block"
  word.className = className
  word.textContent = text
  edge.append(word)
  return edge
}
const rise = (word, delay) => [
  word.animate([{transform: "translateY(102%)"}, {transform: "translateY(0)"}], {fill: "both", delay, duration: 950, easing: "cubic-bezier(.19,1,.22,1)"}),
  word.animate([{opacity: 0}, {opacity: 1}], {fill: "both", delay, duration: 420, easing: "ease-out"})
]

// Calls play(element) as each one comes into view, in order, or show(element) for any already above you
const watchFor = (elements, bottomEdge, play, show) => {
  let waiting = []
  const done = element => {
    waiting = waiting.filter(other => other !== element)
    observer.unobserve(element)
  }
  const observer = new IntersectionObserver(entries => {
    entries
      .filter(entry => entry.isIntersecting && waiting.includes(entry.target))
      .sort((a, b) => elements.indexOf(a.target) - elements.indexOf(b.target))
      .forEach(entry => { done(entry.target); play(entry.target) })
  }, {rootMargin: `0px 0px -${bottomEdge}% 0px`, threshold: 0.3})
  const checkAbove = () => {
    if (!waiting.length || root.classList.contains("restoring")) return
    waiting
      .filter(element => { const box = element.getBoundingClientRect(); return box.bottom < box.height * 0.3 })
      .forEach(element => { done(element); show(element) })
  }
  window.addEventListener("scroll", checkAbove, {passive: true})
  return {
    start: () => { waiting = [...elements]; checkAbove(); waiting.forEach(element => observer.observe(element)) },
    stop: () => { waiting = []; observer.disconnect() }
  }
}

/* LINE BREAKS (homepage intro text) */

// Chooses the line breaks for the width available: even lines, no word left alone on a line,
// and no line ending on a small word like "of", wherever there's room to avoid it.
const breakLines = heading => {
  heading.querySelectorAll("br").forEach(br => br.remove())
  heading.normalize()

  // Pieces that can't be split, such as a word and its slash, measured on one long line
  const pieces = []
  let joined = false
  heading.style.whiteSpace = "nowrap"
  const texts = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT)
  while (texts.nextNode()) {
    const node = texts.currentNode
    for (const match of node.data.matchAll(/[^ \t\n]+|[ \t\n]+/g)) {
      if (!match[0].trim() && !match[0].includes("\u00a0")) { joined = false; continue }
      const range = document.createRange()
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      const box = range.getBoundingClientRect()
      if (!joined) pieces.push({node, at: match.index, left: box.left, text: ""})
      const piece = pieces[pieces.length - 1]
      piece.right = box.right
      piece.text += match[0]
      joined = true
    }
  }
  heading.style.whiteSpace = ""

  const room = heading.clientWidth
  const count = pieces.length
  const cost = (from, to) => {
    const width = pieces[to].right - pieces[from].left
    if (width > room && from !== to) return Infinity
    const spare = Math.max(room - width, 0) / room
    return 0.15 + spare * spare + (from === to ? 3 : 0) + (/^(of|for)$/i.test(pieces[to].text) ? 0.12 : 0)
  }

  // Best way to set everything from each piece onward, worked out from the end
  const best = Array(count + 1).fill(0), next = []
  for (let from = count - 1; from >= 0; from--) {
    best[from] = Infinity
    for (let to = from; to < count; to++) {
      const total = cost(from, to) + best[to + 1]
      if (total < best[from]) { best[from] = total; next[from] = to + 1 }
    }
  }
  const starts = []
  for (let i = next[0]; i < count; i = next[i]) starts.push(pieces[i])
  starts.reverse().forEach(({node, at}) => (at ? node.splitText(at) : node).before(document.createElement("br")))
}

/* INTRO TEXT (homepage) */

// Rises into place word by word the first time it comes into view, each time you arrive at the page.
// A plus or slash moves with the word before it. Afterwards the original text is put back untouched.
const introWaits = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
root.classList.toggle("intro-waiting", introWaits)  // hides the text before the page draws, see style.css

$(document).ready(function(){
  const heading = document.querySelector(".hero") && document.querySelector(".info h3")
  if (!heading) return root.classList.remove("intro-waiting")

  const font = document.fonts.load("48px monumentextended-regular")
  const original = heading.innerHTML
  let running = [], started = false, lastSize = ""

  // Set the line breaks again whenever the room or the type size changes
  const size = () => heading.clientWidth + " " + getComputedStyle(heading).fontSize
  const setLines = () => {
    if (running.length) return
    lastSize = size()
    breakLines(heading)
  }
  setLines()
  font.then(setLines, () => {})
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (size() !== lastSize) setLines() }).observe(heading)

  if (!introWaits || !heading.animate) return root.classList.remove("intro-waiting")

  const gap = 38  // milliseconds between words

  const finish = () => {
    running.forEach(animation => animation.cancel())
    running = []
    heading.innerHTML = original
    setLines()
  }

  const start = () => {
    started = true
    // Words joined by a non-breaking space (a word and its slash) stay on one line while they move
    const edges = [], pieces = []
    let group = null, joined = false
    for (const node of [...heading.childNodes]) {
      if (node.nodeName === "BR") {
        pieces.push(node)
        continue
      }
      for (const part of node.textContent.split(/(\s+)/)) {
        if (part.trim()) {
          if (!joined) {
            group = document.createElement("span")
            group.style.whiteSpace = "nowrap"
            pieces.push(group)
          }
          edges.push(wrap(part, node.className || ""))
          group.append(edges[edges.length - 1])
          joined = false
        } else if (part.includes("\u00a0")) {
          group.append(part)
          joined = true
        } else if (part) {
          pieces.push(part)
        }
      }
    }
    heading.replaceChildren(...pieces)
    let beat = -1
    for (const edge of edges) {
      if (!/^[+/]$/.test(edge.textContent)) beat++
      running.push(...rise(edge.firstChild, beat * gap))
    }
    root.classList.remove("intro-waiting")
    Promise.all(running.map(animation => animation.finished)).then(finish, () => {})
  }

  // Starts once the text is in view and the scroll is settling, so it isn't over before anyone can see it.
  // Once it's above them, it's simply there.
  const check = (reach, speed) => {
    if (started || root.classList.contains("restoring")) return
    const box = heading.getBoundingClientRect(), height = window.innerHeight
    if (box.bottom <= height * 0.2) {
      started = true
      return root.classList.remove("intro-waiting")
    }
    const inView = box.top < height * reach
    if (inView && speed < 1.5) start()
  }

  let lastY = window.scrollY, lastTime = performance.now(), settled = null
  window.addEventListener("scroll", () => {
    if (started) return
    const now = performance.now()
    const speed = Math.abs(window.scrollY - lastY) / Math.max(now - lastTime, 1)  // pixels per millisecond
    lastY = window.scrollY
    lastTime = now
    check(0.85, speed)
    clearTimeout(settled)
    settled = setTimeout(() => check(0.95, 0), 90)
  }, {passive: true})

  // Turning a phone or resizing the window can bring the text into view without scrolling
  window.addEventListener("resize", () => {
    clearTimeout(settled)
    settled = setTimeout(() => check(0.95, 0), 90)
  })

  // Wait for the font, so the words don't change shape partway through
  const wait = new Promise(resolve => setTimeout(resolve, 1200))
  Promise.race([font, wait]).then(() => check(1, 0), () => check(1, 0))

  // Browsers can keep the page as you left it for the Back button, so get it ready to play again
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
    if (started) finish()
    started = false
    root.classList.add("intro-waiting")
  })
  window.addEventListener("pageshow", event => { if (event.persisted) check(1, 0) })
})

/* SELECTED WORK (homepage) */

// The heading rises into place, then the projects fade up one by one
$(document).ready(function(){
  const list = document.querySelector(".work-list")
  if (!arriving || !document.querySelector(".hero") || !list) return

  // Settings, in milliseconds
  const headStart = 300  // from the heading to the first project
  const gap = 70         // between projects
  const duration = 750

  const title = list.querySelector("h4"), titleHTML = title.innerHTML
  const items = [...list.querySelectorAll("li")]
  const inside = element => element === title ? title : element.querySelector("a")
  let running = [], lastStart = -Infinity, firstStart = -Infinity

  const show = element => { inside(element).style.opacity = "" }

  const play = element => {
    show(element)
    if (element === title) {
      firstStart = performance.now() + headStart
      title.replaceChildren(...title.textContent.trim().split(/(\s+)/).map(part => part.trim() ? wrap(part, "") : part))
      const words = [...title.children].flatMap((edge, i) => rise(edge.firstChild, i * 60))
      running.push(...words)
      Promise.all(words.map(animation => animation.finished)).then(() => { title.innerHTML = titleHTML }, () => {})
      return
    }
    const now = performance.now()
    lastStart = Math.max(now, firstStart, lastStart + gap)
    const fade = inside(element).animate(
      [{opacity: 0, transform: "translateY(18px)"}, {opacity: 1, transform: "translateY(0)"}],
      {fill: "both", delay: lastStart - now, duration, easing: "cubic-bezier(.22,1,.36,1)"}
    )
    running.push(fade)
    fade.finished.then(() => fade.cancel(), () => {})
  }

  const hide = () => [title, ...items].forEach(element => { inside(element).style.opacity = 0 })
  const arrivals = watchFor([title, ...items], 8, play, show)
  hide()
  arrivals.start()

  // Play again when coming back with the Back button
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    lastStart = firstStart = -Infinity
    title.innerHTML = titleHTML
    hide()
  })
  window.addEventListener("pageshow", event => { if (event.persisted) arrivals.start() })
})

/* SCROLL GRAPHIC (homepage) */

// Fades out once someone starts scrolling, and draws itself again back at the very top
$(document).ready(function(){
  const graphic = document.querySelector("#anim-scroll")
  if (!graphic) return

  const replay = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const animation = bodymovin.getRegisteredAnimations().find(item => item.wrapper === graphic)
    if (animation) animation.goToAndPlay(0, true)
  }

  const update = () => {
    const hidden = root.classList.contains("scrolled")
    if (!hidden && window.scrollY > 20) root.classList.add("scrolled")
    if (hidden && window.scrollY <= 1) {
      replay()
      root.classList.remove("scrolled")
    }
  }
  window.addEventListener("scroll", update, {passive: true})
  update()
})

/* CURRENT YEAR (footer + Selected Work heading) */

$(document).ready(function(){
  $(".year").text(new Date().getFullYear())
})

/* INFINITY GRAPHIC (footer) */

let infinityWaits = false  // true while the footer text is still arriving, see below

// Fans out once when it scrolls into view, then flows left to right on hover (one position per tap)
$(document).ready(function(){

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
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
    observer.disconnect()
    clearTimeout(waiting)
    cancelAnimationFrame(frame)
    frame = lastTime = null
    ready = hovering = false
    intro = 0
    rest()
    draw()
  })
  window.addEventListener("pageshow", event => { if (event.persisted) observer.observe(svg) })
})

/* FOOTER (homepage) */

// Each time you arrive at the page: each line draws and its text rises beneath it. Then the infinity graphic
// and Back to top fade up together, and the infinity graphic fans out.
$(document).ready(function(){
  const section = document.querySelector(".details")
  const bottom = document.querySelector("footer")
  if (!arriving || !document.querySelector(".hero") || !section || !bottom) return root.classList.remove("arriving")

  // Settings, in milliseconds
  const columnGap = 90    // between columns, side by side
  const stackedGap = 330  // between blocks, stacked on phones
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
    lastStart = Math.max(now, lastStart + (stacked ? stackedGap : columnGap))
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
    textArrived = Math.max(textArrived, lastStart + textDelay + 480)
    Promise.all(running.map(animation => animation.finished)).then(() => { column.innerHTML = originals[columns.indexOf(column)] }, () => {})
  }

  const showBottomRow = () => {
    const wait = textArrived - performance.now()
    if (wait > 0) return timer = setTimeout(showBottomRow, wait)
    bottomRow.forEach(el => {
      el.style.opacity = ""
      el.animate([{opacity: 0, transform: "translateY(14px)"}, {opacity: 1, transform: "translateY(0)"}], {duration: 1000, easing: "cubic-bezier(.22,1,.36,1)"})
    })
    timer = setTimeout(() => { infinityWaits = false }, 550)
  }

  const hide = () => {
    lastStart = textArrived = -Infinity
    infinityWaits = true
    columns.concat(bottomRow).forEach(el => { el.style.opacity = 0 })
  }

  const arrivals = watchFor(columns, 10, play, column => { column.style.opacity = "" })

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
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
    arrivals.stop()
    bottomObserver.disconnect()
    clearTimeout(timer)
    columns.forEach((column, i) => { column.innerHTML = originals[i] })
    hide()
  })
  window.addEventListener("pageshow", event => { if (event.persisted) watch() })
})
