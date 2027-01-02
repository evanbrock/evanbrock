// Every project page

/* PROJECT PAGES */

// Pictures and extra videos are marked loading="lazy", so they only download as you get near. Browsers each have their
// own idea of near; this makes it about two and a half screens, so they're ready before you reach them.
document.addEventListener("DOMContentLoaded", () => {
  if (!("IntersectionObserver" in window)) return
  const near = new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting).forEach(({target}) => {
    if (target.matches(".clip")) {
      target.preload = "auto"
      clipsBlocked ? useGif(target) : target.load()
    } else target.loading = "eager"
    near.unobserve(target)
  }), {rootMargin: "250% 0px"})
  document.querySelectorAll(".work-list :is([loading=lazy], .clip)").forEach(element => near.observe(element))
})

// Clicked from a list, the opening picture leads and the page follows it: the line under the title rises, then the
// text, pictures and videos each come in as you reach them. Arriving any other way, the title and picture play too.
document.addEventListener("DOMContentLoaded", () => {
  const page = document.querySelector(".project-wrapper.arrives"), title = document.querySelector(".project-title h1")
  if (!arriving || !page || !title) return

  // Settings, in milliseconds
  const wordGap = 45        // between words of the title and the line under it
  const settleWait = 700    // from the opening picture starting to grow to the line under the title
  const afterTitle = 260    // from the title's last word to the line under it
  const pictureAfter = 180  // from that line to the opening picture
  const textGap = 110       // between blocks of text
  const afterHeading = 280  // from a heading to what follows it
  const besideGap = 140     // between pictures side by side
  const belowGap = 220      // between pictures one above the other
  const pictureLength = 1000
  const patience = 2500     // how long to wait for a slow picture before showing as much of it as there is

  const line = document.querySelector(".project-title h2"), hero = document.querySelector("#opening")
  const heads = [title, line, ...page.querySelectorAll(".work-list h2")]
  const pictures = [...(isPicture(hero) ? [hero] : []), ...page.querySelectorAll(".work-list :is(img, .clip)")]
  const following = [line, ...page.querySelectorAll(".project-details nav ul, .project-details p, .project-details blockquote, .work-list h2, .work-list :is(img, .clip), .video_additional, .more")]
  const all = [title, line, hero, ...following.slice(1)]
  const words = new Map(heads.map(head => [head, head.innerHTML]))
  let running = [], late = new Set(), next = -Infinity, lastPicture = null, visit = 0, elements = clickedIn ? following : all

  const show = element => {
    late.delete(element)
    element.style.opacity = ""
  }
  const hide = () => elements.forEach(element => { element.style.opacity = 0 })
  const run = (element, frames, delay, duration, easing) => {
    const animation = element.animate(frames, {fill: "both", delay, duration, easing})
    animation.of = element
    running.push(animation)
    animation.finished.then(() => animation.cancel(), () => {})
  }
  const wholeAgain = head => { if (head.innerHTML !== words.get(head)) head.innerHTML = words.get(head) }

  const turns = takingTurns(patience, picture => late.has(picture))
  const playPicture = (picture, start, gap) => {
    late.add(picture)
    turns.add(picture, start, gap, from => {
      late.delete(picture)
      next = Math.max(next, from + belowGap)
      picture.style.opacity = ""
      if (picture.getBoundingClientRect().bottom > 0) run(picture, uncovering(picture, 1.07, pictureLength, pictureLength + 300), Math.max(from - performance.now(), 0), pictureLength + 300, "linear")
    })
  }

  const play = element => {
    const now = performance.now(), start = Math.max(now, next), delay = start - now
    if (pictures.includes(element)) {
      const box = element.getBoundingClientRect()
      const beside = lastPicture && Math.abs(lastPicture.getBoundingClientRect().top - box.top) < 2
      const from = beside ? Math.max(now, next - belowGap + besideGap) : start
      lastPicture = element
      next = from + belowGap
      return playPicture(element, from, beside ? besideGap : belowGap)
    }
    show(element)
    if (heads.includes(element)) {
      // Words joined by a non-breaking space move as one, so they stay on one line
      element.replaceChildren(...element.textContent.trim().split(/([ \n\t]+)/).map(part => part.trim() ? wrap(part, "") : " "))
      const edges = [...element.children], moves = edges.flatMap((edge, i) => rise(edge.firstChild, delay + i * wordGap))
      moves.forEach(move => { move.of = element })
      running.push(...moves)
      Promise.all(moves.map(move => move.finished)).then(() => wholeAgain(element), () => {})
      next = start + (element === line ? pictureAfter : edges.length * wordGap + (element === title ? afterTitle : afterHeading))
      return
    }
    const big = element.matches(".video_additional, #opening")
    run(element, [{opacity: 0, transform: `translateY(${big ? 28 : 18}px)`}, {opacity: 1, transform: "translateY(0)"}], delay, big ? 1000 : 750, "cubic-bezier(.22,1,.36,1)")
    next = start + (big ? belowGap : textGap)
  }

  // A picture peeking in at the bottom of the screen counts as in view, so there's never an empty space waiting for a scroll
  const isBig = element => element === hero || element.matches("img, .clip, .video_additional")
  const watch = () => watchFor(elements, 8, play, show, () => false, element => isBig(element) ? 0.12 : 0.3, true, element => isBig(element) ? 0.03 : 0.5)
  let arrivals = watch()
  listBusy = () => arrivals.lining() || performance.now() < next + 100
  whileRushing.push(() => late.forEach(show))

  const arrive = opened => {
    const thisVisit = visit
    const font = document.fonts.ready, wait = new Promise(resolve => setTimeout(resolve, 1200))
    const start = () => {
      if (thisVisit !== visit) return
      if (root.classList.contains("late")) return setTimeout(start, 30)  // the opening move is still waiting for the page
      setTimeout(() => {
        if (root.classList.contains("late")) return start()
        if (thisVisit === visit) arrivals.start()
      }, opened ? settleWait : 0)
    }
    Promise.race([font, wait]).catch(() => {}).then(() => navLeads).then(start)
  }
  hide()
  arrive(clickedIn)

  // Leaving: the title and opening picture have to be whole, since they're what moves to the next page
  window.addEventListener("pageswap", () => {
    running.filter(animation => animation.of === title || animation.of === hero).forEach(animation => animation.cancel())
    wholeAgain(title)
    show(title)
    show(hero)
  }, {capture: true})

  // Browsers can keep the page as you left it for the Back and Forward buttons, so get it ready to play again
  whenKept(() => {
    visit++
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    late.clear()
    turns.clear()
    next = -Infinity
    lastPicture = null
    heads.forEach(wholeAgain)
    all.forEach(show)
    if (elements !== following) {
      elements = following
      arrivals = watch()
    }
    hide()
  }, () => arrive(true))
})
