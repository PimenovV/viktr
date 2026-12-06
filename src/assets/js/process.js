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
  let lockY = 0;
  let lockTimer = 0;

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
    const heading = root.querySelector("#process") || story;
    if (!heading) {
      return 0;
    }
    return window.scrollY + heading.getBoundingClientRect().top - headerOffset();
  }

  function stepFullyVisible(step) {
    const r = step.getBoundingClientRect();
    const header = headerOffset();
    return r.height > 1 && r.top >= header - 8 && r.bottom <= window.innerHeight + 8;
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
    let index = 0;
    steps.forEach((step, i) => {
      if (stepFullyVisible(step)) {
        index = i;
      }
    });
    return index;
  }

  function fromScroll() {
    if (lockIndex !== null && Math.abs(window.scrollY - lockY) < 48) {
      setActive(lockIndex);
      return;
    }
    lockIndex = null;
    setActive(indexFromScroll());
  }

  function unlockSoon(delay) {
    window.clearTimeout(lockTimer);
    lockTimer = window.setTimeout(() => {
      lockY = window.scrollY;
      fromScroll();
    }, delay);
  }

  function scrollToStep(index, instant) {
    const step = steps[index];
    if (!step) {
      return;
    }
    lockIndex = index;
    setActive(index);
    const behavior = reduceMotion || instant ? "auto" : "smooth";
    const pin = pinY();
    const header = headerOffset();
    let y;
    if (index === 0) {
      y = pin;
    } else if (index === steps.length - 1) {
      y = Math.max(pin, window.scrollY + step.getBoundingClientRect().top - header - 16);
    } else {
      y = Math.max(pin, window.scrollY + step.getBoundingClientRect().bottom - window.innerHeight + 12);
    }
    lockY = Math.max(0, y);
    window.scrollTo({ top: lockY, behavior });
    history.pushState(null, "", `#process-step-${index + 1}`);
    if (behavior === "smooth") {
      const onEnd = () => {
        window.removeEventListener("scrollend", onEnd);
        unlockSoon(40);
      };
      window.addEventListener("scrollend", onEnd, { once: true });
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
