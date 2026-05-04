const paymentConfig = {
  brand: "heck.grow",
  payeeName: "heck.grow",
  upiId: "nandakishoreheck@fam",
  storageKey: "heckGrowCheckout",
  defaultNote: "heck.grow order payment",
};

function parseAmount(priceLabel) {
  const digits = String(priceLabel || "").replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

function createOrderId() {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("");
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `HG-${stamp}-${random}`;
}

function sanitizeState(rawState) {
  if (!rawState) {
    return null;
  }

  const amount = parseAmount(rawState.price || rawState.amount);

  if (!amount) {
    return null;
  }

  return {
    plan: rawState.plan || "heck.grow order",
    packageName: rawState.packageName || rawState.package || "Selected plan",
    price: rawState.price || `INR ${amount}`,
    amount,
    transactionId: rawState.transactionId || "",
    paidConfirmed: rawState.paidConfirmed === true || rawState.paidConfirmed === "true",
    orderId: rawState.orderId || createOrderId(),
  };
}

function saveState(state) {
  const nextState = sanitizeState(state);
  if (!nextState) {
    return null;
  }

  sessionStorage.setItem(paymentConfig.storageKey, JSON.stringify(nextState));
  return nextState;
}

function readStoredState() {
  try {
    const saved = sessionStorage.getItem(paymentConfig.storageKey);
    return saved ? sanitizeState(JSON.parse(saved)) : null;
  } catch (error) {
    return null;
  }
}

function readQueryState() {
  const params = new URLSearchParams(window.location.search);
  return sanitizeState({
    plan: params.get("plan"),
    package: params.get("package"),
    price: params.get("price"),
    amount: params.get("a"),
    transactionId: params.get("transactionId"),
    paidConfirmed: params.get("paidConfirmed"),
    orderId: params.get("orderId"),
  });
}

function getCheckoutState() {
  return saveState(readQueryState() || readStoredState());
}

function buildUpiLink(state) {
  const params = new URLSearchParams();
  params.set("pa", paymentConfig.upiId);
  params.set("pn", paymentConfig.payeeName);
  params.set("mc", "0000");
  params.set("tid", state.orderId);
  params.set("tr", state.orderId);
  params.set("tn", `${paymentConfig.defaultNote} ${state.packageName}`.slice(0, 70));
  params.set("am", String(state.amount));
  params.set("cu", "INR");
  return `upi://pay?${params.toString()}`;
}

function buildQrUrl(upiLink) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(upiLink)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderSummary(container, state) {
  if (!container || !state) {
    return;
  }

  container.innerHTML = [
    `<div class="summary-line">`,
    `<span>Order ID</span>`,
    `<strong>${escapeHtml(state.orderId)}</strong>`,
    `</div>`,
    `<div class="summary-line">`,
    `<span>Plan</span>`,
    `<strong>${escapeHtml(state.plan)}</strong>`,
    `</div>`,
    `<div class="summary-line">`,
    `<span>Package</span>`,
    `<strong>${escapeHtml(state.packageName)}</strong>`,
    `</div>`,
    `<div class="summary-line">`,
    `<span>Amount</span>`,
    `<strong>${formatCurrency(state.amount)}</strong>`,
    `</div>`,
    `<div class="summary-line">`,
    `<span>UPI ID</span>`,
    `<strong>${escapeHtml(paymentConfig.upiId)}</strong>`,
    `</div>`,
  ].join("");
}

function goHome() {
  window.location.href = "index.html#pricing";
}

function setupPaymentPage(state) {
  if (!state) {
    goHome();
    return;
  }

  const summary = document.getElementById("checkout-summary");
  const amountNodes = document.querySelectorAll("[data-checkout-amount]");
  const packageNodes = document.querySelectorAll("[data-checkout-package]");
  const upiNodes = document.querySelectorAll("[data-upi-id]");
  const orderNodes = document.querySelectorAll("[data-order-id]");
  const payButton = document.getElementById("pay-upi-button");
  const copyButton = document.getElementById("copy-upi-button");
  const continueForm = document.getElementById("payment-confirm-form");
  const transactionInput = document.getElementById("transaction-id");
  const qrImage = document.getElementById("upi-qr-image");
  const qrWrap = document.getElementById("upi-qr-wrap");
  const amountText = document.getElementById("amount-text");
  const upiLink = buildUpiLink(state);

  renderSummary(summary, state);
  amountNodes.forEach((node) => {
    node.textContent = formatCurrency(state.amount);
  });
  packageNodes.forEach((node) => {
    node.textContent = state.packageName;
  });
  upiNodes.forEach((node) => {
    node.textContent = paymentConfig.upiId;
  });
  orderNodes.forEach((node) => {
    node.textContent = state.orderId;
  });

  if (amountText) {
    amountText.classList.add("loading");
    window.setTimeout(() => {
      amountText.classList.remove("loading");
    }, 1200);
  }

  if (payButton) {
    payButton.href = upiLink;
  }

  if (copyButton) {
    copyButton.addEventListener("click", async () => {
      const copyPayload = [
        `Paying to ${paymentConfig.payeeName}`,
        `UPI ID: ${paymentConfig.upiId}`,
        `Amount: ${formatCurrency(state.amount)}`,
        `Order ID: ${state.orderId}`,
        `Package: ${state.packageName}`,
      ].join("\n");

      try {
        await navigator.clipboard.writeText(copyPayload);
        copyButton.textContent = "Copied payment details";
      } catch (error) {
        copyButton.textContent = "Copy unavailable";
      }
    });
  }

  if (qrImage) {
    qrImage.onload = () => {
      if (qrWrap) {
        qrWrap.classList.add("show");
      }
    };
    qrImage.src = buildQrUrl(upiLink);
    qrImage.alt = `UPI QR for order ${state.orderId}`;
  }

  if (continueForm) {
    if (transactionInput) {
      transactionInput.addEventListener("input", () => {
        transactionInput.value = transactionInput.value.replace(/\D/g, "").slice(0, 12);
        transactionInput.setCustomValidity("");
      });
    }

    continueForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const utrValue = transactionInput ? transactionInput.value.replace(/\D/g, "") : "";

      if (!/^\d{12}$/.test(utrValue)) {
        if (transactionInput) {
          transactionInput.value = utrValue;
          transactionInput.setCustomValidity("Enter a valid 12-digit UTR.");
          transactionInput.reportValidity();
        }
        return;
      }

      if (transactionInput) {
        transactionInput.value = utrValue;
        transactionInput.setCustomValidity("");
      }

      const nextState = saveState({
        ...state,
        transactionId: utrValue,
        paidConfirmed: true,
      });

      const params = new URLSearchParams();
      params.set("plan", nextState.plan);
      params.set("package", nextState.packageName);
      params.set("price", nextState.price);
      params.set("orderId", nextState.orderId);
      if (nextState.transactionId) {
        params.set("transactionId", nextState.transactionId);
      }
      params.set("paidConfirmed", "true");
      window.location.href = `order.html?${params.toString()}`;
    });
  }
}

function setupOrderPage(state) {
  if (!state || !state.paidConfirmed) {
    goHome();
    return;
  }

  const summary = document.getElementById("checkout-summary");
  const form = document.getElementById("order-form");
  const nextField = document.getElementById("form-next");
  const subjectField = document.getElementById("form-subject");
  const amountFields = document.querySelectorAll("[data-form-amount]");
  const packageFields = document.querySelectorAll("[data-form-package]");
  const orderNodes = document.querySelectorAll("[data-order-id]");
  const planField = document.getElementById("selected-plan");
  const packageField = document.getElementById("selected-package");
  const amountField = document.getElementById("selected-amount");
  const upiField = document.getElementById("selected-upi-id");
  const orderIdField = document.getElementById("selected-order-id");
  const transactionIdField = document.getElementById("selected-transaction-id");
  const confirmationField = document.getElementById("payment-confirmation");
  const targetLinkField = document.getElementById("target-link");

  renderSummary(summary, state);

  amountFields.forEach((node) => {
    node.textContent = formatCurrency(state.amount);
  });
  packageFields.forEach((node) => {
    node.textContent = state.packageName;
  });
  orderNodes.forEach((node) => {
    node.textContent = state.orderId;
  });

  if (planField) {
    planField.value = state.plan;
  }
  if (packageField) {
    packageField.value = state.packageName;
  }
  if (amountField) {
    amountField.value = formatCurrency(state.amount);
  }
  if (upiField) {
    upiField.value = paymentConfig.upiId;
  }
  if (orderIdField) {
    orderIdField.value = state.orderId;
  }
  if (transactionIdField) {
    transactionIdField.value = state.transactionId || "";
  }
  if (confirmationField) {
    confirmationField.value = "Customer marked payment as completed on checkout page";
  }
  if (subjectField) {
    subjectField.value = `New heck.grow order ${state.orderId}: ${state.packageName} - ${formatCurrency(state.amount)}`;
  }
  if (nextField) {
    const nextParams = new URLSearchParams();
    nextParams.set("plan", state.plan);
    nextParams.set("package", state.packageName);
    nextParams.set("amount", String(state.amount));
    nextParams.set("orderId", state.orderId);
    nextField.value = `${window.location.origin}${window.location.pathname.replace("order.html", "thank-you.html")}?${nextParams.toString()}`;
  }

  if (form) {
    form.addEventListener("submit", (event) => {
      if (targetLinkField) {
        let normalizedValue = targetLinkField.value.trim();

        if (/^instagram\.com\/.+/i.test(normalizedValue)) {
          normalizedValue = `https://${normalizedValue}`;
        }

        const isInstagramLink = /^https:\/\/(www\.)?instagram\.com\/.+$/i.test(normalizedValue);

        if (!isInstagramLink) {
          event.preventDefault();
          targetLinkField.setCustomValidity("Enter a valid Instagram link starting with instagram.com/ or https://instagram.com/.");
          targetLinkField.reportValidity();
          return;
        }

        targetLinkField.value = normalizedValue;
        targetLinkField.setCustomValidity("");
      }

      saveState(state);
    });
  }
}

function setupThankYouPage() {
  const params = new URLSearchParams(window.location.search);
  const state = sanitizeState({
    plan: params.get("plan"),
    package: params.get("package"),
    price: `INR ${params.get("amount") || ""}`,
    orderId: params.get("orderId"),
  }) || readStoredState();

  if (!state) {
    goHome();
    return;
  }

  renderSummary(document.getElementById("checkout-summary"), state);
  document.querySelectorAll("[data-checkout-amount]").forEach((node) => {
    node.textContent = formatCurrency(state.amount);
  });
  document.querySelectorAll("[data-checkout-package]").forEach((node) => {
    node.textContent = state.packageName;
  });
  document.querySelectorAll("[data-order-id]").forEach((node) => {
    node.textContent = state.orderId;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  const state = getCheckoutState();

  if (page === "payment") {
    setupPaymentPage(state);
  }

  if (page === "order") {
    setupOrderPage(state);
  }

  if (page === "thank-you") {
    setupThankYouPage();
  }
});
