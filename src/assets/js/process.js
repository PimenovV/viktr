(function () {
  const root = document.querySelector("[data-process-root]");
  if (!root) {
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) {
    root.classList.add("is-reduced-motion");
  }

  const sticky = root.querySelector(".process-story-sticky");
  const story = root.querySelector(".process-story");
  const tail = root.querySelector("[data-story-tail]");
  const steps = [...root.querySelectorAll("[data-story-step]")];
  const dots = [...root.querySelectorAll("[data-progress-dot]")];
  const stages = [...root.querySelectorAll("[data-art-stage]")];
  const metaEl = root.querySelector("[data-progress-meta]");
  const titleEl = root.querySelector("[data-progress-title]");
  const fill = root.querySelector("[data-story-fill]");
  const template =
    (metaEl && metaEl.getAttribute("data-progress-template")) || "Step %current% of %total%";

  let lockIndex = null;
  let lockTimer = 0;
  let unlockOnEnd = null;
  let settleTimer = 0;
  let settling = false;
  let snapSuppressed = false;
  let suppressTimer = 0;
  let ignoreStartLock = false;
  let wasPastPin = false;
  let lastScrollY = window.scrollY;
  let scrollDir = 0;

  function headerOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-offset");
    const px = Number.parseFloat(raw);
    return Number.isFinite(px) ? px : 72;
  }

  function activationY() {
    const header = headerOffset();
    return header + 0.3 * Math.max(0, window.innerHeight - header);
  }

  function stickyLayout() {
    return Boolean(sticky && getComputedStyle(sticky).position === "sticky");
  }

  function pinY() {
    const el = story || root;
    return Math.max(0, window.scrollY + el.getBoundingClientRect().top - headerOffset());
  }

  function storyEnded() {
    if (!stickyLayout() || !sticky || !story) {
      return false;
    }
    return story.getBoundingClientRect().bottom <= sticky.getBoundingClientRect().bottom + 1;
  }

  function desktopSnap() {
    return (
      window.matchMedia("(min-width: 901px)").matches &&
      window.matchMedia("(pointer: fine)").matches &&
      !window.matchMedia("(pointer: coarse)").matches
    );
  }

  function canAssist() {
    return desktopSnap() && !snapSuppressed && !atPin() && !storyEnded();
  }

  function syncActivationVar() {
    document.documentElement.style.setProperty("--process-activation", `${activationY()}px`);
  }

  function syncSnapClass() {
    const on =
      desktopSnap() &&
      !snapSuppressed &&
      !atPin() &&
      !storyEnded() &&
      (settling || lockIndex !== null);
    document.documentElement.classList.toggle("process-snap", on);
    return on;
  }

  function suppressSnap(ms) {
    snapSuppressed = true;
    document.documentElement.classList.remove("process-snap");
    window.clearTimeout(suppressTimer);
    suppressTimer = window.setTimeout(() => {
      snapSuppressed = false;
      syncSnapClass();
    }, ms);
  }

  function syncTailSpace() {
    if (!tail || !steps.length) {
      return;
    }
    if (!stickyLayout()) {
      tail.style.height = "0px";
      return;
    }
    const last = steps[steps.length - 1];
    const extra = window.innerHeight - activationY() - last.offsetHeight + 16;
    tail.style.height = `${Math.max(48, Math.ceil(extra))}px`;
  }

  function setActive(index) {
    const i = Math.max(0, Math.min(steps.length - 1, index));
    const currentLabel = String(i + 1);
    const totalLabel = String(steps.length);
    steps.forEach((step, n) => {
      step.classList.toggle("is-current", n === i);
      step.classList.toggle("is-past", n < i);
    });
    dots.forEach((dot, n) => {
      const on = n === i;
      dot.classList.toggle("is-current", on);
      dot.classList.toggle("is-past", n < i);
      if (on) {
        dot.setAttribute("aria-current", "step");
      } else {
        dot.removeAttribute("aria-current");
      }
    });
    stages.forEach((stage, n) => {
      stage.classList.toggle("is-active", n === i);
    });
    if (metaEl) {
      metaEl.textContent = template
        .replace("%current%", currentLabel)
        .replace("%total%", totalLabel);
    }
    if (titleEl) {
      titleEl.textContent = (dots[i] && dots[i].getAttribute("data-step-title")) || "";
    }
    root.setAttribute("data-progress-current", currentLabel);
    if (fill && steps.length) {
      const first = steps[0];
      const last = steps[steps.length - 1];
      const current = steps[i];
      const max = last.offsetTop - first.offsetTop;
      const px = Math.max(0, Math.min(max, current.offsetTop - first.offsetTop));
      fill.style.height = `${px}px`;
    }
  }

  function atPin() {
    return window.scrollY <= pinY() + 24;
  }

  function indexFromScroll() {
    if (!steps.length) {
      return 0;
    }
    if (atPin() && !ignoreStartLock) {
      return 0;
    }
    if (storyEnded()) {
      return steps.length - 1;
    }
    const mark = activationY();
    let index = 0;
    steps.forEach((step, i) => {
      if (step.getBoundingClientRect().top <= mark + 8) {
        index = i;
      }
    });
    return index;
  }

  function snapTop(index) {
    const step = steps[index];
    if (!step) {
      return window.scrollY;
    }
    return Math.max(0, window.scrollY + step.getBoundingClientRect().top - activationY());
  }

  function fromScroll() {
    if (lockIndex !== null) {
      setActive(lockIndex);
      return;
    }
    setActive(indexFromScroll());
  }

  function clearLock() {
    lockIndex = null;
    settling = false;
    window.clearTimeout(lockTimer);
    if (unlockOnEnd) {
      window.removeEventListener("scrollend", unlockOnEnd);
      unlockOnEnd = null;
    }
    syncSnapClass();
  }

  function releaseLock() {
    if (lockIndex === null) {
      return;
    }
    clearLock();
    fromScroll();
  }

  function unlockSoon(delay) {
    window.clearTimeout(lockTimer);
    lockTimer = window.setTimeout(releaseLock, delay);
  }

  function onUserScrollIntent() {
    releaseLock();
  }

  function scrollToStep(index, instant) {
    const step = steps[index];
    if (!step) {
      return;
    }
    clearLock();
    settling = false;
    ignoreStartLock = index > 0;
    lockIndex = index;
    setActive(index);
    syncSnapClass();
    const behavior = reduceMotion || instant ? "auto" : "smooth";
    window.scrollTo({ top: Math.max(pinY(), snapTop(index)), behavior });
    history.pushState(null, "", `#process-step-${index + 1}`);
    if (behavior === "smooth") {
      unlockOnEnd = () => {
        window.removeEventListener("scrollend", unlockOnEnd);
        unlockOnEnd = null;
        unlockSoon(40);
      };
      window.addEventListener("scrollend", unlockOnEnd, { once: true });
      unlockSoon(800);
    } else {
      unlockSoon(50);
    }
  }

  function settleToNearest() {
    if (settling || lockIndex !== null || !canAssist()) {
      return;
    }
    const index = indexFromScroll();
    const step = steps[index];
    if (!step) {
      return;
    }
    const delta = step.getBoundingClientRect().top - activationY();
    const dir = scrollDir;
    if (Math.abs(delta) < 8) {
      setActive(index);
      return;
    }
    if (dir > 4 && delta < -8) {
      setActive(index);
      return;
    }
    if (dir < -4 && delta > 8) {
      setActive(index);
      return;
    }
    if (Math.abs(delta) > 96) {
      setActive(index);
      return;
    }
    const y = Math.max(pinY() + 26, snapTop(index));
    if (Math.abs(y - window.scrollY) < 8) {
      setActive(index);
      return;
    }
    settling = true;
    lockIndex = index;
    setActive(index);
    syncSnapClass();
    const behavior = reduceMotion ? "auto" : "smooth";
    window.scrollTo({ top: y, behavior });
    const finish = () => {
      settling = false;
      releaseLock();
    };
    if (behavior === "smooth") {
      unlockOnEnd = () => {
        window.removeEventListener("scrollend", unlockOnEnd);
        unlockOnEnd = null;
        settling = false;
        unlockSoon(40);
      };
      window.addEventListener("scrollend", unlockOnEnd, { once: true });
      unlockSoon(800);
    } else {
      window.setTimeout(finish, 40);
    }
  }

  function scheduleSettle() {
    if (lockIndex !== null || settling || !canAssist()) {
      return;
    }
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settleToNearest, 120);
  }

  function targetFromLink(link) {
    const section = link.getAttribute("data-nav-section") || "";
    if (section) {
      return section;
    }
    const href = link.getAttribute("href") || "";
    const hash = href.includes("#") ? decodeURIComponent(href.slice(href.indexOf("#") + 1)) : "";
    return hash;
  }

  function shouldKeepSnap(target) {
    return target === "process" || target.startsWith("process-step-");
  }

  dots.forEach((dot, i) => {
    dot.addEventListener("click", (event) => {
      event.preventDefault();
      scrollToStep(i, false);
    });
  });

  document.addEventListener(
    "click",
    (event) => {
      const link = event.target.closest("a[href]");
      if (!link || link.hasAttribute("data-progress-dot")) {
        return;
      }
      const target = targetFromLink(link);
      if (target && !shouldKeepSnap(target)) {
        suppressSnap(1000);
      }
    },
    true,
  );

  syncActivationVar();
  syncTailSpace();
  syncSnapClass();
  fromScroll();
  window.addEventListener(
    "scroll",
    () => {
      if (!atPin()) {
        wasPastPin = true;
        ignoreStartLock = true;
      } else if (wasPastPin) {
        ignoreStartLock = false;
        wasPastPin = false;
      }
      if (!settling) {
        const y = window.scrollY;
        if (Math.abs(y - lastScrollY) > 2) {
          scrollDir = y - lastScrollY;
        }
        lastScrollY = y;
      }
      fromScroll();
      syncSnapClass();
      scheduleSettle();
    },
    { passive: true },
  );
  window.addEventListener(
    "scrollend",
    () => {
      window.clearTimeout(settleTimer);
      settleToNearest();
    },
    { passive: true },
  );
  window.addEventListener("wheel", onUserScrollIntent, { passive: true });
  window.addEventListener("touchstart", onUserScrollIntent, { passive: true });
  window.addEventListener("keydown", (event) => {
    const key = event.key;
    if (
      key === "ArrowDown" ||
      key === "ArrowUp" ||
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "PageDown" ||
      key === "PageUp" ||
      key === "Home" ||
      key === "End" ||
      key === " " ||
      key === "Spacebar"
    ) {
      onUserScrollIntent();
    }
  });
  window.addEventListener("resize", () => {
    syncActivationVar();
    syncTailSpace();
    syncSnapClass();
    fromScroll();
  });

  const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  const match = hash.match(/^process-step-(\d+)$/);
  if (match) {
    const index = Number(match[1]) - 1;
    if (index >= 0 && index < steps.length) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          syncActivationVar();
          syncTailSpace();
          scrollToStep(index, true);
        });
      });
    }
  }
})();
