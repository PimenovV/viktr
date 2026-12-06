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

  function headerOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-offset");
    const px = Number.parseFloat(raw);
    return Number.isFinite(px) ? px : 72;
  }

  function activationY() {
    return headerOffset() + 16;
  }

  function stickyLayout() {
    return Boolean(sticky && getComputedStyle(sticky).position === "sticky");
  }

  function pinY() {
    const el = story || root;
    return Math.max(0, window.scrollY + el.getBoundingClientRect().top - headerOffset());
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

  function indexFromScroll() {
    if (!steps.length) {
      return 0;
    }
    const pin = pinY();
    if (window.scrollY <= pin + 24) {
      return 0;
    }
    if (stickyLayout() && sticky && story) {
      const storyBottom = story.getBoundingClientRect().bottom;
      const stickyBottom = sticky.getBoundingClientRect().bottom;
      if (storyBottom <= stickyBottom + 1) {
        return steps.length - 1;
      }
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

  function fromScroll() {
    if (lockIndex !== null) {
      setActive(lockIndex);
      return;
    }
    setActive(indexFromScroll());
  }

  function clearLock() {
    lockIndex = null;
    window.clearTimeout(lockTimer);
    if (unlockOnEnd) {
      window.removeEventListener("scrollend", unlockOnEnd);
      unlockOnEnd = null;
    }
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
    lockIndex = index;
    setActive(index);
    const behavior = reduceMotion || instant ? "auto" : "smooth";
    const pin = pinY();
    const mark = activationY();
    const y = index === 0
      ? pin
      : Math.max(pin, window.scrollY + step.getBoundingClientRect().top - mark + 12);
    window.scrollTo({ top: Math.max(0, y), behavior });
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

  dots.forEach((dot, i) => {
    dot.addEventListener("click", (event) => {
      event.preventDefault();
      scrollToStep(i, false);
    });
  });

  syncTailSpace();
  fromScroll();
  window.addEventListener("scroll", fromScroll, { passive: true });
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
    syncTailSpace();
    fromScroll();
  });

  const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  const match = hash.match(/^process-step-(\d+)$/);
  if (match) {
    const index = Number(match[1]) - 1;
    if (index >= 0 && index < steps.length) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          syncTailSpace();
          scrollToStep(index, true);
        });
      });
    }
  }
})();
