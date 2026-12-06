(function () {
  const MARGIN = 8;
  const OPEN_DELAY = 80;
  const CLOSE_DELAY = 160;
  const CLICK_GRACE_MS = 400;

  const triggers = [...document.querySelectorAll("[data-term-trigger]")];
  if (!triggers.length) {
    return;
  }

  const canPopover = (el) => typeof el.showPopover === "function" && el.hasAttribute("popover");

  const layer = document.createElement("div");
  layer.id = "term-layer";
  document.body.appendChild(layer);

  let openTimer = 0;
  let closeTimer = 0;
  let active = null;
  let openedAt = 0;
  let openedBy = "";

  function fineHover() {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function popoverFor(trigger) {
    const id = trigger.getAttribute("aria-describedby");
    return id ? document.getElementById(id) : null;
  }

  function isShown(popover) {
    if (!popover) {
      return false;
    }
    if (popover.matches && popover.matches(":popover-open")) {
      return true;
    }
    return popover.classList.contains("is-open") && !popover.hidden;
  }

  function showPopover(popover) {
    if (popover.parentElement !== layer) {
      layer.appendChild(popover);
    }
    popover.hidden = false;
    popover.classList.add("is-open");
    if (canPopover(popover)) {
      try {
        if (!popover.matches(":popover-open")) {
          popover.showPopover();
        }
      } catch {
        // already open
      }
    }
  }

  function hidePopover(popover) {
    popover.classList.remove("is-open");
    if (canPopover(popover)) {
      try {
        if (popover.matches(":popover-open")) {
          popover.hidePopover();
        }
      } catch {
        // already closed
      }
    } else {
      popover.hidden = true;
    }
  }

  function place(trigger, popover) {
    const tr = trigger.getBoundingClientRect();
    popover.style.position = "fixed";
    popover.style.inset = "auto";
    popover.style.margin = "0";
    popover.style.left = "0px";
    popover.style.top = "0px";
    const pr = popover.getBoundingClientRect();
    const width = Math.min(pr.width, window.innerWidth - MARGIN * 2);
    const height = pr.height;
    const spaceBelow = window.innerHeight - tr.bottom - MARGIN;
    const spaceAbove = tr.top - MARGIN;
    let top;
    if (height <= spaceBelow || spaceBelow >= spaceAbove) {
      top = tr.bottom + MARGIN;
      if (top + height > window.innerHeight - MARGIN) {
        top = Math.max(MARGIN, window.innerHeight - MARGIN - height);
      }
    } else {
      top = tr.top - height - MARGIN;
      if (top < MARGIN) {
        top = MARGIN;
      }
    }
    let left = tr.left + tr.width / 2 - width / 2;
    if (left < MARGIN) {
      left = MARGIN;
    }
    if (left + width > window.innerWidth - MARGIN) {
      left = Math.max(MARGIN, window.innerWidth - width - MARGIN);
    }
    popover.style.top = `${Math.round(top)}px`;
    popover.style.left = `${Math.round(left)}px`;
  }

  function close(trigger) {
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
    const current = trigger || active;
    if (!current) {
      return;
    }
    const popover = popoverFor(current);
    current.setAttribute("aria-expanded", "false");
    if (popover) {
      hidePopover(popover);
    }
    if (active === current) {
      active = null;
      openedBy = "";
    }
  }

  function closeAll() {
    if (active) {
      close(active);
    }
  }

  function open(trigger, reason) {
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
    const popover = popoverFor(trigger);
    if (!popover) {
      return;
    }
    if (active && active !== trigger) {
      close(active);
    }
    trigger.setAttribute("aria-expanded", "true");
    showPopover(popover);
    place(trigger, popover);
    requestAnimationFrame(() => {
      if (active === trigger) {
        place(trigger, popover);
      }
    });
    active = trigger;
    openedAt = Date.now();
    openedBy = reason;
  }

  function scheduleOpen(trigger, reason) {
    window.clearTimeout(closeTimer);
    window.clearTimeout(openTimer);
    openTimer = window.setTimeout(() => open(trigger, reason), OPEN_DELAY);
  }

  function scheduleClose(trigger) {
    if (openedBy === "click") {
      return;
    }
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => close(trigger), CLOSE_DELAY);
  }

  function relatedIsPopover(event, popover) {
    const to = event.relatedTarget;
    return Boolean(to && popover && (popover === to || popover.contains(to)));
  }

  function relatedIsTrigger(event, trigger) {
    const to = event.relatedTarget;
    return Boolean(to && trigger && (trigger === to || trigger.contains(to)));
  }

  function reposition() {
    if (!active) {
      return;
    }
    const popover = popoverFor(active);
    if (popover && isShown(popover)) {
      place(active, popover);
    }
  }

  triggers.forEach((trigger) => {
    const popover = popoverFor(trigger);
    if (popover) {
      layer.appendChild(popover);
      if (!canPopover(popover)) {
        popover.hidden = true;
      }
    }
    trigger.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch" || !fineHover()) {
        return;
      }
      scheduleOpen(trigger, "hover");
    });
    trigger.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "touch" || openedBy === "click") {
        return;
      }
      if (relatedIsPopover(event, popover)) {
        window.clearTimeout(closeTimer);
        return;
      }
      scheduleClose(trigger);
    });
    trigger.addEventListener("focus", () => {
      if (!fineHover()) {
        return;
      }
      open(trigger, "focus");
    });
    trigger.addEventListener("blur", (event) => {
      if (openedBy === "click") {
        return;
      }
      if (relatedIsPopover(event, popover)) {
        return;
      }
      scheduleClose(trigger);
    });
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (active === trigger) {
        const justOpened = Date.now() - openedAt < CLICK_GRACE_MS;
        if (openedBy === "hover" || openedBy === "focus" || (justOpened && openedBy !== "click")) {
          openedBy = "click";
          openedAt = Date.now();
          return;
        }
        close(trigger);
        return;
      }
      open(trigger, "click");
    });
    if (popover) {
      popover.addEventListener("pointerenter", () => {
        window.clearTimeout(closeTimer);
      });
      popover.addEventListener("pointerleave", (event) => {
        if (openedBy === "click" || relatedIsTrigger(event, trigger)) {
          return;
        }
        scheduleClose(trigger);
      });
    }
  });

  document.addEventListener("click", (event) => {
    if (!active) {
      return;
    }
    const popover = popoverFor(active);
    if (active.contains(event.target) || (popover && popover.contains(event.target))) {
      return;
    }
    closeAll();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAll();
    }
  });

  window.addEventListener("scroll", reposition, true);
  window.addEventListener("resize", reposition);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", reposition);
    window.visualViewport.addEventListener("scroll", reposition);
  }
})();
