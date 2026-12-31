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

/* PROJECT IMAGE OPENS INTO THE PAGE */

// One picture per project: the same one its page opens on
const projectImages = {
  anything: "images/featured/anything.jpg",
  learner: "images/learner.gif",
  lbyoc: "images/featured/lbyoc.jpg",
  investing: "investing/investing1.gif",
  thevault: "images/2_thevault.gif",
  revolution: "images/featured/revolution.jpg",
  siyw: "images/featured/siyw.jpg",
  baddie: "images/featured/baddie.jpg",
  nba: "images/featured/nba.jpg",
  nyy: "images/featured/nyy.gif",
  rickstaverse: "images/featured/rickstaverse.jpg",
  vice: "images/featured/vice.jpg"
}
const here = location.pathname.replace(/index\.html$/, "").split("/").filter(Boolean).pop() || "home"
const isList = here === "home" || here === "work"  // the two pages projects open from
const canOpen = "onpagereveal" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
const note = {
  set: (key, value) => { try { sessionStorage.setItem(key, value) } catch (error) {} },
  take: key => { try { const value = sessionStorage.getItem(key); sessionStorage.removeItem(key); return value } catch (error) { return null } }
}
let openedFrom = note.take("opening"), cameFrom = note.take("closing")
let wentBack = !!arrival && arrival.type === "back_forward"  // the Back button, not a link to the homepage
const cameBack = canOpen && isList && wentBack && !!cameFrom

// Coming back from a project to a page the browser kept: everything is simply there, nothing plays again.
// Works whichever the browser announces first, the page returning or the image folding up.
let folded = false
const fromProject = () => {
  try { return canOpen && isList && (folded || !!sessionStorage.getItem("closing")) } catch (error) { return folded }
}
window.addEventListener("cameback", () => { folded = true })
window.addEventListener("pagehide", () => { folded = false })

const gifLoops = {nyy: 2240}  // milliseconds

// Forward would return partway down a project you'd scrolled; start at the top so the image has somewhere to land
const settle = transition => {
  history.scrollRestoration = "manual"
  window.scrollTo({top: 0, behavior: "instant"})
  transition.finished.catch(() => {}).then(() => {
    history.scrollRestoration = "auto"
    root.classList.remove("opening", "exact", "centered", "from-grid", "unready", "gif")
  })
}

// A still of the picture you tapped goes along to the project, and fills the frame while a big GIF downloads again
const stillOf = picture => {
  try {
    if (!picture || !picture.complete || !picture.naturalWidth) return ""
    const canvas = document.createElement("canvas"), scale = Math.min(1, 1000 / picture.naturalWidth)
    canvas.width = Math.round(picture.naturalWidth * scale)
    canvas.height = Math.round(picture.naturalHeight * scale)
    canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/jpeg", .85)
  } catch (error) { return "" }
}
// On phones the homepage shows no pictures, so the projects that open on a big GIF get a small still, fetched as the list gets close
const stills = {}
const fetchStills = () => ["learner", "thevault", "investing", "nyy"].forEach(project => {
  if (stills[project]) return
  stills[project] = new Image()
  stills[project].src = `images/stills/${project}.jpg`
})
// The still is only a backup: it lies over the GIF while that loads, and the GIF takes over the moment it can play, even mid-move
const backUp = (still, gif) => {
  const box = document.createElement("div"), layer = new Image(), start = performance.now()
  box.className = "cover"
  gif.className = ""
  layer.className = "still"
  layer.alt = ""
  layer.decoding = "sync"
  layer.src = still
  box.append(gif, layer)
  // Whichever comes first: phones can be slow to say a GIF is "decoded" long after it can play
  new Promise(resolve => {
    if (gif.complete) resolve()
    gif.addEventListener("load", resolve, {once: true})
    gif.decode().then(resolve, () => {})
  }).then(() => {
    if (performance.now() - start < 120) return layer.remove()  // ready before anything showed
    layer.style.opacity = 0
    setTimeout(() => layer.remove(), 400)
  })
  return box
}
const fillWith = (still, picture) => {
  if (!still || picture.complete) return
  picture.style.background = `url(${still}) center / cover`
  picture.addEventListener("load", () => picture.decode().catch(() => {}).then(() => { picture.style.background = "" }), {once: true})
}

let pictureReady = null  // the wait for the video or full picture, shared if you leave and return before it's over

// Arriving on a project: the image grows into place and holds until the video or picture behind it is ready
const openProject = (transition, kept) => {
  const title = document.querySelector(".project-title li"), hero = document.querySelector("#opening")
  if (!title || !hero) return transition.skipTransition()
  // Start the picture on a whole pixel, so its top edge is drawn the same way before and after the fade
  const frame = hero.parentElement, top = frame.getBoundingClientRect().top + scrollY
  frame.style.position = "relative"
  frame.style.top = Math.round(top) - top + "px"
  if (!title.querySelector("span")) {
    const span = document.createElement("span")
    span.style.display = "inline-block"
    span.append(...title.childNodes)
    title.append(span)
  }
  const picture = new URL("../" + projectImages[here], location.href).href
  const centered = note.take("centered") === "yes"
  root.classList.toggle("centered", centered)
  root.classList.toggle("from-grid", note.take("grid") === "yes")
  root.classList.toggle("gif", picture.endsWith(".gif"))
  const still = note.take("still")

  // The page opens on this very file, so nothing needs to cover it
  const backup = centered && still
  if (hero.src === picture && (hero.complete || !backup)) {
    hero.decoding = "sync"
    fillWith(still, hero)
    root.classList.toggle("unready", !hero.complete)
    root.classList.add("opening", "exact")
    settle(transition)
    return
  }

  // Coming back quickly can find the last cover still here, and two would cancel the move
  document.querySelectorAll(".cover").forEach(old => old.remove())
  const image = new Image()
  image.className = "cover"
  image.alt = ""
  image.decoding = "sync"
  image.src = picture
  const cover = backup && !image.complete ? backUp(still, image) : image
  if (cover === image) fillWith(still, image)
  root.classList.toggle("unready", !image.complete)
  if (centered && cover === image && !image.complete) {
    // Still downloading: stay clear until it's ready, then fade in, so it never shows as a broken image
    cover.style.cssText = "opacity:0;transition-duration:.25s"
    image.decode().then(() => { cover.style.opacity = 1; setTimeout(() => { cover.style.transitionDuration = "" }, 300) }).catch(() => {})
  }
  if (hero.matches("img")) {
    cover.style.height = hero.getBoundingClientRect().height + "px"
    hero.after(cover)
  } else hero.append(cover)
  root.classList.add("opening")
  settle(transition)

  // Two sizes of the same GIF: the big one first appears just as the small one starts over, so they stay in step
  const loop = gifLoops[here]
  let began = null
  if (kept) hero.style.visibility = ""
  if (loop && !kept) {
    hero.style.visibility = "hidden"
    image.decode().catch(() => {}).then(() => requestAnimationFrame(() => { began = performance.now() }))
  }
  const inStep = () => new Promise(resolve => {
    if (!loop || kept) return resolve()
    const show = () => { hero.style.visibility = ""; setTimeout(resolve, 200) }
    if (began === null) return show()
    setTimeout(() => requestAnimationFrame(show), loop - (performance.now() - began) % loop)
  })

  const inside = hero.querySelector("iframe")
  const ready = pictureReady = pictureReady || new Promise(resolve => {
    if (inside) inside.addEventListener("load", () => setTimeout(resolve, 1200))
    else if (hero.complete) resolve()
    else hero.addEventListener("load", resolve)
    setTimeout(resolve, 7000)
  })
  const finished = transition.finished.catch(() => {}).then(() => root.classList.remove("opening"))
  Promise.all([ready, finished]).then(inStep).then(() => {
    cover.style.transitionDuration = ""
    cover.style.opacity = 0
    setTimeout(() => cover.remove(), 900)
  })
}

// Phones sometimes show a project before its big picture has arrived. Then the picture you tapped
// holds still where it was, and the same move plays as soon as the page is ready.
let lateOpening = 0
const clearLate = () => {
  lateOpening++
  root.classList.remove("late")
  document.querySelectorAll(".stand-in").forEach(old => old.remove())
}
const openLate = from => {
  clearLate()
  let still = ""
  try { still = sessionStorage.getItem("still") } catch (error) {}
  const turn = lateOpening
  root.classList.add("late")
  if (from) {
    const picture = new Image()
    picture.className = "stand-in"
    picture.alt = ""
    picture.decoding = "sync"
    picture.src = new URL("../" + projectImages[here], location.href).href
    fillWith(still, picture)
    picture.style.cssText += `;left:${from[0]}px;top:${from[1]}px;width:${from[2]}px;height:${from[3]}px`
    root.append(picture)
  }
  const go = () => {
    if (turn !== lateOpening) return
    if (!document.querySelector("#opening")) return clearLate()
    const move = document.startViewTransition(() => {
      if (turn !== lateOpening) return
      clearLate()
      openProject(move, false)
    })
    move.ready.catch(() => {})
    move.finished.catch(() => {})
  }
  if (document.readyState !== "loading") return go()
  document.addEventListener("DOMContentLoaded", go, {once: true})
  setTimeout(() => { if (turn === lateOpening && document.readyState === "loading") clearLate() }, 3000)
}

// A project's link on the homepage or in the Selected Work grid
const linkTo = project => document.querySelector(here === "work" ? `.project a[href="../${project}/"]` : `.work-list a[href="${project}/"]`)
const projectOf = link => link.getAttribute("href").replace(/^\.\.\/|\/$/g, "")
const spotOf = link => (link.closest(".project") || link).getBoundingClientRect()

// Back on the homepage it folds up beside its title, and on Selected Work into its picture, right where you left it
const closeProject = (transition, project) => {
  const link = linkTo(project)
  if (!link) return transition.skipTransition()
  lastClosed = project
  dispatchEvent(new Event("cameback"))
  root.classList.remove("restoring", "intro-waiting", "arriving")
  let place = null
  try { place = sessionStorage.getItem("place " + here + " " + project) } catch (error) {}
  if (place !== null) {
    // Hold the title still while the page above it settles, unless you start scrolling
    const start = performance.now()
    let holding = true
    ;["wheel", "touchstart", "keydown"].forEach(type => window.addEventListener(type, () => { holding = false }, {once: true, passive: true}))
    const hold = () => {
      if (!holding) return
      const off = spotOf(link).top - Number(place)
      if (Math.abs(off) > 0.5) window.scrollBy({top: off, behavior: "instant"})
      if (performance.now() - start < 500) requestAnimationFrame(hold)
    }
    hold()
  }
  current = transition
  root.classList.add("closing")
  root.classList.toggle("from-grid", here === "work")
  nameLink(link)
  transition.finished.catch(() => {}).then(() => {
    if (current !== transition) return  // already on the way somewhere else
    root.classList.remove("closing", "from-grid")
    unnameLink(link)
  })
}

// In the grid the picture is already there, so that's what grows. Its title fades with
// everything else. The hover outline clears first.
const nameCard = card => {
  const picture = card.querySelector("img")
  card.getAnimations({subtree: true}).forEach(animation => animation.cancel())
  card.querySelectorAll("img, h4, p").forEach(part => { part.style.opacity = "" })
  picture.style.transition = "none"
  picture.style.outline = "0px solid rgba(91, 114, 226, 0)"  // not "none", which turns it white on its way back
  picture.style.viewTransitionName = "shot"
}
const unnameCard = card => {
  const picture = card.querySelector("img")
  picture.style.viewTransitionName = picture.style.transition = picture.style.outline = ""
}
const isNamed = link => {
  const card = link.closest(".project")
  return !!(card ? card.querySelector("img") : link).style.viewTransitionName
}

const nameLink = link => {
  if (link.closest(".project")) return nameCard(link.closest(".project"))
  const holder = link.querySelector(".thumb"), thumb = holder && holder.firstChild
  link.style.viewTransitionName = "title"
  if (!thumb) return
  const room = innerWidth - link.getBoundingClientRect().right > thumb.offsetWidth * 1.3
  if (!room || !matchMedia("(hover: hover)").matches) {
    // Phones, or no space beside the title: it grows out of the exact middle of the title, with no small image to load
    root.classList.add("centered")
    holder.classList.add("center")
    // iPhones keep this page as you left it, so on Back clear the old position before measuring again
    holder.style.left = holder.style.top = "0px"
    const box = link.getBoundingClientRect(), from = holder.getBoundingClientRect()
    holder.style.left = box.left + box.width / 2 - from.width / 2 - from.left + "px"
    holder.style.top = box.top + box.height / 2 - from.height / 2 - from.top + "px"
    holder.style.viewTransitionName = "shot"
    return
  }
  if (!thumb.src) thumb.src = projectImages[link.getAttribute("href").replace("/", "")]
  thumb.style.cssText += ";transition:none;opacity:1;clip-path:none;transform:none"
  thumb.style.viewTransitionName = "shot"
}
const unnameLink = link => {
  if (link.closest(".project")) return unnameCard(link.closest(".project"))
  const holder = link.querySelector(".thumb"), thumb = holder && holder.firstChild
  link.style.viewTransitionName = ""
  if (!thumb) return
  root.classList.remove("centered")
  holder.classList.remove("center")
  holder.style.cssText = ""
  thumb.style.viewTransitionName = ""
  thumb.getBoundingClientRect()
  thumb.style.transition = thumb.style.opacity = thumb.style.clipPath = thumb.style.transform = ""
}

let current = null, leaving = false
const tidy = () => document.querySelectorAll(".work-list li a, .project > a").forEach(link => { if (isNamed(link)) unnameLink(link) })

const leaveFor = (link, project) => {
  // Works even if the last move is still playing
  current = null
  leaving = true
  tidy()
  root.classList.remove("closing", "from-grid")
  note.set("opening", project)
  note.set("place " + here + " " + project, spotOf(link).top)
  note.set("grid", here === "work" ? "yes" : "")
  nameLink(link)
  const centered = root.classList.contains("centered")
  note.set("centered", centered ? "yes" : "")
  // Where the picture is on screen, in case the project has to pick up the move late
  const picture = (link.closest(".project") || link).querySelector("img"), box = picture && !centered && picture.getBoundingClientRect()
  note.set("still", box ? stillOf(picture) : centered ? stillOf(stills[project]) : "")
  note.set("from", box ? JSON.stringify([box.left, box.top, box.width, box.height]) : "")
}

// The Forward button: find the project it leads to, and open it from its title just like a click
let lastClosed = null, revealed = false
const goForward = event => {
  const going = event.activation
  if (going && going.navigationType !== "traverse") return
  const project = going && going.entry && going.entry.url
    ? new URL(going.entry.url).pathname.replace(/index\.html$/, "").split("/").filter(Boolean).pop()
    : lastClosed  // browsers that don't say where they're going: the project you just came back from
  const link = projectImages[project] && linkTo(project)
  if (!link || (leaving && !going)) return
  const box = spotOf(link)
  if (box.bottom > 0 && box.top < innerHeight) leaveFor(link, project)
}

if (canOpen) {
  document.addEventListener("click", event => {
    const link = event.target.closest(here === "work" ? ".project a" : ".work-list li a")
    if (!isList || !link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const project = projectOf(link)
    if (!projectImages[project]) return
    leaveFor(link, project)
  })
  window.addEventListener("pageswap", event => {
    if (event.viewTransition) event.viewTransition.ready.catch(() => {})
    if (isList) return goForward(event)
    if (!projectImages[here]) return
    note.set("closing", here)
    const hero = document.querySelector("#opening"), title = document.querySelector(".project-title li")
    if (!hero || !title) return
    if (!title.querySelector("span")) title.innerHTML = `<span style="display:inline-block">${title.innerHTML}</span>`
    // If the opening move is still playing, let go of it first. A picture still covering the page is the one that shrinks.
    root.classList.remove("opening", "exact", "centered", "from-grid")
    root.classList.toggle("covered", hero.matches("img") && !!document.querySelector(".cover"))
    const box = hero.getBoundingClientRect()
    if (box.bottom > 80 && box.top < innerHeight) root.classList.add("closing")
  })
  window.addEventListener("pagereveal", event => {
    // A page kept for the Back button doesn't run its scripts again, so check the notes here too
    openedFrom = openedFrom || note.take("opening")
    cameFrom = cameFrom || note.take("closing")
    const opening = openedFrom === here, closing = isList && wentBack && cameFrom
    const kept = revealed, clicked = !wentBack
    clearLate()
    const from = opening ? JSON.parse(note.take("from") || "null") : null
    revealed = true
    wentBack = true  // from here on, this page can only reappear by going Back or Forward
    const project = cameFrom
    openedFrom = cameFrom = null
    current = null
    leaving = false
    root.classList.remove("closing", "opening", "exact", "from-grid", "covered", "unready", "gif")
    tidy()
    const late = opening && projectImages[here] && !document.querySelector("#opening")
    if (!event.viewTransition) {
      if (opening && clicked && projectImages[here]) openLate(from)
      return
    }
    event.viewTransition.ready.catch(() => {})
    event.viewTransition.finished.catch(() => {})
    if (late) {
      event.viewTransition.skipTransition()
      return openLate(from)
    }
    if (opening && projectImages[here]) openProject(event.viewTransition, kept)
    else if (closing) closeProject(event.viewTransition, project)
    else event.viewTransition.skipTransition()
  })
}

/* SMALL IMAGES BESIDE THE TITLES (homepage) */

document.addEventListener("DOMContentLoaded", () => {
  const list = document.querySelector(".work-list"), thumbs = list ? [...list.querySelectorAll(".thumb img")] : []
  if (!thumbs.length) return
  const picture = thumb => projectImages[thumb.closest("a").getAttribute("href").replace("/", "")]
  const load = thumb => { if (!thumb.src) thumb.src = picture(thumb) }

  if ("IntersectionObserver" in window && (innerWidth < 1100 || !window.matchMedia("(hover: hover)").matches)) {
    const close = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      close.disconnect()
      fetchStills()
    }, {rootMargin: "900px 0px"})
    close.observe(list)
  }

  // Fetched as the list gets close, one at a time with the GIFs last, and only where there's a mouse
  if (window.matchMedia("(any-hover: hover)").matches && "IntersectionObserver" in window) {
    const near = new IntersectionObserver(async entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      near.disconnect()
      const isGif = thumb => picture(thumb).endsWith(".gif")
      for (const thumb of [...thumbs].sort((a, b) => isGif(a) - isGif(b))) {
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
    link.addEventListener("touchstart", () => { new Image().src = picture(thumb) }, {passive: true, once: true})
  })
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
    // Smooth scrolling for links to a spot on this same page. The address stays as it is.
    const goTo = hash => {
      const spot = $({y: window.scrollY})
      const stop = () => spot.stop()
      spot.animate({y: $(hash).offset().top}, {
        duration: 800,  // milliseconds
        step: y => window.scrollTo({top: y, behavior: "instant"}),
        always: () => ["wheel", "touchstart"].forEach(type => window.removeEventListener(type, stop))
      })
      // Scrolling by hand partway takes over
      ;["wheel", "touchstart"].forEach(type => window.addEventListener(type, stop, {passive: true}))
    }

    $("a").each(function(){
      const samePage = this.origin === location.origin && this.pathname === location.pathname
      if (!this.hash || !samePage) return

      this.addEventListener("click", event => {
        event.preventDefault()
        goTo(this.hash)
      })

      // iPhones can use up the first tap on a link, so this goes by the finger itself. A swipe doesn't count.
      let finger = null
      this.addEventListener("touchstart", event => {
        const touch = event.touches[0]
        finger = event.touches.length === 1 ? {x: touch.clientX, y: touch.clientY} : null
      }, {passive: true})
      this.addEventListener("touchmove", event => {
        const touch = event.touches[0]
        if (finger && Math.hypot(touch.clientX - finger.x, touch.clientY - finger.y) > 10) finger = null
      }, {passive: true})
      this.addEventListener("touchcancel", () => { finger = null })
      this.addEventListener("touchend", event => {
        if (!finger) return
        finger = null
        event.preventDefault()  // so it doesn't also count as a click
        goTo(this.hash)
      })
    })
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
root.classList.toggle("arriving", arriving && !cameBack)  // hides the list and footer before the page draws, see style.css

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

/* MAIN NAV */

// Home, Selected Work and Info rise into place one by one, on the first page of a visit only. After that the
// nav is simply there, until the tab is closed.
let navFirst = false
try {
  navFirst = arriving && !sessionStorage.getItem("visited")
  sessionStorage.setItem("visited", "yes")
} catch (error) {}
root.classList.toggle("nav-waiting", navFirst)  // hides the nav before the page draws, see style.css

// The page's own opening text waits for this, so the nav leads
const navLeads = !navFirst ? Promise.resolve() : new Promise(resolve => {
  const gap = 240   // milliseconds between lines
  const lead = 700  // milliseconds from the nav starting to the text below it

  $(document).ready(function(){
    const play = () => {
      root.classList.remove("nav-waiting")
      setTimeout(resolve, lead)
      if (window.scrollY > 20) return
      document.querySelectorAll("header nav li").forEach((line, i) => {
        const link = line.querySelector("a")
        if (!link) return
        line.style.clipPath = `inset(0 -.35em ${getComputedStyle(line).paddingBottom})`
        const moving = rise(link, i * gap)
        Promise.all(moving.map(animation => animation.finished)).then(() => {
          moving.forEach(animation => animation.cancel())
          line.style.clipPath = ""
        }, () => {})
      })
    }
    // Wait for the font, so the words don't change shape partway through
    const font = document.fonts.load("18px neuemontreal-regular"), wait = new Promise(done => setTimeout(done, 1200))
    Promise.race([font, wait]).then(play, play)
  })
})

/* FAST SCROLLING */

// When someone flicks down the page, whatever they pass is simply there, and the footer comes in at once.
// Speeds are in screens per second, so it feels the same on a phone and a big monitor.
const fast = 3.5, slow = 1.4  // it counts as a flick above "fast", until it drops below "slow"
let rushing = false, lastRush = -Infinity
const whileRushing = []       // called on every scroll during a flick, with how far ahead to show things, in pixels
const justRushed = () => performance.now() - lastRush < 700

let trail = [], trailY = window.scrollY, trailTime = -Infinity, firstMove = true
window.addEventListener("scroll", () => {
  const now = performance.now(), y = window.scrollY, screen = window.innerHeight
  // Measured over the last few moments, since phones report scrolling unevenly
  if (now - trailTime > 120) {
    trail = [{y: trailY, time: now - 16}]
    rushing = false
  }
  // The browser putting you back where you were after a refresh isn't a flick
  const putBack = root.classList.contains("restoring") || (firstMove && returning)
  const jump = Math.abs(y - trailY) > screen
  firstMove = false
  trail.push({y, time: now})
  trail = trail.filter(point => now - point.time < 90)
  trailY = y
  trailTime = now
  if (putBack) return trail = [{y, time: now}]

  const span = now - trail[0].time
  const speed = Math.abs(y - trail[0].y) / Math.max(span, 1)  // pixels per millisecond
  const screens = speed * 1000 / screen
  if (jump || (span >= 30 && screens > fast)) rushing = true
  else if (screens < slow) rushing = false
  if (!rushing) return
  lastRush = now
  whileRushing.forEach(show => show(Math.min(speed * 120, screen)))
}, {passive: true})

/* SECTIONS IN ORDER */

// The sections take turns down the page: each waits while the one above it is on screen and still arriving
let introBusy = () => false, listBusy = () => false

// Calls play(element) as each one comes into view, in order, or show(element) for any already above you.
// While busy() says the section above is still going, they line up and wait.
// bottomEdge is how far up the screen (in %) they start while scrolling. Once the page is still, anything
// at least half visible starts too, so nothing is missing at the bottom of the screen.
// amount says how much of an element has to be on screen, 0 to 1. With skip, a flick shows elements without playing them.
const watchFor = (elements, bottomEdge, play, show, busy, amount = () => 0.3, skip = true, still = () => 0.5) => {
  let waiting = [], inView = [], timer = null, resting = null
  const visible = element => {  // how much of its text is on screen, 0 to 1
    const box = element.getBoundingClientRect(), style = getComputedStyle(element)
    const top = box.top + parseFloat(style.paddingTop), bottom = box.bottom - parseFloat(style.paddingBottom)
    return Math.max(Math.min(bottom, window.innerHeight) - Math.max(top, 0), 0) / Math.max(bottom - top, 1)
  }
  const done = element => {
    waiting = waiting.filter(other => other !== element)
    inView = inView.filter(other => other !== element)
    observer.unobserve(element)
  }
  const playNext = () => {
    clearTimeout(timer)
    if (!inView.length) return
    if (busy()) return timer = setTimeout(playNext, 30)
    const next = elements.filter(element => inView.includes(element) && visible(element) > 0)
    inView = []
    next.forEach(element => { done(element); play(element) })
  }
  const atRest = () => {
    if (!waiting.length || root.classList.contains("restoring")) return
    waiting.forEach(element => { if (!inView.includes(element) && visible(element) >= still(element)) inView.push(element) })
    playNext()
  }
  const waitForRest = () => {
    clearTimeout(resting)
    if (waiting.length) resting = setTimeout(atRest, 150)
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      inView = inView.filter(element => element !== entry.target)
      if (entry.isIntersecting && entry.intersectionRatio >= amount(entry.target) - 0.01 && waiting.includes(entry.target)) inView.push(entry.target)
    })
    // A beat, so every section has said what's in view before any of them starts
    clearTimeout(timer)
    timer = setTimeout(playNext, 20)
  }, {rootMargin: `0px 0px -${bottomEdge}% 0px`, threshold: [...new Set(elements.map(amount))]})
  const checkAbove = () => {
    if (!waiting.length || root.classList.contains("restoring")) return
    waiting
      .filter(element => { const box = element.getBoundingClientRect(); return box.bottom < box.height * 0.3 })
      .forEach(element => { done(element); show(element) })
  }
  if (skip) whileRushing.push(ahead => {
    if (!waiting.length) return
    waiting.filter(element => {
      const box = element.getBoundingClientRect()
      return box.height && box.top < window.innerHeight + ahead
    }).forEach(element => { done(element); show(element) })
  })
  window.addEventListener("scroll", () => { checkAbove(); waitForRest() }, {passive: true})
  window.addEventListener("resize", waitForRest)
  return {
    start: () => { waiting = [...elements]; checkAbove(); waiting.forEach(element => observer.observe(element)); waitForRest() },
    stop: () => { waiting = []; inView = []; clearTimeout(timer); clearTimeout(resting); observer.disconnect() },
    lining: () => inView.length > 0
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
const introWaits = !cameBack && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
root.classList.toggle("intro-waiting", introWaits)  // hides the text before the page draws, see style.css

$(document).ready(function(){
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
  Promise.race([font, wait]).catch(() => {}).then(() => navLeads).then(() => check(1, 0))

  // Browsers can keep the page as you left it for the Back button, so get it ready to play again
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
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
  })
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return
    if (size() !== lastSize) setLines()
    if (fromProject()) simplyThere()
    else check(1, 0)
  })
})

/* SELECTED WORK (homepage) */

// The heading rises into place, then the projects fade up one by one
$(document).ready(function(){
  const list = document.querySelector(".work-list")
  if (!arriving || cameBack || !document.querySelector(".hero") || !list) return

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
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    lastStart = firstStart = -Infinity
    title.innerHTML = titleHTML
    hide()
  })
  window.addEventListener("pageshow", event => { if (event.persisted) fromProject() ? simplyThere() : arrivals.start() })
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

/* SELECTED WORK PAGE */

// The heading rises word by word and the years follow. Then each project's picture uncovers from the top down,
// left then right, with its title fading up as the picture lands.
$(document).ready(function(){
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

  const heading = document.querySelector(".work h3"), years = document.querySelector(".work p"), headingHTML = heading.innerHTML
  const cards = [...grid.querySelectorAll(".project")], last = document.querySelector(".work-list li")
  const elements = [heading, years, ...cards, last]
  const parts = element => cards.includes(element) ? [...element.querySelectorAll("img, h4, p")] : [element === last ? element.querySelector("a") : element]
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

  // The picture settles back as it uncovers. The edges are trimmed to match, so it never spills out of its frame.
  const curve = (x1, y1, x2, y2) => x => {
    const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
    let low = 0, high = 1
    for (let i = 0; i < 20; i++) at(x1, x2, (low + high) / 2) < x ? low = (low + high) / 2 : high = (low + high) / 2
    return at(y1, y2, low)
  }
  const opening = curve(.65, 0, .15, 1), settling = curve(.3, 0, .1, 1), settleLength = pictureLength + 250
  const uncover = Array.from({length: 49}, (_, i) => {
    const time = i / 48, scale = 1.1 - 0.1 * settling(time)
    const trim = (1 - 1 / scale) / 2 * 100, open = opening(Math.min(time * settleLength / pictureLength, 1))
    return {transform: `scale(${scale.toFixed(5)})`, clipPath: `inset(${trim.toFixed(3)}% ${trim.toFixed(3)}% ${(trim + (100 - 2 * trim) * (1 - open)).toFixed(3)}% ${trim.toFixed(3)}%)`}
  })

  const loaded = picture => new Promise(resolve => {
    picture.decode().then(resolve, resolve)
    setTimeout(() => {
      if (picture.naturalWidth) return resolve()
      picture.addEventListener("load", resolve)
      picture.addEventListener("error", resolve)
    }, patience)
  })
  const playCard = (card, start) => {
    const [picture, ...text] = parts(card), thisVisit = visit
    const wait = () => Math.max(start - performance.now(), 0)
    const reveal = () => {
      if (thisVisit !== visit || !late.delete(card)) return
      picture.style.opacity = ""
      if (picture.getBoundingClientRect().bottom > 0) run(picture, uncover, wait(), settleLength, "linear")
    }
    late.add(card)
    text.forEach(part => fadeUp(part, wait() + titleAfter, 14))
    loaded(picture).then(reveal)
  }

  const play = element => {
    const now = performance.now()
    if (cards.includes(element)) {
      const beside = lastCard && lastCard.offsetTop === element.offsetTop
      const start = Math.max(now, next - (beside ? belowGap - besideGap : 0))
      next = start + belowGap
      lastCard = element
      return playCard(element, start)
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
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
    visit++
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    late.clear()
    next = -Infinity
    lastCard = null
    heading.innerHTML = headingHTML
    hide()
  })
  window.addEventListener("pageshow", event => { if (event.persisted) fromProject() ? simplyThere() : arrive() })
})

/* INFO PAGE */

// The opening statement rises word by word and the photo uncovers beside it. Links, bio, experience, awards and
// clients follow in order as you reach them. Side by side, each column keeps its own order; stacked, it's one line.
$(document).ready(function(){
  const bio = document.querySelector(".bio")
  if (!arriving || !bio) return

  // Settings, in milliseconds
  const wordGap = 22      // between words of the opening statement
  const landing = 600     // from its last word starting to it looking still
  const photoAfter = 350  // from the statement starting to the photo, side by side
  const photoLength = 900
  const nextColumn = 180  // from Awards to Selected Clients, side by side
  const steps = {statement: 0, heading: 300, photo: 450, text: 110, link: 70, arrow: 130, row: 70}  // to whatever comes next

  const statement = bio.querySelector("h4"), photo = bio.querySelector("img")
  const awards = document.querySelectorAll(".experience .column-left h4")[0]
  const clients = document.querySelectorAll(".experience .column-right h4")[0]
  const lists = [...document.querySelectorAll(".resume ul")].map(list => [...list.children])
  const together = element => {  // a company, its years and its role move as one
    const row = lists.length ? lists[0].indexOf(element) : -1
    return row < 0 ? [element] : lists.map(list => list[row]).filter(Boolean)
  }

  const kinds = new Map()
  const add = (kind, selector) => document.querySelectorAll(selector).forEach(element => kinds.set(element, kind))
  add("statement", ".bio h4")
  add("link", ".bio li")
  add("photo", ".bio img")
  add("text", ".bio p, .experience p, .logos")
  add("heading", ".experience h4")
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
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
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
  })
  window.addEventListener("pageshow", event => { if (event.persisted) arrive() })
})

/* DEBRIS PAGE */

// The small text fades up, then the big line rises word by word. The debris itself works from the start.
$(document).ready(function(){
  const section = document.querySelector(".debris")
  if (!arriving || !section) return

  // Settings, in milliseconds
  const headStart = 250  // from the small text to the big line
  const wordGap = 70
  const landing = 600    // from the last word starting to it looking still

  const intro = section.querySelector("p"), line = section.querySelector("li"), lineHTML = line.innerHTML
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
  window.addEventListener("pagehide", event => {
    if (!event.persisted) return
    visit++
    arrivals.stop()
    running.forEach(animation => animation.cancel())
    running = []
    next = -Infinity
    line.innerHTML = lineHTML
    hide()
  })
  window.addEventListener("pageshow", event => { if (event.persisted) arrive() })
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

/* FOOTER (every page that animates in) */

// Each time you arrive at the page: each line draws and its text rises beneath it. Then the infinity graphic
// and Back to top fade up together, and the infinity graphic fans out.
$(document).ready(function(){
  const section = document.querySelector(".details")
  const bottom = document.querySelector("footer")
  if (!arriving || !document.querySelector(".hero, .bio, .debris, .work-grid") || !section || !bottom) return root.classList.remove("arriving")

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
