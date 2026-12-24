const globalToggle = document.getElementById("globalToggle");
const siteToggle = document.getElementById("siteToggle");
const siteNameEl = document.getElementById("siteName");

let currentHost = "";
let currentTabId = null;

async function init() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tabs[0] || !tabs[0].url) return;

  currentTabId = tabs[0].id;
  try {
    currentHost = new URL(tabs[0].url).hostname;
    siteNameEl.textContent = currentHost || "Browser page";
  } catch {
    siteNameEl.textContent = "Unsupported page";
    siteToggle.disabled = true;
    return;
  }

  const data = await browser.storage.local.get(["globalEnabled", "disabledSites"]);
  const globalEnabled = data.globalEnabled !== false;
  const disabledSites = data.disabledSites || [];

  globalToggle.checked = globalEnabled;
  updateSiteButton(disabledSites.includes(currentHost));
}

function updateSiteButton(isDisabled) {
  siteToggle.textContent = isDisabled ? "Enable on this site" : "Disable on this site";
}

function notifyTab() {
  if (currentTabId) {
    browser.tabs.sendMessage(currentTabId, { action: "update" }).catch(() => {});
  }
}

globalToggle.addEventListener("change", async () => {
  await browser.storage.local.set({ globalEnabled: globalToggle.checked });
  notifyTab();
});

siteToggle.addEventListener("click", async () => {
  const data = await browser.storage.local.get(["disabledSites"]);
  let disabledSites = data.disabledSites || [];

  if (disabledSites.includes(currentHost)) {
    disabledSites = disabledSites.filter((site) => site !== currentHost);
    updateSiteButton(false);
  } else {
    disabledSites.push(currentHost);
    updateSiteButton(true);
  }

  await browser.storage.local.set({ disabledSites });
  notifyTab();
});

init();
