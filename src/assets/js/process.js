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

  function headerOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-offset");
    const px = Number.parseFloat(raw);
    return Number.isFinite(px) ? px : 72;
  }

  function activationY() {
    return window.innerHeight * 0.42;
  }

  function stickyLayout() {
    return Boolean(sticky && getComputedStyle(sticky).position === "sticky");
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

  function fromScroll() {
    const mark = activationY();
    let index = 0;
    steps.forEach((step, i) => {
      if (step.getBoundingClientRect().top <= mark) {
        index = i;
      }
    });
    const first = steps[0] ? steps[0].getBoundingClientRect() : null;
    const startY = headerOffset();
    if (first && Math.abs(first.top - startY) <= 20) {
      index = 0;
    }
    if (stickyLayout() && sticky && story) {
      const storyBottom = story.getBoundingClientRect().bottom;
      const stickyBottom = sticky.getBoundingClientRect().bottom;
      if (storyBottom <= stickyBottom + 1) {
        index = steps.length - 1;
      }
    }
    setActive(index);
  }

  function scrollToStep(index, instant) {
    const step = steps[index];
    if (!step) {
      return;
    }
    const behavior = reduceMotion || instant ? "auto" : "smooth";
    const mark = Math.max(activationY(), headerOffset() + 8);
    const top = window.scrollY + step.getBoundingClientRect().top - mark;
    window.scrollTo({ top: Math.max(0, top), behavior });
    history.pushState(null, "", `#process-step-${index + 1}`);
    setActive(index);
  }

  dots.forEach((dot, i) => {
    dot.addEventListener("click", (event) => {
      event.preventDefault();
      scrollToStep(i, false);
    });
  });

  syncTailSpace();
  fromScroll();
  window.addEventListener(
    "scroll",
    fromScroll,
    { passive: true },
  );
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
