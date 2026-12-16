// Existing portfolio interactions, separated from the document markup.

    // Replace this placeholder with your real email address.
    const EMAIL = "rhishabh89@gmail.com";
    const emailLink = document.getElementById("emailLink");
    const emailDisplay = document.getElementById("emailDisplay");
    emailLink.href = `mailto:${EMAIL}`;
    if (emailDisplay) emailDisplay.textContent = EMAIL;
    document.getElementById("year").textContent = new Date().getFullYear();

    // Certificate images are optional; show a helpful file path when an image is not present.
    document.querySelectorAll(".certificate-image").forEach((image) => {
      const fallback = image.parentElement.querySelector(".certificate-fallback");
      const showFallback = () => { image.hidden = true; fallback.hidden = false; };
      image.addEventListener("error", showFallback);
      image.addEventListener("load", () => { image.hidden = false; fallback.hidden = true; });
      image.addEventListener("load", () => { if (image.decode) image.decode().catch(() => {}); });
      if (image.complete && image.naturalWidth === 0) showFallback();
      else if (image.complete && image.naturalWidth > 0) fallback.hidden = true;
    });

    // On touch devices, tap a certificate card to flip it; on desktop, hover does the work.
    const flipCards = document.querySelectorAll(".experience-card");
    flipCards.forEach((card) => {
      card.addEventListener("click", () => {
        if (window.matchMedia("(hover: none), (pointer: coarse)").matches) {
          card.classList.toggle("is-flipped");
        }
      });
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          card.classList.toggle("is-flipped");
        }
        if (event.key === "Escape") { card.classList.remove("is-flipped"); card.blur(); }
      });
    });

    // Project category filters.
    const filters = document.querySelectorAll(".filter");
    
    filters.forEach((button) => button.addEventListener("click", () => {
      const category = button.dataset.filter;
      filters.forEach((item) => {
        const selected = item === button;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      document.querySelectorAll(".project-card").forEach((card) => {
        card.hidden = category !== "all" && card.dataset.category !== category;
      });
    }));

    // Copy email address with visible confirmation.
    const toast = document.getElementById("toast");
    let toastTimer;
    document.getElementById("copyEmail").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(EMAIL);
        toast.textContent = "Email address copied";
      } catch (error) {
        toast.textContent = "Clipboard unavailable in this browser";
      }
      toast.classList.add("show");
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2200);
    });

    // Reading progress and active navigation state.
    const progress = document.getElementById("progress");
    const navLinks = [...document.querySelectorAll(".nav-links a")];
    const sections = navLinks.map((link) => document.querySelector(link.getAttribute("href"))).filter(Boolean);
    const updateScrollUI = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${maxScroll > 0 ? (window.scrollY / maxScroll) * 100 : 0}%`;
      let current = "";
      sections.forEach((section) => {
        if (window.scrollY >= section.offsetTop - 150) current = section.id;
      });
      navLinks.forEach((link) => link.classList.toggle("active", link.getAttribute("href") === `#${current}`));
    };
    window.addEventListener("scroll", updateScrollUI, { passive: true });
    window.addEventListener("resize", updateScrollUI);
    updateScrollUI();
  
