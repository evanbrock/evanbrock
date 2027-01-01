// Info

/* INFO PAGE */

// The opening statement rises word by word and the photo uncovers beside it. Links, bio, experience, awards and
// clients follow in order as you reach them. Side by side, each column keeps its own order; stacked, it's one line.
document.addEventListener("DOMContentLoaded", () => {
  const bio = document.querySelector(".bio")
  if (!arriving || !bio) return

  // Settings, in milliseconds
  const wordGap = 22      // between words of the opening statement
  const landing = 600     // from its last word starting to it looking still
  const photoAfter = 350  // from the statement starting to the photo, side by side
  const photoLength = 900
  const nextColumn = 180  // from Awards to Selected Clients, side by side
  const steps = {statement: 0, heading: 300, photo: 450, text: 110, link: 70, arrow: 130, row: 70}  // to whatever comes next

  const statement = bio.querySelector("h1"), photo = bio.querySelector("img")
  const awards = document.querySelectorAll(".experience .column-left h2")[0]
  const clients = document.querySelectorAll(".experience .column-right h2")[0]
  const lists = [...document.querySelectorAll(".resume ul")].map(list => [...list.children])
  const together = element => {  // a company, its years and its role move as one
    const row = lists.length ? lists[0].indexOf(element) : -1
    return row < 0 ? [element] : lists.map(list => list[row]).filter(Boolean)
  }

  const kinds = new Map()
  const add = (kind, selector) => document.querySelectorAll(selector).forEach(element => kinds.set(element, kind))
  add("statement", ".bio h1")
  add("link", ".bio li")
  add("photo", ".bio img")
  add("text", ".bio p, .experience p, .logos")
  add("heading", ".experience h2")
  add("row", ".resume ul:first-child li, .resume-stacked li")
  const elements = [...kinds.keys()].sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1)

  const originals = new Map([...kinds].filter(([, kind]) => /statement|heading/.test(kind)).map(([element]) => [element, element.innerHTML]))
  let running = [], played = [], line = [], ticking = null, frame = null, visit = 0

  const show = element => together(element).forEach(part => { part.style.opacity = "" })
  const hide = () => elements.forEach(element => together(element).forEach(part => { part.style.opacity = 0 }))

  const onScreen = element => {
    const box = element.getBoundingClientRect(), space = parseFloat(getComputedStyle(element).paddingBottom)
    return box.bottom - space > window.innerHeight * 0.1 && box.top < window.innerHeight
  }

  // When this one should start: after whatever is above it in the same column, if that's still on screen
  const startTime = (element, before) => {
    const now = performance.now(), box = element.getBoundingClientRect()
    const times = played.filter(other => other.next > now).concat(before).map(other => {
      if (!onScreen(other.element)) return now
      const above = other.element.getBoundingClientRect()
      const beside = above.right <= box.left || above.left >= box.right
      if (!beside) return other.next
      if (element === photo && other.element === statement) return other.start + photoAfter
      if (element === clients && other.element === awards) return other.start + nextColumn
      return now
    })
    return Math.max(now, ...times)
  }

  const run = (element, frames, delay, duration, easing) => {
    const animation = element.animate(frames, {fill: "both", delay, duration, easing: easing || "cubic-bezier(.22,1,.36,1)"})
    running.push(animation)
    return animation
  }
  const fadeUp = (element, delay, distance) => {
    const fade = run(element, [{opacity: 0, transform: `translateY(${distance}px)`}, {opacity: 1, transform: "translateY(0)"}], delay, 750)
    fade.finished.then(() => fade.cancel(), () => {})
  }

  // Words can still wrap after a hyphen, so the lines never change
  const words = (element, delay, gap) => {
    const pieces = element.textContent.trim().split(/(\s+)|(?<=\w-)(?=\w)/).filter(Boolean)
    element.replaceChildren(...pieces.map(piece => piece.trim() ? wrap(piece, "") : piece))
    const moving = [...element.children].flatMap((edge, i) => rise(edge.firstChild, delay + i * gap))
    running.push(...moving)
    Promise.all(moving.map(animation => animation.finished)).then(() => { element.innerHTML = originals.get(element) }, () => {})
    return (element.children.length - 1) * gap
  }

  const unframe = () => {
    if (!frame) return
    frame.replaceWith(photo)
    frame = null
  }
  // Uncovers from the bottom up while the picture settles back
  const uncover = start => {
    const space = parseFloat(getComputedStyle(photo).paddingBottom), thisVisit = visit
    photo.style.opacity = 0
    const begin = () => {
      if (thisVisit !== visit) return
      const delay = Math.max(start - performance.now(), 0)
      frame = document.createElement("span")
      frame.style.cssText = `display:block;max-width:${photo.offsetWidth}px`
      photo.replaceWith(frame)
      frame.append(photo)
      photo.style.opacity = ""
      photo.style.transformOrigin = `50% calc(50% - ${space / 2}px)`
      const glide = "cubic-bezier(.65,0,.15,1)"
      const opening = run(frame, [{clipPath: `inset(calc(100% - ${space}px) 0 ${space}px 0)`}, {clipPath: `inset(0 0 ${space}px 0)`}], delay, photoLength, glide)
      const settling = run(photo, [{transform: "scale(1.12)"}, {transform: "scale(1)"}], delay, photoLength + 300, "cubic-bezier(.3,0,.1,1)")
      Promise.all([opening.finished, settling.finished]).then(() => {
        settling.cancel()
        photo.style.transformOrigin = ""
        unframe()
      }, () => {})
    }
    photo.decode().then(begin, begin)
  }

  // They wait in line and start one after another, so scrolling on never leaves you waiting for something you've passed
  const play = element => {
    line.push(element)
    line.sort((a, b) => elements.indexOf(a) - elements.indexOf(b))
    if (!ticking) ticking = requestAnimationFrame(tick)
  }
  const tick = () => {
    const before = []
    line = line.filter(element => {
      if (element.getBoundingClientRect().bottom <= 0) return show(element)
      const start = startTime(element, before)
      if (start <= performance.now() + 16) return begin(element, start)
      before.push({element, start: Infinity, next: Infinity})
      return true
    })
    ticking = line.length ? requestAnimationFrame(tick) : null
  }

  const begin = (element, start) => {
    const kind = kinds.get(element), delay = Math.max(start - performance.now(), 0)
    let length = steps[kind]
    if (kind !== "photo") show(element)
    if (kind === "statement") length = words(element, delay, wordGap) + landing
    if (kind === "heading") words(element, delay, 60)
    if (kind === "photo") uncover(start)
    if (kind === "text") fadeUp(element, delay, 16)
    if (kind === "row") together(element).forEach(part => fadeUp(part, delay, 18))
    if (kind === "link") {
      const arrow = element.querySelector(".red"), link = element.querySelector("a")
      if (!arrow || !link) fadeUp(element, delay, 14)
      else {
        length = steps.arrow
        arrow.style.display = "inline-block"
        const slide = run(arrow, [{opacity: 0, transform: "translateX(-14px)"}, {opacity: 1, transform: "translateX(0)"}], delay, 700)
        slide.finished.then(() => { slide.cancel(); arrow.style.display = "" }, () => {})
        const fade = run(link, [{opacity: 0}, {opacity: 1}], delay + 50, 600, "ease-out")
        fade.finished.then(() => fade.cancel(), () => {})
      }
    }
    played.push({element, start, next: start + length})
  }

  const arrivals = watchFor(elements, 8, play, show, () => false, element => element === photo ? 0.3 : 0.12)
  whileRushing.push(() => {
    line.forEach(show)
    line = []
  })
  listBusy = () => arrivals.lining() || line.some(onScreen) || played.some(({element, next}) => {
    const box = element.getBoundingClientRect()
    return performance.now() < next + 250 && box.bottom > 0 && box.top < window.innerHeight
  })

  // Wait for the font, so the words don't change shape partway through
  const arrive = () => {
    const thisVisit = visit, start = () => { if (thisVisit === visit) arrivals.start() }
    const font = document.fonts.load("36px neuemontreal-bold"), wait = new Promise(resolve => setTimeout(resolve, 1200))
    Promise.race([font, wait]).catch(() => {}).then(() => navLeads).then(start)
  }
  hide()
  arrive()

  // Play again when coming back with the Back button
  whenKept(() => {
    visit++
    arrivals.stop()
    cancelAnimationFrame(ticking)
    running.forEach(animation => animation.cancel())
    running = []
    played = []
    line = []
    ticking = null
    unframe()
    photo.style.transformOrigin = ""
    originals.forEach((html, element) => { element.innerHTML = html })
    bio.querySelectorAll(".red").forEach(arrow => { arrow.style.display = "" })
    hide()
  }, () => arrive())
})
