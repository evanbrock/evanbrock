// The text on the debris page. The debris itself is in debris.js.

/* DEBRIS PAGE */

// The small text fades up, then the big line rises word by word. The debris itself works from the start.
document.addEventListener("DOMContentLoaded", () => {
  const section = document.querySelector(".debris")
  if (!arriving || !section) return

  // Settings, in milliseconds
  const headStart = 250  // from the small text to the big line
  const wordGap = 70
  const landing = 600    // from the last word starting to it looking still

  const intro = section.querySelector("p"), line = section.querySelector("h1"), lineHTML = line.innerHTML
  let running = [], next = -Infinity, visit = 0

  const show = element => { element.style.opacity = "" }

  const play = element => {
    const now = performance.now(), start = Math.max(now, next), delay = start - now
    show(element)
    if (element === intro) {
      next = start + headStart
      const fade = intro.animate(
        [{opacity: 0, transform: "translateY(16px)"}, {opacity: 1, transform: "translateY(0)"}],
        {fill: "both", delay, duration: 750, easing: "cubic-bezier(.22,1,.36,1)"}
      )
      running.push(fade)
      fade.finished.then(() => fade.cancel(), () => {})
      return
    }

    // Phones say Tap and computers say Hover, so only the words on show count
    const text = [...line.childNodes].filter(node => node.nodeType === 3 || node.getClientRects().length).map(node => node.textContent).join("")
    const words = text.trim().split(/\s+/).map(word => Object.assign(document.createElement("span"), {textContent: word}))
    line.replaceChildren(...words.flatMap((word, i) => i ? [" ", word] : [word]))

    // Hold each word on the line it's already on
    const tops = words.map(word => word.offsetTop)
    const edges = words.map(word => wrap(word.textContent, ""))
    line.replaceChildren(...edges.flatMap((edge, i) => !i ? [edge] : [tops[i] > tops[i - 1] + 5 ? document.createElement("br") : " ", edge]))

    const moving = edges.flatMap((edge, i) => rise(edge.firstChild, delay + i * wordGap))
    running.push(...moving)
    next = start + (edges.length - 1) * wordGap + landing
    Promise.all(moving.map(animation => animation.finished)).then(() => { line.innerHTML = lineHTML }, () => {})
  }

  const hide = () => [intro, line].forEach(element => { element.style.opacity = 0 })
  const arrivals = watchFor([intro, line], 8, play, show, () => false)
  listBusy = () => arrivals.lining() || performance.now() < next

  // Wait for the font, so the words don't change shape partway through
  const arrive = () => {
    const thisVisit = visit
    const font = document.fonts.load("79px neuemontreal-bold"), wait = new Promise(resolve => setTimeout(resolve, 1200))
    Promise.race([font, wait]).catch(() => {}).then(() => navLeads).then(() => { if (thisVisit === visit) arrivals.start() })
  }
  hide()
  arrive()

  // Play again when coming back with the Back button
  whenKept(() => {
    visit++
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    next = -Infinity
    line.innerHTML = lineHTML
    hide()
  }, () => arrive())
})
