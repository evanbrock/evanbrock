// The homepage

/* SMALL IMAGES BESIDE THE TITLES */

document.addEventListener("DOMContentLoaded", () => {
  const list = document.querySelector(".work-list"), thumbs = list ? [...list.querySelectorAll(".thumb > *")].map(asPicture) : []
  if (!thumbs.length) return
  const picture = thumb => fileOf(projectOf(thumb.closest("a")))
  const load = thumb => { if (!thumb.src && !thumb.gif) fill(thumb, picture(thumb)) }

  if ("IntersectionObserver" in window && (innerWidth < 1100 || !window.matchMedia("(hover: hover)").matches)) {
    const close = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      close.disconnect()
      fetchStills()
    }, {rootMargin: "900px 0px"})
    close.observe(list)
  }

  // Fetched as the list gets close, one at a time with the moving ones last, and only where there's a mouse
  if (window.matchMedia("(any-hover: hover)").matches && "IntersectionObserver" in window) {
    const near = new IntersectionObserver(async entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      near.disconnect()
      const moves = thumb => isMoving(picture(thumb))
      for (const thumb of [...thumbs].sort((a, b) => moves(a) - moves(b))) {
        load(thumb)
        if (!thumb.complete) await new Promise(resolve => { thumb.onload = thumb.onerror = resolve })
      }
    }, {rootMargin: "600px 0px"})
    near.observe(list)
  }

  let leaving = null
  const setActive = active => {
    clearTimeout(leaving)
    if (active) load(active)
    thumbs.forEach(thumb => thumb.closest("li").classList.toggle("on", thumb === active))
  }
  thumbs.forEach(thumb => {
    const link = thumb.closest("a")
    link.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") setActive(thumb) })
    // A short wait, so crossing the space between titles doesn't blink
    link.addEventListener("pointerleave", () => { clearTimeout(leaving); leaving = setTimeout(setActive, 90) })
    // Phones: start fetching the image the moment a title is touched
    link.addEventListener("touchstart", () => { isMoving(picture(thumb)) ? fetch(picture(thumb)).catch(() => {}) : new Image().src = picture(thumb) }, {passive: true, once: true})
  })
})

/* HERO HOVER STATE */

// The name leans toward the mouse, easing flat as it scrolls out of view and back into the lean as it returns.
// Phones have no mouse to follow, so the name stays still there.
document.addEventListener("DOMContentLoaded", () => {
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

/* LINE BREAKS */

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

/* THE NAME */

// EVAN BROCK rises into place letter by letter, each line from behind its own invisible edge. After the nav and
// before the intro text, each time you arrive at the top of the page.
const nameLetters = [
  "M396.525 29.2V0.399986H183.405V202H396.525V173.2H217.965V115.6H396.525V86.8H217.965V29.2H396.525Z",
  "M651.857 0.399986L552.785 170.032L453.713 0.399986H413.681L532.625 202H572.945L691.889 0.399986H651.857Z",
  "M856.929 202H895.233L775.713 0.399986H736.545L617.025 202H655.329L683.841 154.192H828.417L856.929 202ZM700.833 125.392L756.129 32.08L811.425 125.392H700.833Z",
  "M1137.9 0.399986V168.88L962.51 0.399986H912.686V202H947.246V33.52L1122.64 202H1172.46V0.399986H1137.9Z",
  "M223.217 334.864C233.873 324.208 239.057 309.808 239.057 294.544C239.057 265.456 224.945 240.4 179.153 240.4H0.592501V442H184.913C230.705 442 250.577 418.384 250.577 383.824C250.577 359.056 240.497 343.792 223.217 334.864ZM35.1525 269.2H170.513C189.521 269.2 204.497 269.2 204.497 297.424C204.497 325.648 189.521 325.648 170.801 325.648H170.513H35.1525V269.2ZM182.033 413.2H35.1525V354.448H182.033C201.041 354.448 216.017 354.448 216.017 383.824C216.017 413.2 201.041 413.2 182.033 413.2Z",
  "M508.989 311.824C508.989 266.896 477.597 240.4 431.805 240.4H273.405V442H307.965V383.248H420.861L457.149 442H497.469L458.877 379.792C489.693 371.152 508.989 347.248 508.989 311.824ZM307.965 269.2H417.405C439.293 269.2 474.429 269.2 474.429 311.824C474.429 354.448 439.293 354.448 417.405 354.448H307.965V269.2Z",
  "M655.714 444.88C744.13 444.88 782.434 405.136 782.434 340.912C782.434 276.976 744.13 237.52 655.714 237.52C567.01 237.52 528.994 276.688 528.994 340.912C528.994 405.424 567.01 444.88 655.714 444.88ZM655.714 416.08C594.37 416.08 563.554 397.072 563.554 340.912C563.554 285.04 594.082 266.32 655.714 266.32C717.346 266.32 747.874 285.328 747.874 340.912C747.874 396.784 717.058 416.08 655.714 416.08Z",
  "M805.744 340.912C805.744 405.424 843.76 444.88 932.464 444.88C1012.53 444.88 1051.7 412.048 1058.32 358.192H1023.47C1017.42 400.816 984.016 416.08 932.464 416.08C874 416.08 840.304 397.072 840.304 340.912C840.304 285.04 873.712 266.32 932.464 266.32C984.304 266.32 1017.42 281.296 1023.47 323.632H1058.03C1051.7 270.064 1012.53 237.52 932.464 237.52C843.76 237.52 805.744 276.688 805.744 340.912Z",
  "M1358.42 240.4H1300.82L1118.81 363.952V240.4H1084.25V442H1118.81V403.12L1204.92 344.656L1310.62 442H1358.42L1232.28 325.936L1358.42 240.4Z"
]
root.classList.toggle("name-waiting", arriving && !cameBack && !root.classList.contains("restoring"))  // hides it before the page draws, see style.css

let nameLeads = Promise.resolve()  // the intro text waits for this

document.addEventListener("DOMContentLoaded", () => {
  const hero = document.querySelector(".hero"), graphic = document.querySelector(".scroll")
  if (!hero || !arriving) return root.classList.remove("name-waiting")

  const lead = 550  // milliseconds from the name starting to the text below it
  let running = [], stand = null, turn = 0

  const make = (name, attributes, parent) => {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name)
    for (const key in attributes) element.setAttribute(key, attributes[key])
    parent.append(element)
    return element
  }

  // Everything in place, with the original picture back
  const finish = () => {
    turn++
    running.forEach(animation => animation.cancel())
    running = []
    if (stand) stand.remove()
    stand = null
    hero.style.visibility = ""
    root.classList.remove("name-waiting")
  }

  const start = () => {
    finish()
    // A copy made of separate letters stands in for the picture while it moves
    const mine = stand = document.createElement("div")
    mine.style.cssText = `position:absolute;left:${hero.offsetLeft}px;top:${hero.offsetTop}px;width:${hero.offsetWidth}px;height:${hero.offsetHeight}px;pointer-events:none`
    const svg = make("svg", {viewBox: "0 0 1359 445", width: "100%", height: "100%", "aria-hidden": "true"}, mine)
    svg.style.display = "block"
    const lines = [[-3, 208], [234, 214]].map(([y, height], n) => {
      make("rect", {x: -30, y, width: 1419, height}, make("clipPath", {id: "name-line-" + n}, svg))
      return make("g", {"clip-path": `url(#name-line-${n})`}, svg)
    })
    hero.after(mine)
    hero.style.visibility = "hidden"

    nameLetters.forEach((d, i) => {
      const line = i < 4 ? 0 : 1
      running.push(make("path", {d, fill: "var(--ink)"}, lines[line]).animate(
        [{transform: "translateY(218px)"}, {transform: "translateY(0px)"}],
        {fill: "both", delay: (i - line * 4) * 35 + line * 90, duration: 1100, easing: "cubic-bezier(.16,1,.3,1)"}))
    })
    if (graphic) running.push(graphic.animate([{opacity: 0}, {opacity: 1}], {fill: "both", delay: 700, duration: 500, easing: "ease-out"}))

    // It leans toward the mouse just as the picture does, so nothing jumps when the picture takes over
    const follow = () => {
      if (stand !== mine) return
      mine.style.transform = hero.style.transform
      requestAnimationFrame(follow)
    }
    follow()

    const thisTurn = turn
    Promise.all(running.map(animation => animation.finished)).then(() => { if (turn === thisTurn) finish() }, () => {})
  }

  const arrive = () => {
    nameLeads = navLeads.then(() => hero.decode().catch(() => {})).then(() => {
      if (!root.classList.contains("name-waiting")) return
      if (window.scrollY > window.innerHeight * 0.5) return finish()
      start()
      return new Promise(resolve => setTimeout(resolve, lead))
    })
  }
  if (root.classList.contains("name-waiting")) arrive()

  window.addEventListener("cameback", finish)
  whileRushing.push(finish)

  // Browsers can keep the page as you left it for the Back button, so get it ready to play again
  whenKept(() => {
    finish()
    if (window.scrollY < window.innerHeight * 0.5) root.classList.add("name-waiting")
  }, () => {
    if (fromProject()) finish()
    else if (root.classList.contains("name-waiting")) arrive()
  })
})

/* INTRO TEXT */

// Rises into place word by word the first time it comes into view, each time you arrive at the page.
// A plus or slash moves with the word before it. Afterwards the original text is put back untouched.
const introWaits = !cameBack && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
root.classList.toggle("intro-waiting", introWaits)  // hides the text before the page draws, see style.css

document.addEventListener("DOMContentLoaded", () => {
  const heading = document.querySelector(".hero") && document.querySelector(".info h3")
  if (!heading) return root.classList.remove("intro-waiting")

  const font = document.fonts.load("48px monumentextended-regular")
  const original = heading.innerHTML
  let running = [], started = false, lastSize = "", settledAt = 0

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

  const gap = 38       // milliseconds between words
  const landing = 600  // from the last word starting to it looking still

  introBusy = () => {
    const box = heading.getBoundingClientRect()
    if (box.bottom <= window.innerHeight * 0.2 || box.top >= window.innerHeight) return false
    return !started || performance.now() < settledAt
  }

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
    settledAt = performance.now() + beat * gap + landing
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

  const simplyThere = () => {
    if (running.length) finish()
    started = true
    settledAt = 0
    root.classList.remove("intro-waiting")
  }
  window.addEventListener("cameback", simplyThere)
  whileRushing.push(ahead => {
    if (!started && heading.getBoundingClientRect().top < window.innerHeight + ahead) simplyThere()
  })

  // Turning a phone or resizing the window can bring the text into view without scrolling
  window.addEventListener("resize", () => {
    clearTimeout(settled)
    settled = setTimeout(() => check(0.95, 0), 90)
  })

  // Wait for the font, so the words don't change shape partway through
  const wait = new Promise(resolve => setTimeout(resolve, 1200))
  Promise.race([font, wait]).catch(() => {}).then(() => navLeads).then(() => nameLeads).then(() => check(1, 0))

  // Browsers can keep the page as you left it for the Back button, so get it ready to play again
  whenKept(() => {
    // Put the words back only if they were still moving. The line breaks are left alone: some browsers
    // can't measure text while the page is leaving, and would set them wrong.
    if (running.length) {
      running.forEach(animation => animation.cancel())
      running = []
      heading.innerHTML = original
      lastSize = ""
    }
    started = false
    root.classList.add("intro-waiting")
  }, () => {
    if (size() !== lastSize) setLines()
    if (fromProject()) simplyThere()
    else nameLeads.then(() => check(1, 0))
  })
})

/* SELECTED WORK */

// The heading rises into place, then the projects fade up one by one
document.addEventListener("DOMContentLoaded", () => {
  const list = document.querySelector(".work-list")
  if (!arriving || cameBack || !document.querySelector(".hero") || !list) return

  // Settings, in milliseconds
  const headStart = 300  // from the heading to the first project
  const gap = 70         // between projects
  const duration = 750

  const title = list.querySelector("h2"), titleHTML = title.innerHTML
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
  const arrivals = watchFor([title, ...items], 8, play, show, () => introBusy())
  listBusy = () => arrivals.lining() || performance.now() < Math.max(firstStart, lastStart) + 400
  hide()
  arrivals.start()

  const simplyThere = () => {
    arrivals.stop()
    ;[title, ...items].forEach(show)
  }
  window.addEventListener("cameback", simplyThere)

  // Play again when coming back with the Back button
  whenKept(() => {
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    lastStart = firstStart = -Infinity
    title.innerHTML = titleHTML
    hide()
  }, () => fromProject() ? simplyThere() : arrivals.start())
})

/* SCROLL GRAPHIC */

// Fades out once someone starts scrolling, and draws itself again back at the very top
document.addEventListener("DOMContentLoaded", () => {
  const graphic = document.querySelector("#anim-scroll")
  if (!graphic) return

  const replay = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const animation = lottie.getRegisteredAnimations().find(item => item.wrapper === graphic)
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
