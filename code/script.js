// Shared by every page. Each page then loads its own file (home.js, work.js, info.js, project.js or debris-text.js)
// and footer.js. They're plain scripts in the <head> on purpose: they set up what's hidden before the page first draws.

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

/* LIGHTER PICTURES */

// Pictures come in two kinds of file, side by side in the same folder with the same name. The original (.jpg, .png, .gif)
// is the backup, and the lighter one (.avif for stills, .mp4 for GIFs) is used wherever the browser can show it.
// Pages choose between stills with <picture>. For the ones made here, this asks the browser once and remembers.
const note = {
  set: (key, value) => { try { sessionStorage.setItem(key, value) } catch (error) {} },
  get: key => { try { return sessionStorage.getItem(key) } catch (error) { return null } },
  take: key => { const value = note.get(key); try { sessionStorage.removeItem(key) } catch (error) {} return value }
}
let showsAvif = note.get("avif") === "yes"
if (!showsAvif) {
  const test = new Image()
  test.onload = () => { showsAvif = true; note.set("avif", "yes") }
  test.src = "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAE1pUHJhdmlmbWlhZm1pZjEAAAEhbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAkZGluZgAAABxkcmVmAAAAAAAAAAEAAAAMdXJsIAAAAAEAAAAOcGl0bQAAAAAAAQAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAgWlwcnAAAABgaXBjbwAAABNjb2xybmNseAACAAIABoAAAAAMY2xsaQDLAEAAAAAUaXNwZQAAAAAAAAACAAAAAgAAAAlpcm90AAAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAAZaXBtYQAAAAAAAAABAAEGgQIDBYaEAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAAVEAAAAeAAAAAW1kYXQAAAAAAAAALhIACgwAAAAABn/8CBAQNCAyDBAB8AH///4gALAT4A=="
}

// iPhones in Low Power Mode don't let videos play by themselves. They say so right away, before the page draws.
let clipsBlocked = false
const isBlocked = error => error.name === "NotAllowedError" || error.name === "NotSupportedError"
const trial = document.createElement("video")
trial.muted = trial.playsInline = true
;(trial.play() || Promise.resolve()).catch(error => { clipsBlocked = isBlocked(error) })

const startClip = clip => {
  if (clip.gif || clip.held || !clip.getAttribute("src")) return
  const playing = clip.play()
  if (playing) playing.catch(error => { if (isBlocked(error)) useGif(clip) })
}
// Clips only play while they're on screen, or nearly
const nearClips = "IntersectionObserver" in window && new IntersectionObserver(entries => entries.forEach(({target, isIntersecting}) => {
  isIntersecting ? startClip(target) : target.pause()
}), {rootMargin: "100% 0px"})

// The backup: the same element shows the original GIF instead
const useGif = clip => {
  const source = clip.getAttribute("src")
  if (clip.gif || !source) return
  clip.gif = new Image()
  clip.gif.onload = () => clip.dispatchEvent(new Event("load"))
  clip.gif.src = clip.poster = source.replace(/\.mp4$/, ".gif")
  clip.removeAttribute("src")
  clip.load()
}

// A clip that answers the same questions as a picture (is it loaded, how big is it), so everything below can treat them alike
const asPicture = element => {
  if (!element || element.tagName !== "VIDEO" || element.decode) return element
  Object.defineProperties(element, {
    complete: {get: () => element.gif ? element.gif.complete : element.readyState >= 2},
    naturalWidth: {get: () => element.gif ? element.gif.naturalWidth : element.videoWidth},
    naturalHeight: {get: () => element.gif ? element.gif.naturalHeight : element.videoHeight}
  })
  element.decode = () => element.complete ? Promise.resolve() : new Promise(resolve => element.addEventListener("load", resolve, {once: true}))
  element.addEventListener("loadeddata", () => element.dispatchEvent(new Event("load")))
  element.addEventListener("error", () => useGif(element))
  if (element.error || clipsBlocked && element.preload !== "none") useGif(element)  // the rest wait until you get near
  if (nearClips) nearClips.observe(element)
  return element
}
const isPicture = element => element.matches("img, .clip")
const fill = (picture, source) => {
  picture.src = source
  if (picture.tagName !== "VIDEO") return
  if (clipsBlocked) useGif(picture)
  else startClip(picture)
}

// When one clip takes over from another, it waits on the very frame the other had reached. Calls matched() once that
// frame is really on screen, and not before, then plays on after "wait" milliseconds.
const holdAt = (clip, moment, wait, matched = () => {}) => {
  if (!moment || clip.tagName !== "VIDEO" || clip.gif) return
  let found = false
  const release = () => { clip.held = false; startClip(clip) }
  const show = () => { if (found) return; found = true; matched(); setTimeout(release, wait) }
  const painted = () => {
    if (clip.requestVideoFrameCallback) clip.requestVideoFrameCallback(show)
    setTimeout(show, 150)
  }
  clip.held = true
  clip.autoplay = false
  clip.pause()
  clip.addEventListener("seeked", painted, {once: true})
  const seek = () => { clip.currentTime = moment % clip.duration || 0 }
  clip.readyState ? seek() : clip.addEventListener("loadedmetadata", seek, {once: true})
  setTimeout(() => { clip.complete ? show() : clip.addEventListener("load", painted, {once: true}) }, 1500)
}

document.addEventListener("DOMContentLoaded", () => document.querySelectorAll(".clip").forEach(asPicture))
// Coming back to a page the browser kept, its clips can be stopped where they were
window.addEventListener("pageshow", event => {
  if (event.persisted && nearClips) document.querySelectorAll(".clip").forEach(clip => { nearClips.unobserve(clip); nearClips.observe(clip) })
})

/* PROJECT IMAGE OPENS INTO THE PAGE */

// One picture per project: the same one its page opens on
const projectImages = {
  anything: "images/featured/anything.jpg",
  learner: "images/learner.mp4",
  lbyoc: "images/featured/lbyoc.jpg",
  investing: "investing/investing1.gif",
  thevault: "images/2_thevault.mp4",
  revolution: "images/featured/revolution.jpg",
  siyw: "images/featured/siyw.jpg",
  baddie: "images/featured/baddie.jpg",
  nba: "images/featured/nba.jpg",
  nyy: "images/featured/nyy.mp4",
  rickstaverse: "images/featured/rickstaverse.jpg",
  vice: "images/featured/vice.jpg"
}
const jpgOnly = ["revolution", "siyw"]  // small enough already, so they have no lighter copy
const fileOf = project => showsAvif && !jpgOnly.includes(project) ? projectImages[project].replace(/\.jpg$/, ".avif") : projectImages[project]
const isMoving = file => /\.(gif|mp4)$/.test(file)
const pictureOf = project => {
  const clip = projectImages[project].endsWith(".mp4"), picture = clip ? document.createElement("video") : new Image()
  if (clip) picture.muted = picture.loop = picture.playsInline = picture.autoplay = true
  else picture.alt = ""
  return asPicture(picture)
}
const here = location.pathname.replace(/index\.html$/, "").split("/").filter(Boolean).pop() || "home"
const isList = here === "home" || here === "work"  // the two pages projects open from
const canOpen = "onpagereveal" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
let openedFrom = note.take("opening"), cameFrom = note.take("closing")
let wentBack = !!arrival && arrival.type === "back_forward"  // the Back button, not a link to the homepage
const clickedIn = canOpen && openedFrom === here  // a project opened from one of the lists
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
    root.classList.remove("opening", "exact", "centered", "from-grid", "unready", "gif", "held", "matched")
  })
}

// A still of the picture you tapped goes along to the project, and fills the frame while a big GIF downloads again
const stillOf = picture => {
  try {
    if (!picture || !picture.complete || !picture.naturalWidth) return ""
    const canvas = document.createElement("canvas"), scale = Math.min(1, 1000 / picture.naturalWidth)
    canvas.width = Math.round(picture.naturalWidth * scale)
    canvas.height = Math.round(picture.naturalHeight * scale)
    canvas.getContext("2d").drawImage(picture.gif || picture, 0, 0, canvas.width, canvas.height)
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
const coverWith = (still, moving) => {
  const box = document.createElement("div"), layer = new Image()
  box.className = "cover"
  moving.className = ""
  layer.className = "still"
  layer.alt = ""
  layer.decoding = "sync"
  layer.src = still
  box.append(moving, layer)
  return {box, layer}
}
const backUp = (still, moving) => {
  const {box, layer} = coverWith(still, moving), start = performance.now()
  // Whichever comes first: phones can be slow to say a GIF is "decoded" long after it can play
  new Promise(resolve => {
    if (moving.complete) resolve()
    moving.addEventListener("load", resolve, {once: true})
    moving.decode().then(resolve, () => {})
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
  const title = document.querySelector(".project-title h1"), hero = asPicture(document.querySelector("#opening"))
  if (!title || !hero) return transition.skipTransition()
  // Start the picture on a whole pixel, so its top edge is drawn the same way before and after the fade
  const frame = hero.closest(".video"), top = frame.getBoundingClientRect().top + scrollY
  frame.style.position = "relative"
  frame.style.top = Math.round(top) - top + "px"
  if (!title.querySelector("span")) {
    const span = document.createElement("span")
    span.style.display = "inline-block"
    span.append(...title.childNodes)
    title.append(span)
  }
  const picture = new URL("../" + fileOf(here), location.href).href
  const centered = note.take("centered") === "yes"
  root.classList.toggle("centered", centered)
  root.classList.toggle("from-grid", note.take("grid") === "yes")
  const still = note.take("still"), moment = Number(note.take("moment"))
  const held = !!(still && moment && !clipsBlocked && picture.endsWith(".mp4"))
  root.classList.toggle("held", held)
  root.classList.toggle("gif", !held && isMoving(picture))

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
  const image = pictureOf(here)
  image.className = "cover"
  image.decoding = "sync"
  fill(image, picture)
  let cover = image, swapped = null
  if (held) {
    // The exact frame you tapped makes the move, and the clip takes over from it in one clean cut, however long it takes to
    // load. Fading between the two would show double wherever they're a frame apart. If it's very late, the frame stays.
    const {box, layer} = coverWith(still, image)
    swapped = new Promise(resolve => {
      holdAt(image, moment, 40, () => {
        layer.remove()
        root.classList.add("matched")
        resolve()
      })
      setTimeout(resolve, 3000)
    })
    cover = box
  } else if (backup && !image.complete) cover = backUp(still, image)
  else fillWith(still, image)
  root.classList.toggle("unready", !held && !image.complete)
  if (centered && cover === image && !image.complete) {
    // Still downloading: stay clear until it's ready, then fade in, so it never shows as a broken image
    cover.style.cssText = "opacity:0;transition-duration:.25s"
    image.decode().then(() => { cover.style.opacity = 1; setTimeout(() => { cover.style.transitionDuration = "" }, 300) }).catch(() => {})
  }
  if (isPicture(hero)) {
    cover.style.height = hero.getBoundingClientRect().height + "px"
    frame.append(cover)
  } else {
    // The player stays clear until it's ready, then fades in on top, so it can never peek out from behind the cover
    hero.append(cover)
    hero.classList.add("waiting")
  }
  root.classList.add("opening")
  settle(transition)

  // Two sizes of the same clip: before the big one appears it catches up with the small one, so they stay in step.
  // GIFs can't be moved along, so there the big one first appears just as the small one starts over.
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
    if (!hero.gif && !image.gif) {
      hero.addEventListener("seeked", show, {once: true})
      setTimeout(show, 600)
      hero.currentTime = (image.currentTime + 0.03) % hero.duration || 0
      return
    }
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
  Promise.all([ready, finished, swapped]).then(inStep).then(() => {
    cover.style.transitionDuration = ""
    if (isPicture(hero)) cover.style.opacity = 0
    hero.classList.remove("waiting")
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
  const still = note.get("still")
  const turn = lateOpening
  root.classList.add("late")
  if (from) {
    const frame = still && Number(note.get("moment"))  // a clip stands still on the frame you tapped
    const picture = frame ? new Image() : pictureOf(here)
    picture.className = "stand-in"
    picture.decoding = "sync"
    frame ? picture.src = still : fill(picture, new URL("../" + fileOf(here), location.href).href)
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
  const clip = link.querySelector(".clip"), moment = Number(note.take("moment"))
  if (clip) holdAt(clip, moment, 900)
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
  const picture = card.querySelector("img, .clip")
  card.getAnimations({subtree: true}).forEach(animation => animation.cancel())
  card.querySelectorAll("img, .clip, h2, p").forEach(part => { part.style.opacity = "" })
  picture.parentElement.classList.toggle("opens", picture.matches(".clip"))
  picture.style.transition = "none"
  picture.style.outline = "0px solid rgba(91, 114, 226, 0)"  // not "none", which turns it white on its way back
  picture.style.viewTransitionName = "shot"
}
const unnameCard = card => {
  const picture = card.querySelector("img, .clip")
  picture.parentElement.classList.remove("opens")
  picture.style.viewTransitionName = picture.style.transition = picture.style.outline = ""
}
const isNamed = link => {
  const card = link.closest(".project")
  return !!(card ? card.querySelector("img, .clip") : link).style.viewTransitionName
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
  if (!thumb.src && !thumb.gif) fill(thumb, fileOf(projectOf(link)))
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
  const picture = (link.closest(".project") || link).querySelector("img, .clip"), box = picture && !centered && picture.getBoundingClientRect()
  // A clip stops the moment it's tapped. Phones are slow to say exactly where a playing one is, and by the time the page
  // changes they know.
  if (box && picture.pause) picture.pause()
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
  // Leaving stops any picture that's still downloading, and Safari shows those as broken. Hide them on the way out, and
  // ask for them again if the page comes back.
  const unfinished = () => [...document.querySelectorAll("img[src]")].filter(picture => !picture.complete || !picture.naturalWidth)
  const stopped = new Set()
  window.addEventListener("pageshow", () => {
    stopped.forEach(picture => {
      const show = () => { picture.style.visibility = "" }
      if (picture.complete && picture.naturalWidth) return show()
      picture.addEventListener("load", show, {once: true})
      if (picture.complete) picture.src = picture.src
    })
    stopped.clear()
  })
  window.addEventListener("pageswap", event => {
    unfinished().forEach(picture => {
      picture.style.visibility = "hidden"
      stopped.add(picture)
    })
    if (event.viewTransition) event.viewTransition.ready.catch(() => {})
    if (isList) {
      goForward(event)
      // The frame a tapped clip stopped on goes along too
      const clip = [...document.querySelectorAll(".clip")].find(clip => clip.style.viewTransitionName)
      if (!clip || clip.gif) return note.set("moment", "")
      clip.pause()
      note.set("moment", clip.currentTime)
      return note.set("still", stillOf(clip))
    }
    if (!projectImages[here]) return
    note.set("closing", here)
    const shown = document.querySelector("video.cover, .cover video") || document.querySelector("video#opening")
    if (shown) shown.pause()
    note.set("moment", shown && !shown.gif ? shown.currentTime : "")
    const hero = document.querySelector("#opening"), title = document.querySelector(".project-title h1")
    if (!hero || !title) return
    if (!title.querySelector("span")) title.innerHTML = `<span style="display:inline-block">${title.innerHTML}</span>`
    // If the opening move is still playing, let go of it first. A picture still covering the page is the one that shrinks.
    root.classList.remove("opening", "exact", "centered", "from-grid")
    root.classList.toggle("covered", isPicture(hero) && !!document.querySelector(".cover"))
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
    root.classList.remove("closing", "opening", "exact", "from-grid", "covered", "unready", "gif", "held", "matched")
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

/* MOON */

// The moon is the switch
document.addEventListener("DOMContentLoaded", () => {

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

// Smooth scrolling for links to a spot on this same page. The address stays as it is.
document.addEventListener("DOMContentLoaded", () => {
  const length = 800  // milliseconds
  let letGo = () => {}  // of the scroll that's already going, if any

  const goTo = hash => {
    const from = window.scrollY, to = document.querySelector(hash).getBoundingClientRect().top + from, start = performance.now()
    letGo()
    let moving = true
    const stop = letGo = () => {
      moving = false
      hands.forEach(type => window.removeEventListener(type, stop))
    }
    const hands = ["wheel", "touchstart"]  // scrolling by hand partway takes over
    hands.forEach(type => window.addEventListener(type, stop, {passive: true}))
    const step = () => {
      if (!moving) return
      const time = Math.min((performance.now() - start) / length, 1)
      window.scrollTo({top: from + (to - from) * (0.5 - Math.cos(time * Math.PI) / 2), behavior: "instant"})
      time < 1 ? requestAnimationFrame(step) : stop()
    }
    requestAnimationFrame(step)
  }

  document.querySelectorAll("a").forEach(link => {
    const samePage = link.origin === location.origin && link.pathname === location.pathname
    if (!link.hash || !samePage) return

    link.addEventListener("click", event => {
      event.preventDefault()
      goTo(link.hash)
    })

    // iPhones can use up the first tap on a link, so this goes by the finger itself. A swipe doesn't count.
    let finger = null
    link.addEventListener("touchstart", event => {
      const touch = event.touches[0]
      finger = event.touches.length === 1 ? {x: touch.clientX, y: touch.clientY} : null
    }, {passive: true})
    link.addEventListener("touchmove", event => {
      const touch = event.touches[0]
      if (finger && Math.hypot(touch.clientX - finger.x, touch.clientY - finger.y) > 10) finger = null
    }, {passive: true})
    link.addEventListener("touchcancel", () => { finger = null })
    link.addEventListener("touchend", event => {
      if (!finger) return
      finger = null
      event.preventDefault()  // so it doesn't also count as a click
      goTo(link.hash)
    })
  })
})

/* PREV AND NEXT WITH ARROW KEYS */

document.addEventListener("keyup", event => {
  const link = document.getElementById({ArrowLeft: "prev", ArrowRight: "next"}[event.key])
  if (link) location.href = link.href
})

/* ARRIVING (homepage) */

// Everything below plays as you reach it, each time you arrive at the page. Anything already above you,
// say after a refresh partway down, is simply there.
const arriving = !window.matchMedia("(prefers-reduced-motion: reduce)").matches && "animate" in Element.prototype && "IntersectionObserver" in window
root.classList.toggle("direct", arriving && !clickedIn)  // a project reached some other way plays its title and picture too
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

// Browsers can keep a page just as you left it for the Back and Forward buttons, without running any of this again.
// Runs reset() as you leave a page that might be kept, and replay() if you return to it.
const whenKept = (reset, replay) => {
  window.addEventListener("pagehide", event => { if (event.persisted) reset() })
  window.addEventListener("pageshow", event => { if (event.persisted) replay() })
}

/* LOGO + SCROLL GRAPHIC */

// Both draw themselves, using the files in this folder (see airbnb.io/lottie)
const folder = new URL(".", document.currentScript.src)
document.addEventListener("DOMContentLoaded", () => {
  const draw = (id, file) => {
    const container = document.getElementById(id)
    if (container) lottie.loadAnimation({container, renderer: "svg", loop: false, path: new URL(file, folder).href})
  }
  draw("anim-logo", "e-b.json")
  draw("anim-scroll", "scroll.json")
})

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

  document.addEventListener("DOMContentLoaded", () => {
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
    let top = box.top + parseFloat(style.paddingTop), bottom = box.bottom - parseFloat(style.paddingBottom)
    if (bottom - top < 1) ({top, bottom} = box)  // a video's frame is nothing but padding, so count all of it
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

/* PICTURES UNCOVERING */

// A picture uncovers from the top down as it settles back. The edges are trimmed to match, so it never spills
// out of its frame, and any space around the picture is left out of it.
const curve = (x1, y1, x2, y2) => x => {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let low = 0, high = 1
  for (let i = 0; i < 20; i++) at(x1, x2, (low + high) / 2) < x ? low = (low + high) / 2 : high = (low + high) / 2
  return at(y1, y2, low)
}
const uncovering = (picture, from, length, settleLength) => {
  const opening = curve(.65, 0, .15, 1), settling = curve(.3, 0, .1, 1), style = getComputedStyle(picture)
  const [top, right, bottom, left] = ["Top", "Right", "Bottom", "Left"].map(side => parseFloat(style["padding" + side]) || 0)
  const wide = picture.offsetWidth - left - right, tall = picture.offsetHeight - top - bottom
  return Array.from({length: 49}, (_, i) => {
    const time = i / 48, scale = from - (from - 1) * settling(time), open = opening(Math.min(time * settleLength / length, 1))
    const x = wide * (1 - 1 / scale) / 2, y = tall * (1 - 1 / scale) / 2
    return {
      transformOrigin: `${left + wide / 2}px ${top + tall / 2}px`,
      transform: `scale(${scale.toFixed(5)})`,
      clipPath: `inset(${(top + y).toFixed(2)}px ${(right + x).toFixed(2)}px ${(bottom + y + (tall - 2 * y) * (1 - open)).toFixed(2)}px ${(left + x).toFixed(2)}px)`
    }
  })
}
const whenLoaded = (picture, patience) => new Promise(resolve => {
  picture.decode().then(resolve, resolve)
  setTimeout(() => {
    if (picture.naturalWidth) return resolve()
    picture.addEventListener("load", resolve)
    picture.addEventListener("error", resolve)
  }, patience)
})

// Pictures appear in the order they're added, however quickly each one loads. A slow one holds up the rest for
// as long as "patience", then they carry on without it. One that's scrolled away or already showing holds up nothing.
const takingTurns = (patience, stillHidden) => {
  let queue = [], timer = null, last = -Infinity
  const holds = turn => performance.now() - turn.since < patience + 100 && turn.picture.getBoundingClientRect().bottom > 0
  const check = () => {
    clearTimeout(timer)
    queue = queue.filter(turn => stillHidden(turn.picture))
    for (const turn of [...queue]) {
      if (!turn.ready) {
        if (holds(turn)) break
        continue
      }
      queue.splice(queue.indexOf(turn), 1)
      last = Math.max(performance.now(), turn.start, last + turn.gap)
      turn.reveal(last)
    }
    if (queue.length) timer = setTimeout(check, 50)
  }
  return {
    add: (picture, start, gap, reveal) => {
      const turn = {picture, start, gap, reveal, since: performance.now(), ready: false}
      queue.push(turn)
      whenLoaded(picture, patience).then(() => { turn.ready = true; if (queue.includes(turn)) check() })
      check()
    },
    clear: () => { queue = []; last = -Infinity; clearTimeout(timer) }
  }
}
