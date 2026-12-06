(function () {
  const LOCK_MS = 500;
  const DELTA_MIN = 24;
  const SLACK = 28;

  function openWork(id) {
    if (!id) {
      return;
    }
    const el = document.getElementById(id);
    if (el && el.tagName === "DETAILS") {
      el.open = true;
    }
  }

  function fromHash() {
    openWork((window.location.hash || "").replace(/^#/, ""));
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#work-"]');
    if (!link) {
      return;
    }
    const href = link.getAttribute("href") || "";
    openWork(href.replace(/^#/, ""));
  });

  fromHash();
  window.addEventListener("hashchange", fromHash);

  const units = () => [...document.querySelectorAll("[data-snap-section]")];

  function headerOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-offset");
    const px = Number.parseFloat(raw);
    return Number.isFinite(px) ? px : 56;
  }

  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function snapEnabled() {
    return (
      window.matchMedia("(pointer: fine)").matches &&
      window.matchMedia("(min-width: 1024px)").matches &&
      !reducedMotion()
    );
  }

  function syncClass() {
    document.documentElement.classList.toggle("preview-section-snap", snapEnabled());
  }

  function sectionTop(el) {
    return window.scrollY + el.getBoundingClientRect().top - headerOffset();
  }

  function currentIndex() {
    const list = units();
    const probe = headerOffset() + 8;
    let index = 0;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].getBoundingClientRect().top <= probe + SLACK) {
        index = i;
      }
    }
    return index;
  }

  function scrollToY(y) {
    window.scrollTo({
      top: Math.max(0, y),
      behavior: reducedMotion() ? "auto" : "smooth",
    });
  }

  function scrollToUnit(el) {
    scrollToY(sectionTop(el));
  }

  function step(direction) {
    const list = units();
    if (!list.length) {
      return;
    }
    const index = currentIndex();
    const el = list[index];
    const rect = el.getBoundingClientRect();
    const viewH = window.innerHeight;
    const offset = headerOffset();

    if (direction > 0) {
      const taller = rect.height > viewH + SLACK;
      const bottomHidden = rect.bottom > viewH + SLACK;
      if (taller && bottomHidden) {
        const remaining = rect.bottom - viewH;
        scrollToY(window.scrollY + Math.min(viewH - offset, remaining));
        return;
      }
      if (index < list.length - 1) {
        scrollToUnit(list[index + 1]);
      }
      return;
    }

    const taller = rect.height > viewH + SLACK;
    const notAtStart = rect.top < offset - SLACK;
    if (taller && notAtStart) {
      const remaining = offset - rect.top;
      scrollToY(window.scrollY - Math.min(viewH - offset, remaining));
      return;
    }
    if (index > 0) {
      scrollToUnit(list[index - 1]);
    } else {
      scrollToY(0);
    }
  }

  let locked = false;
  let acc = 0;
  let accTimer = 0;

  function onWheel(event) {
    if (!snapEnabled()) {
      return;
    }
    if (event.ctrlKey) {
      return;
    }
    if (event.target.closest("input, textarea, select, [contenteditable='true']")) {
      return;
    }
    event.preventDefault();
    if (locked) {
      return;
    }
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    acc += delta;
    window.clearTimeout(accTimer);
    accTimer = window.setTimeout(() => {
      const dir = acc;
      acc = 0;
      if (Math.abs(dir) < DELTA_MIN) {
        return;
      }
      locked = true;
      step(dir > 0 ? 1 : -1);
      window.setTimeout(() => {
        locked = false;
      }, LOCK_MS);
    }, 40);
  }

  window.addEventListener("wheel", onWheel, { passive: false });
  syncClass();
  window.addEventListener("resize", syncClass);
  if (typeof window.matchMedia === "function") {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.addEventListener) {
      motion.addEventListener("change", syncClass);
    }
  }
})();
