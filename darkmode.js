const ATTR_DONE = "data-sdm-done";
const STYLE_ID = "smart-dark-mode-base";

// Base styles to handle scrollbars, inputs, and default page background safely
const BASE_CSS = `
  html, body {
    background-color: #121212 !important;
    color: #e4e4e7 !important;
  }
  :root {
    color-scheme: dark !important;
  }
  input, textarea, select {
    background-color: #1e1e20 !important;
    color: #e4e4e7 !important;
    border-color: #3f3f46 !important;
  }
  a {
    color: #7ab8ff !important;
  }
`;

let isEnabled = false;
let observer = null;

// Parse rgb/rgba string to [r, g, b, a]
function parseColor(str) {
  if (!str || str === "transparent") return null;
  const match = str.match(/rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*\)/);
  if (!match) return null;
  const r = parseFloat(match[1]);
  const g = parseFloat(match[2]);
  const b = parseFloat(match[3]);
  const a = match[4] !== undefined ? parseFloat(match[4]) : 1;
  if (a < 0.1) return null;
  return [r, g, b, a];
}

// Perceived luminance (0 = black, 255 = white)
function getLuminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

// Convert a light background color into a dark shade while preserving subtle tint
function darkenColor(r, g, b, lum) {
  // Map light luminance (150..255) into dark range (18..42)
  const targetLum = Math.max(18, Math.min(44, 44 - ((lum - 150) / 105) * 26));
  const scale = targetLum / Math.max(lum, 1);

  // Desaturate slightly so pastel backgrounds don't turn neon/muddy
  const nr = Math.round(r * scale * 0.6 + targetLum * 0.4);
  const ng = Math.round(g * scale * 0.6 + targetLum * 0.4);
  const nb = Math.round(b * scale * 0.6 + targetLum * 0.4);
  return `rgb(${nr}, ${ng}, ${nb})`;
}

// Convert a dark text color into a soft readable light shade
function lightenColor(r, g, b, lum) {
  const targetLum = Math.min(235, Math.max(190, 235 - (lum / 130) * 40));
  const nr = Math.round(targetLum);
  const ng = Math.round(targetLum);
  const nb = Math.round(Math.min(242, targetLum + 4));
  return `rgb(${nr}, ${ng}, ${nb})`;
}

// Darken overly bright borders
function darkenBorder(r, g, b, lum) {
  const val = Math.max(45, Math.min(72, Math.round(72 - ((lum - 160) / 95) * 25)));
  return `rgb(${val}, ${val}, ${val + 4})`;
}

function processElement(el) {
  if (!el || el.nodeType !== 1) return;
  const tag = el.tagName;
  if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "IMG" || tag === "VIDEO" || tag === "CANVAS" || tag === "IFRAME") {
    return;
  }

  const cs = window.getComputedStyle(el);

  // 1. Check background color (skip elements that already have a background image)
  if (!cs.backgroundImage || cs.backgroundImage === "none") {
    const bg = parseColor(cs.backgroundColor);
    if (bg) {
      const lum = getLuminance(bg[0], bg[1], bg[2]);
      // Only darken if the background is actually light (> 150)
      if (lum > 150) {
        if (!el.hasAttribute("data-sdm-orig-bg")) {
          el.setAttribute("data-sdm-orig-bg", el.style.backgroundColor || "");
        }
        el.style.setProperty("background-color", darkenColor(bg[0], bg[1], bg[2], lum), "important");
      }
    }
  }

  // 2. Check text color
  const fg = parseColor(cs.color);
  if (fg) {
    const lum = getLuminance(fg[0], fg[1], fg[2]);
    // Only lighten if text is actually dark (< 130)
    if (lum < 130) {
      if (!el.hasAttribute("data-sdm-orig-color")) {
        el.setAttribute("data-sdm-orig-color", el.style.color || "");
      }
      el.style.setProperty("color", lightenColor(fg[0], fg[1], fg[2], lum), "important");
    }
  }

  // 3. Check borders so white/light divider lines don't glare
  const bColor = parseColor(cs.borderTopColor);
  if (bColor && parseFloat(cs.borderTopWidth) > 0) {
    const lum = getLuminance(bColor[0], bColor[1], bColor[2]);
    if (lum > 160) {
      if (!el.hasAttribute("data-sdm-orig-border")) {
        el.setAttribute("data-sdm-orig-border", el.style.borderColor || "");
      }
      el.style.setProperty("border-color", darkenBorder(bColor[0], bColor[1], bColor[2], lum), "important");
    }
  }

  el.setAttribute(ATTR_DONE, "1");
}

function scanSubtree(root) {
  if (!root || !isEnabled) return;
  processElement(root);
  const all = root.querySelectorAll ? root.querySelectorAll("*") : [];
  for (let i = 0; i < all.length; i++) {
    processElement(all[i]);
  }
}

function enableDarkMode() {
  if (isEnabled) return;
  isEnabled = true;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = BASE_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  if (document.body) {
    scanSubtree(document.body);
  }

  // Watch for dynamically added elements (SPA navigation, lazy-loaded cards, modals)
  observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) {
          scanSubtree(node);
        }
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

function disableDarkMode() {
  if (!isEnabled) return;
  isEnabled = false;

  if (observer) {
    observer.disconnect();
    observer = null;
  }

  const base = document.getElementById(STYLE_ID);
  if (base) base.remove();

  // Restore original inline styles
  document.querySelectorAll(`[${ATTR_DONE}]`).forEach((el) => {
    if (el.hasAttribute("data-sdm-orig-bg")) {
      const orig = el.getAttribute("data-sdm-orig-bg");
      if (orig) el.style.backgroundColor = orig;
      else el.style.removeProperty("background-color");
      el.removeAttribute("data-sdm-orig-bg");
    }
    if (el.hasAttribute("data-sdm-orig-color")) {
      const orig = el.getAttribute("data-sdm-orig-color");
      if (orig) el.style.color = orig;
      else el.style.removeProperty("color");
      el.removeAttribute("data-sdm-orig-color");
    }
    if (el.hasAttribute("data-sdm-orig-border")) {
      const orig = el.getAttribute("data-sdm-orig-border");
      if (orig) el.style.borderColor = orig;
      else el.style.removeProperty("border-color");
      el.removeAttribute("data-sdm-orig-border");
    }
    el.removeAttribute(ATTR_DONE);
  });
}

function checkAndApply() {
  const host = window.location.hostname;
  browser.storage.local.get(["globalEnabled", "disabledSites"]).then((data) => {
    const globalEnabled = data.globalEnabled !== false;
    const disabledSites = data.disabledSites || [];

    if (!globalEnabled || disabledSites.includes(host)) {
      disableDarkMode();
    } else {
      enableDarkMode();
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", checkAndApply);
} else {
  checkAndApply();
}

browser.runtime.onMessage.addListener((message) => {
  if (message.action === "update") {
    checkAndApply();
  }
});
