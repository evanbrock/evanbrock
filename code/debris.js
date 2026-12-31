/**
* demo3.js
* http://www.codrops.com
*
* Licensed under the MIT license.
* http://www.opensource.org/licenses/mit-license.php
* 
* Copyright 2019, Codrops
* http://www.codrops.com
*/
{
    // body element
    const body = document.body;

    // helper functions
    const MathUtils = {
        // linear interpolation
        lerp: (a, b, n) => (1 - n) * a + n * b,
        // distance between two points
        distance: (x1,y1,x2,y2) => Math.hypot(x2-x1, y2-y1)
    }

    // calculate the viewport size
    let winsize;
    const calcWinsize = () => winsize = {width: window.innerWidth, height: window.innerHeight};
    calcWinsize();
    // and recalculate on resize
    window.addEventListener('resize', calcWinsize);

    // get the mouse position in the window
    const getMousePos = ev => ({x: ev.clientX, y: ev.clientY});

    // mousePos: current mouse position
    // cacheMousePos: previous mouse position
    // lastMousePos: last last recorded mouse position (at the time the last image was shown)
    let mousePos = lastMousePos = cacheMousePos = {x: 0, y: 0};
    
    // update the mouse position
    window.addEventListener('mousemove', ev => mousePos = getMousePos(ev));
    
    // gets the distance from the current mouse position to the last recorded mouse position
    const getMouseDistance = () => MathUtils.distance(mousePos.x,mousePos.y,lastMousePos.x,lastMousePos.y);

    class Image {
        constructor(el) {
            this.DOM = {el: el};
            // image deafult styles
            this.defaultStyle = {
                x: 0,
                y: 0,
                opacity: 0
            };
            // get sizes/position
            this.getRect();
            // init/bind events
            this.initEvents();
        }
        initEvents() {
            // on resize get updated sizes/position
            window.addEventListener('resize', () => this.resize());
        }
        resize() {
            // reset styles
            TweenMax.set(this.DOM.el, this.defaultStyle);
            // get sizes/position
            this.getRect();
        }
        getRect() {
            this.rect = this.DOM.el.getBoundingClientRect();
        }
        isActive() {
            // check if image is animating or if it's visible
            return TweenMax.isTweening(this.DOM.el) || this.DOM.el.style.opacity != 0;
        }
    }

    class ImageTrail {
        constructor() {
            // images container
            this.DOM = {content: document.querySelector('.content')};
            // every image element, in the order they come out
            this.elements = [...this.DOM.content.querySelectorAll('img')];
            // array of Image objs, one per image that has downloaded so far
            this.images = [];
            this.imagesTotal = 0;
            // true once every image has downloaded
            this.complete = false;
            // upcoming image index
            this.imgPosition = 0;
            // zIndex value to apply to the upcoming image
            this.zIndexVal = 1;
            // mouse distance required to show the next image
            this.threshold = 50;
        }
        // an image has downloaded: put it in its usual place in the order
        add(el) {
            const place = img => this.elements.indexOf(img.DOM.el);
            const next = this.images[this.imgPosition];
            this.images.push(new Image(el));
            this.images.sort((a, b) => place(a) - place(b));
            this.imagesTotal = this.images.length;
            // carry on from the same image as before
            if ( next ) this.imgPosition = this.images.indexOf(next);
        }
        start() {
            // render the images
            requestAnimationFrame(() => this.render());
        }
        render() {
            // get distance between the current mouse position and the position of the previous image
            let distance = getMouseDistance();
            // cache previous mouse position
            cacheMousePos.x = MathUtils.lerp(cacheMousePos.x || mousePos.x, mousePos.x, 0.1);
            cacheMousePos.y = MathUtils.lerp(cacheMousePos.y || mousePos.y, mousePos.y, 0.1);

            // if the mouse moved more than [this.threshold] then show the next image
            if ( distance > this.threshold ) {
                // while images are still downloading, let each one finish falling before it's used again
                if ( this.complete || !this.images[this.imgPosition].isActive() ) {
                    this.showNextImage();

                    ++this.zIndexVal;
                    this.imgPosition = this.imgPosition < this.imagesTotal-1 ? this.imgPosition+1 : 0;
                }
                
                lastMousePos = mousePos;
            }

            // check when mousemove stops and all images are inactive (not visible and not animating)
            let isIdle = true;
            for (let img of this.images) {
                if ( img.isActive() ) {
                    isIdle = false;
                    break;
                }
            }
            // reset z-index initial value
            if ( isIdle && this.zIndexVal !== 1 ) {
                this.zIndexVal = 1;
            }

            // loop..
            requestAnimationFrame(() => this.render());
        }
        showNextImage() {
            // show image at position [this.imgPosition]
            const img = this.images[this.imgPosition];
            // kill any tween on the image
            TweenMax.killTweensOf(img.DOM.el);

            new TimelineMax()
            // show the image
            .set(img.DOM.el, {
                startAt: {opacity: 0},
                opacity: 1,
                zIndex: this.zIndexVal,
                x: cacheMousePos.x - img.rect.width/2,
                y: cacheMousePos.y - img.rect.height/2
            }, 0)
            // animate position
            .to(img.DOM.el, 1.6, {
                ease: Expo.easeOut,
                x: mousePos.x - img.rect.width/2,
                y: mousePos.y - img.rect.height/2
            }, 0)
            // then make it disappear
            .to(img.DOM.el, 1, {
                ease: Power1.easeOut,
                opacity: 0
            }, 0.4)
            // translate down the image
            .to(img.DOM.el, 1, {
                ease: Quint.easeInOut,
                y: `+=${winsize.height + img.rect.height/2}`
            }, 0.4);
        }
    }

    /***********************************/
    /*********** Tap version ***********/

    // Lighter version for touch screens and small windows: a few small images,
    // reused over and over, so phones don't run out of memory.
    class TouchDebris {
        constructor(sources) {
            this.sources = sources;
            this.nextSource = 0;
            this.zIndexVal = 1;
            this.last = null;
            this.moved = false;

            this.stage = document.createElement('div');
            this.stage.className = 'debris-stage';
            this.stage.setAttribute('aria-hidden', 'true');
            body.appendChild(this.stage);

            // the reusable image slots
            this.slots = Array.from({length: 14}, () => {
                const el = document.createElement('img');
                el.alt = '';
                this.stage.appendChild(el);
                const slot = {el: el, busy: false, started: 0};
                this.loadNext(slot);
                return slot;
            });

            this.initEvents();
        }
        // give a slot the next picture in line
        loadNext(slot) {
            slot.el.src = this.sources[this.nextSource];
            this.nextSource = (this.nextSource + 1) % this.sources.length;
        }
        // a free slot if there is one, otherwise the one that has been out the longest
        getSlot() {
            const ready = this.slots.filter(slot => slot.el.complete && slot.el.naturalWidth);
            return ready.find(slot => !slot.busy) || ready.sort((a, b) => a.started - b.started)[0];
        }
        // show an image at x, y, let it drift by driftX, driftY, then drop it off the screen
        drop(x, y, driftX = 0, driftY = 0) {
            const slot = this.getSlot();
            if ( !slot ) return;
            const el = slot.el;
            const left = x - el.offsetWidth/2;
            const top = y - el.offsetHeight/2;
            TweenMax.killTweensOf(el);
            slot.busy = true;
            slot.started = performance.now();

            new TimelineMax()
            .set(el, {opacity: 1, zIndex: this.zIndexVal++, x: left, y: top}, 0)
            .to(el, 1.2, {ease: Expo.easeOut, x: left + driftX, y: top + driftY}, 0)
            .to(el, 1, {ease: Power1.easeOut, opacity: 0}, 0.7)
            .to(el, 1, {
                ease: Quint.easeInOut,
                y: `+=${window.innerHeight + el.offsetHeight/2}`,
                onComplete: () => {
                    slot.busy = false;
                    this.loadNext(slot);
                }
            }, 0.7);
        }
        // scatter a handful of images around a tap
        burst(x, y) {
            const total = 6;
            const spread = Math.min(window.innerWidth * 0.25, 160);
            for (let i = 0; i < total; i++) {
                const angle = (i + Math.random() * 0.6) / total * Math.PI * 2;
                setTimeout(() => this.drop(x, y, Math.cos(angle) * spread, Math.sin(angle) * spread), i * 40);
            }
        }
        // leave an image every 50px behind a mouse (small desktop windows only)
        trail(x, y) {
            if ( !this.last ) this.last = {x: x, y: y};
            if ( MathUtils.distance(x, y, this.last.x, this.last.y) < 50 ) return;
            this.last = {x: x, y: y};
            this.drop(x, y);
        }
        initEvents() {
            const onLink = ev => ev.target.closest && ev.target.closest('a');
            let lastTouch = 0;

            // touch: only a tap sets it off, a drag just scrolls the page
            window.addEventListener('touchstart', ev => {
                this.moved = ev.touches.length > 1;
                this.start = {x: ev.touches[0].clientX, y: ev.touches[0].clientY};
            }, {passive: true});
            window.addEventListener('touchmove', ev => {
                if ( ev.touches.length > 1 ) return;
                const {clientX, clientY} = ev.touches[0];
                if ( MathUtils.distance(clientX, clientY, this.start.x, this.start.y) > 10 ) this.moved = true;
            }, {passive: true});
            window.addEventListener('touchend', ev => {
                lastTouch = performance.now();
                if ( !this.moved && !onLink(ev) ) this.burst(this.start.x, this.start.y);
            }, {passive: true});

            // small windows used with a mouse (ignoring the mouse events phones send after a tap)
            const isMouse = () => !lastTouch || performance.now() - lastTouch > 1000;
            window.addEventListener('mousemove', ev => { if ( isMouse() ) this.trail(ev.clientX, ev.clientY); });
            window.addEventListener('click', ev => { if ( isMouse() && !onLink(ev) ) this.burst(ev.clientX, ev.clientY); });
        }
    }

    /***********************************/
    /********** Preload stuff **********/

    // Download the images a few at a time, stills before the heavier GIFs, and start
    // the trail as soon as the first few are in. The rest join as they arrive.
    const loadTrail = images => {
        const atOnce = 6;
        const enoughToStart = 4;
        const trail = new ImageTrail();
        const isGif = img => img.dataset.src.endsWith('.gif');
        const waiting = [...images.filter(img => !isGif(img)), ...images.filter(isGif)];
        let left = waiting.length;
        let started = false;

        const loadNext = () => {
            const img = waiting.shift();
            if ( !img ) return;
            const done = () => {
                left--;
                if ( img.naturalWidth ) trail.add(img);
                trail.complete = !left;
                if ( !started && trail.imagesTotal && (trail.imagesTotal >= enoughToStart || !left) ) {
                    started = true;
                    trail.start();
                }
                loadNext();
            };
            img.addEventListener('load', done, {once: true});
            img.addEventListener('error', done, {once: true});
            img.src = img.dataset.src;
        };
        for (let i = 0; i < atOnce; i++) loadNext();
    };
    
    const trailImages = [...document.querySelectorAll('.content__img')];

    if ( document.documentElement.classList.contains('debris-light') ) {
        // GIFs are the heaviest files, so this version skips them
        const sources = trailImages.map(img => img.dataset.src).filter(src => !src.endsWith('.gif'));
        document.querySelector('.content').remove();
        new TouchDebris(sources);
    }
    else {
        loadTrail(trailImages);
    }
}
