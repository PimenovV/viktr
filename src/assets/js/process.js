(function () {
  const root = document.querySelector("[data-process-root]");
  if (!root) {
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) {
    root.classList.add("is-reduced-motion");
  }

  const steps = [...root.querySelectorAll("[data-story-step]")];
  const dots = [...root.querySelectorAll("[data-progress-dot]")];
  const stages = [...root.querySelectorAll("[data-art-stage]")];
  const numEl = root.querySelector("[data-progress-num]");
  const metaEl = root.querySelector("[data-progress-meta]");
  const fill = root.querySelector("[data-story-fill]");
  const template = metaEl ? metaEl.textContent : "";

  function pad2(n) {
    return n < 10 ? `0${n}` : String(n);
  }

  function headerOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-offset");
    const px = Number.parseFloat(raw);
    return Number.isFinite(px) ? px : 72;
  }

  function setActive(index) {
    const i = Math.max(0, Math.min(steps.length - 1, index));
    steps.forEach((step, n) => {
      step.classList.toggle("is-current", n === i);
      step.classList.toggle("is-past", n < i);
    });
    dots.forEach((dot, n) => {
      dot.classList.toggle("is-current", n === i);
      dot.classList.toggle("is-past", n < i);
    });
    stages.forEach((stage, n) => {
      stage.classList.toggle("is-active", n === i);
    });
    if (numEl) {
      numEl.textContent = pad2(i + 1);
    }
    if (metaEl) {
      metaEl.textContent = template
        .replace("%current%", pad2(i + 1))
        .replace("%total%", pad2(steps.length));
    }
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
    const mark = headerOffset() + 48;
    let index = 0;
    steps.forEach((step, i) => {
      if (step.getBoundingClientRect().top <= mark) {
        index = i;
      }
    });
    setActive(index);
  }

  function scrollToStep(index, instant) {
    const step = steps[index];
    if (!step) {
      return;
    }
    const behavior = reduceMotion || instant ? "auto" : "smooth";
    step.scrollIntoView({ behavior, block: "start" });
    history.pushState(null, "", `#process-step-${index + 1}`);
    setActive(index);
  }

  dots.forEach((dot, i) => {
    dot.addEventListener("click", (event) => {
      event.preventDefault();
      scrollToStep(i, false);
    });
  });

  fromScroll();
  window.addEventListener("scroll", fromScroll, { passive: true });
  window.addEventListener("resize", fromScroll);

  const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  const match = hash.match(/^process-step-(\d+)$/);
  if (match) {
    const index = Number(match[1]) - 1;
    if (index >= 0 && index < steps.length) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollToStep(index, true);
        });
      });
    }
  }
})();
