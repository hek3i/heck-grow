const buyButtons = document.querySelectorAll(".buy-button");
const toast = document.getElementById("toast");
const revealTargets = document.querySelectorAll(".reveal");
const priceCards = document.querySelectorAll(".price-card");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 3200);
}

function parsePriceValue(value) {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function formatPriceValue(value) {
  return `\u20B9${value}`;
}

function buildPaymentQuery(plan, packageName, price) {
  const params = new URLSearchParams();
  params.set("plan", plan);
  params.set("package", packageName);
  params.set("price", price);
  return params.toString();
}

function buildAnchorPrice(currentValue) {
  if (currentValue < 100) {
    return Math.ceil((currentValue + 20) / 10) * 10 - 1;
  }

  if (currentValue < 300) {
    return Math.ceil((currentValue * 1.22) / 10) * 10 - 1;
  }

  if (currentValue < 1000) {
    return Math.ceil((currentValue * 1.2) / 10) * 10 - 1;
  }

  return Math.ceil((currentValue * 1.16) / 10) * 10 - 1;
}

function findBundleAnchorPrice(card) {
  const bundleLines = Array.from(card.querySelectorAll(".bundle-copy"));
  const normalValueLine = bundleLines.find((line) => line.textContent.includes("Normal value"));
  return normalValueLine ? parsePriceValue(normalValueLine.textContent) : 0;
}

function setupPriceMarkup(card) {
  const priceElement = card.querySelector(".price");

  if (!priceElement) {
    return;
  }

  const currentValue = parsePriceValue(priceElement.textContent);
  const anchorValue = findBundleAnchorPrice(card) || buildAnchorPrice(currentValue);

  priceElement.setAttribute("aria-label", `${formatPriceValue(currentValue)}`);
  priceElement.innerHTML = [
    `<span class="price-animator">`,
    `<span class="price-old" aria-hidden="true">${formatPriceValue(anchorValue)}</span>`,
    `<span class="price-current">${formatPriceValue(currentValue)}</span>`,
    `</span>`,
  ].join("");
}

function playPriceAnimation(card) {
  if (card.dataset.priceAnimated === "true") {
    return;
  }

  card.dataset.priceAnimated = "true";

  window.setTimeout(() => {
    card.classList.add("price-stage-old");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      card.classList.add("price-stage-crossed", "price-stage-final");
      return;
    }

    window.setTimeout(() => {
      card.classList.add("price-stage-crossed");
    }, 650);

    window.setTimeout(() => {
      card.classList.add("price-stage-final");
    }, 1180);
  }, 500);
}

buyButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const { plan, package: packageName, price } = button.dataset;
    const paymentUrl = `payment.html?${buildPaymentQuery(plan, packageName, price)}`;
    showToast("Opening secure UPI checkout for this plan.");
    window.setTimeout(() => {
      window.location.href = paymentUrl;
    }, 180);
  });
});

priceCards.forEach((card) => {
  setupPriceMarkup(card);
});

if (revealTargets.length > 0) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.01,
      rootMargin: "0px 0px -8% 0px",
    }
  );

  revealTargets.forEach((target) => {
    revealObserver.observe(target);
  });
}

if (priceCards.length > 0) {
  const priceObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          playPriceAnimation(entry.target);
          priceObserver.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.35,
      rootMargin: "0px 0px -6% 0px",
    }
  );

  priceCards.forEach((card) => {
    priceObserver.observe(card);
  });
}
