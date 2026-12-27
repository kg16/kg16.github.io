// =============================================================
// Nav scroll-down chevron + landing fade-out as user scrolls
// =============================================================
$(document).ready(function () {
	$("#landing-chevron-btn").click(function () {
		$("html,body").animate({ scrollTop: $("#details-container").offset().top }, "slow");
	});
});

$(window).scroll(function () {
	var opac1 = ($("#heading-name").offset().top - $(window).scrollTop() + 50) / ($("#heading-name").offset().top + 50);
	if (opac1 < 0) opac1 = 0;
	$("#heading-name").css("opacity", opac1);
	$("#heading-title").css("opacity", opac1);
	$("#landing-footer").css("opacity", opac1);
});

// =============================================================
// Landing background — two-layer cross-fade rotator
//
//   How it works:
//   - Two stacked <div class="landing-bg"> layers, A and B.
//   - One is visible (opacity 1), the other is hidden (opacity 0).
//   - To rotate: set the next image on the hidden layer, then swap
//     opacities. CSS handles the cross-fade.
//   - Auto-rotates every ROTATE_MS; tweak the constant below.
//   - A segment on the right fills from the bottom up in exactly that time.
//   - Pauses when the landing area is offscreen (battery + perf).
//   - When the landing comes back into view after being out, it
//     advances by one (so a different photo greets you each time
//     you scroll back up).
// =============================================================
(function () {
	var images = window.__landingImages;
	var startIdx = typeof window.__landingInitialIdx === "number" ? window.__landingInitialIdx : 0;
	if (!images || images.length === 0) return;

	var ROTATE_MS = 3000;  // ⚙ tweak: time between swaps (each image is shown for this long)
	var FADE_MS   = 1500;  // ⚙ tweak: cross-fade duration (must match CSS transition)

	var layerA = document.getElementById("landing-bg-a");
	var layerB = document.getElementById("landing-bg-b");
	var landing = document.getElementById("landing-container");
	if (!layerA || !layerB || !landing) return;

	// Layer A is initially visible (the inline <head> script set its background).
	// Track which layer is currently the "front".
	var front = layerA;
	var back  = layerB;
	var currentIdx = startIdx;
	var fill = null;       // the segment that is filling right now
	var isVisible = true;  // landing area visibility

	// One small segment per photo. The segment filling up IS the timer:
	// when it is full, the photo changes.
	var ticks = document.getElementById("landing-ticks");
	var bars = images.map(function () {
		var seg = document.createElement("i"), bar = document.createElement("b");
		seg.appendChild(bar);
		if (ticks) ticks.appendChild(seg);
		return bar;
	});

	function applyToLayer(layer, idx) {
		var img = images[idx];
		layer.style.backgroundImage = 'url("' + img.src + '")';
		layer.style.backgroundPosition = img.pos || "center center";
	}

	function next() {
		var nextIdx = (currentIdx + 1) % images.length;
		applyToLayer(back, nextIdx);
		// Force a frame before the opacity swap so the new image paints
		requestAnimationFrame(function () {
			back.style.opacity  = "1";
			front.style.opacity = "0";
			// Swap roles
			var tmp = front; front = back; back = tmp;
			currentIdx = nextIdx;
			count();
			preloadNext();
		});
	}

	function count() {
		if (fill) fill.cancel();
		bars.forEach(function (b, k) { b.style.transform = "scaleY(" + (k < currentIdx ? 1 : 0) + ")"; });
		var bar = bars[currentIdx];
		var f = fill = bar.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], ROTATE_MS);
		f.onfinish = function () { bar.style.transform = "scaleY(1)"; fill = null; next(); };
		if (!isVisible || document.hidden) f.pause();
	}
	function startTimer() {
		if (fill) fill.play(); else count();
	}
	function stopTimer() {
		if (fill) fill.pause();
	}

	// Load each photo just before it is needed, not all at once
	function preloadNext() {
		var img = new Image();
		img.src = images[(currentIdx + 1) % images.length].src;
	}
	if ("requestIdleCallback" in window) {
		requestIdleCallback(preloadNext, { timeout: 1000 });
	} else {
		setTimeout(preloadNext, 800);
	}

	// Visibility tracking: pause when offscreen, advance one + resume when back
	if ("IntersectionObserver" in window) {
		var wasOut = false;
		var io = new IntersectionObserver(
			function (entries) {
				entries.forEach(function (entry) {
					if (entry.isIntersecting) {
						isVisible = true;
						if (wasOut) {
							wasOut = false;
							next();      // advance once on scroll-back (this restarts the timer)
						} else {
							startTimer();
						}
					} else {
						isVisible = false;
						wasOut = true;
						stopTimer();
					}
				});
			},
			{ threshold: 0.3 }
		);
		io.observe(landing);
	} else {
		// Fallback: just start the timer
		startTimer();
	}

	// Pause when the tab is in the background (no point fading hidden pixels)
	document.addEventListener("visibilitychange", function () {
		if (document.hidden) {
			stopTimer();
		} else if (isVisible) {
			startTimer();
		}
	});
})();

// =============================================================
// Active section highlight on the sidebar nav
//
//   Uses IntersectionObserver to detect which section is in the
//   middle of the viewport. Adds .active to the matching nav <a>.
//   CSS lights it up with the same green-fill treatment used for
//   hover, so visitors always know where they are.
// =============================================================
(function () {
	if (!("IntersectionObserver" in window)) return;

	var sectionIds = ["about", "journey", "work", "skills", "recognition"];
	var navLinks = {};
	sectionIds.forEach(function (id) {
		var el = document.querySelector('#side-nav a[href="#' + id + '"]');
		if (el) navLinks[id] = el;
	});

	var sections = sectionIds
		.map(function (id) { return document.getElementById(id); })
		.filter(Boolean);
	if (sections.length === 0) return;

	// Track the most-visible section
	var ratios = {};
	function setActive(id) {
		Object.keys(navLinks).forEach(function (k) {
			navLinks[k].classList.toggle("nav-active", k === id);
		});
	}

	var io = new IntersectionObserver(
		function (entries) {
			entries.forEach(function (entry) {
				ratios[entry.target.id] = entry.intersectionRatio;
			});
			// Pick the section with the highest visible ratio (ties = first defined)
			var best = null, bestRatio = 0;
			sectionIds.forEach(function (id) {
				var r = ratios[id] || 0;
				if (r > bestRatio) { bestRatio = r; best = id; }
			});
			if (best) setActive(best);
		},
		{ threshold: [0, 0.25, 0.5, 0.75, 1] }
	);

	sections.forEach(function (s) { io.observe(s); });
})();
