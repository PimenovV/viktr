(function () {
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
})();
