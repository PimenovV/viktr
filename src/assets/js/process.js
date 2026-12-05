(function () {
  const root = document.querySelector("[data-process-root]");
  if (!root) {
    return;
  }

  const ALLOWED = ["d", "e", "f"];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function currentLayout() {
    const fromQuery = new URLSearchParams(window.location.search).get("process");
    if (ALLOWED.includes(fromQuery)) {
      return fromQuery;
    }
    return "d";
  }

  function showLayout(id) {
    root.querySelectorAll("[data-process-layout]").forEach((panel) => {
      const on = panel.getAttribute("data-process-layout") === id;
      panel.hidden = !on;
      const heading = panel.querySelector(".process-heading h2");
      if (!heading) {
        return;
      }
      if (on) {
        heading.id = "process-title";
      } else {
        heading.removeAttribute("id");
      }
    });
    root.setAttribute("data-active-layout", id);
  }

  function pad2(n) {
    return n < 10 ? `0${n}` : String(n);
  }

  function bindStory() {
    const story = root.querySelector('[data-process-layout="d"]');
    if (!story) {
      return;
    }

    const steps = [...story.querySelectorAll("[data-story-step]")];
    const dots = [...story.querySelectorAll("[data-progress-dot]")];
    const numEl = story.querySelector("[data-progress-num]");
    const metaEl = story.querySelector("[data-progress-meta]");
    const fill = story.querySelector("[data-story-fill]");
    const template = metaEl ? metaEl.textContent : "";

    function setActive(index) {
      steps.forEach((step, i) => {
        step.classList.toggle("is-current", i === index);
        step.classList.toggle("is-past", i < index);
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle("is-current", i === index);
        dot.classList.toggle("is-past", i < index);
      });
      if (numEl) {
        numEl.textContent = pad2(index + 1);
      }
      if (metaEl) {
        metaEl.textContent = template
          .replace("%current%", pad2(index + 1))
          .replace("%total%", pad2(steps.length));
      }
      if (fill && steps.length) {
        const first = steps[0];
        const last = steps[steps.length - 1];
        const current = steps[index];
        const max = last.offsetTop - first.offsetTop;
        const px = Math.max(0, Math.min(max, current.offsetTop - first.offsetTop));
        fill.style.height = `${px}px`;
      }
    }

    function fromScroll() {
      const mark = window.innerHeight * 0.38;
      let index = 0;
      steps.forEach((step, i) => {
        if (step.getBoundingClientRect().top <= mark) {
          index = i;
        }
      });
      setActive(index);
    }

    fromScroll();
    window.addEventListener("scroll", fromScroll, { passive: true });
    window.addEventListener("resize", fromScroll);
  }

  showLayout(currentLayout());
  bindStory();

  if (reduceMotion) {
    root.classList.add("is-reduced-motion");
  }
})();
