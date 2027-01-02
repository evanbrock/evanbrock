// Selected Work

/* SELECTED WORK PAGE */

// The heading rises word by word and the years follow. Then each project's picture uncovers from the top down,
// left then right, with its title fading up as the picture lands.
document.addEventListener("DOMContentLoaded", () => {
  const grid = document.querySelector(".work-grid")
  if (!arriving || cameBack || !grid) return

  // Settings, in milliseconds
  const wordGap = 60      // between words of the heading
  const yearsAfter = 160  // from its last word to the years
  const gridAfter = 350   // from the years to the first project
  const besideGap = 100   // between projects side by side
  const belowGap = 200    // from one row to the next
  const pictureLength = 700
  const titleAfter = 380  // from a picture starting to its title
  const patience = 2500   // how long to wait for a slow picture before showing as much of it as there is

  const heading = document.querySelector(".work h1"), years = document.querySelector(".work p"), headingHTML = heading.innerHTML
  const cards = [...grid.querySelectorAll(".project")], last = document.querySelector(".work-list li")
  const elements = [heading, years, ...cards, last]
  const parts = element => cards.includes(element) ? [...element.querySelectorAll("img, .clip, h2, p")] : [element === last ? element.querySelector("a") : element]
  let running = [], late = new Set(), next = -Infinity, lastCard = null, visit = 0

  const show = element => {
    late.delete(element)
    parts(element).forEach(part => { part.style.opacity = "" })
  }
  const hide = () => elements.forEach(element => parts(element).forEach(part => { part.style.opacity = 0 }))

  const run = (element, frames, delay, duration, easing) => {
    const animation = element.animate(frames, {fill: "both", delay, duration, easing})
    running.push(animation)
    animation.finished.then(() => animation.cancel(), () => {})
  }
  const fadeUp = (element, delay, distance) => {
    element.style.opacity = ""
    run(element, [{opacity: 0, transform: `translateY(${distance}px)`}, {opacity: 1, transform: "translateY(0)"}], delay, 750, "cubic-bezier(.22,1,.36,1)")
  }

  const turns = takingTurns(patience, picture => late.has(picture.closest(".project")))
  const playCard = (card, start, gap) => {
    const [picture, ...text] = parts(card)
    late.add(card)
    text.forEach(part => fadeUp(part, Math.max(start - performance.now(), 0) + titleAfter, 14))
    turns.add(picture, start, gap, from => {
      late.delete(card)
      picture.style.opacity = ""
      if (picture.getBoundingClientRect().bottom > 0) run(picture, uncovering(picture, 1.1, pictureLength, pictureLength + 250), Math.max(from - performance.now(), 0), pictureLength + 250, "linear")
    })
  }

  const play = element => {
    const now = performance.now()
    if (cards.includes(element)) {
      const beside = lastCard && lastCard.offsetTop === element.offsetTop
      const start = Math.max(now, next - (beside ? belowGap - besideGap : 0))
      next = start + belowGap
      lastCard = element
      return playCard(element, start, beside ? besideGap : belowGap)
    }
    const start = Math.max(now, next), delay = start - now
    if (element === heading) {
      show(heading)
      heading.replaceChildren(...heading.textContent.trim().split(/(\s+)/).map(part => part.trim() ? wrap(part, "") : " "))
      const edges = [...heading.children], words = edges.flatMap((edge, i) => rise(edge.firstChild, delay + i * wordGap))
      running.push(...words)
      next = start + (edges.length - 1) * wordGap + yearsAfter
      Promise.all(words.map(animation => animation.finished)).then(() => { heading.innerHTML = headingHTML }, () => {})
      return
    }
    fadeUp(parts(element)[0], delay, element === years ? 14 : 18)
    next = start + (element === years ? gridAfter : belowGap)
  }

  // A picture peeking in at the bottom of the screen counts as in view, so there's never an empty space waiting for a scroll
  const isCard = element => cards.includes(element)
  const arrivals = watchFor(elements, 8, play, show, () => false, element => isCard(element) ? 0.15 : 0.3, true, element => isCard(element) ? 0.03 : 0.5)
  listBusy = () => arrivals.lining() || performance.now() < next + 200
  whileRushing.push(() => late.forEach(show))

  // Wait for the font, so the words don't change shape partway through
  const arrive = () => {
    const thisVisit = visit
    const font = document.fonts.load("64px monumentextended-regular"), wait = new Promise(resolve => setTimeout(resolve, 1200))
    Promise.race([font, wait]).catch(() => {}).then(() => navLeads).then(() => { if (thisVisit === visit) arrivals.start() })
  }
  const simplyThere = () => {
    visit++
    arrivals.stop()
    elements.forEach(show)
  }
  hide()
  arrive()
  window.addEventListener("cameback", simplyThere)

  // Play again when coming back with the Back button, unless it's from a project
  whenKept(() => {
    visit++
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    late.clear()
    turns.clear()
    next = -Infinity
    lastCard = null
    heading.innerHTML = headingHTML
    hide()
  }, () => fromProject() ? simplyThere() : arrive())
})
