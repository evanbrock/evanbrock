/* LIGHT + DARK */

// Dark unless this visitor has switched to light before. Runs before the page draws, so there's no flash.
const root = document.documentElement
const savedMode = () => {
  try { return localStorage.getItem("mode") } catch (error) { return null }
}
root.classList.toggle("light", savedMode() === "light")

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

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    start()
    svg.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") { hovering = true; start() } })
    svg.addEventListener("pointerleave", () => { hovering = false })
    svg.addEventListener("pointerup", event => { if (event.pointerType !== "mouse") { stopAt = nextStop() + 1; start() } })
  }, {threshold: 0.9})
  observer.observe(svg)
})
