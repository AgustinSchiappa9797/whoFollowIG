const fileInput = document.getElementById("fileInput");
const dropZone = document.getElementById("dropZone");
const statusEl = document.getElementById("status");
const tableBody = document.getElementById("tableBody");
const searchInput = document.getElementById("search");
const exportCsvButton = document.getElementById("exportCsvButton");
const tabsContainer = document.getElementById("tabs");
const emptyState = document.getElementById("emptyState");

const summarySection = document.getElementById("summary");
const resultsSection = document.getElementById("results");

const followersCountEl = document.getElementById("followersCount");
const followingCountEl = document.getElementById("followingCount");
const notFollowingBackCountEl = document.getElementById("notFollowingBackCount");
const fansCountEl = document.getElementById("fansCount");
const mutualsCountEl = document.getElementById("mutualsCount");

const detailModal = document.getElementById("detailModal");
const modalBackdrop = document.getElementById("modalBackdrop");
const closeModalButton = document.getElementById("closeModalButton");
const modalBody = document.getElementById("modalBody");

const mobileCards = document.getElementById("mobileCards");
const viewTitle = document.getElementById("viewTitle");
const viewCount = document.getElementById("viewCount");

const analysisInfo = document.getElementById("analysisInfo");
const analysisFileName = document.getElementById("analysisFileName");
const analysisDate = document.getElementById("analysisDate");
const clearAnalysisButton = document.getElementById("clearAnalysis");

const howToExport = document.getElementById("howToExport");

function getTabLabel(tabKey) {
    const labels = {
        notFollowingBack: "No te siguen",
        fans: "No seguís",
        mutuals: "Mutuos",
        followers: "Seguidores",
        following: "Seguidos"
    };

    return labels[tabKey] || tabKey;
}

let appData = {
    followers: [],
    following: [],
    notFollowingBack: [],
    fans: [],
    mutuals: []
};

let activeTab = "notFollowingBack";
let currentTableRows = [];

fileInput.addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    await processZipFile(file);
});

dropZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", async (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragover");

    const file = event.dataTransfer.files[0];
    if (!file) return;

    await processZipFile(file);
});

tabsContainer.addEventListener("click", (event) => {
    const button = event.target.closest(".tab");
    if (!button) return;

    document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));
    button.classList.add("active");

    activeTab = button.dataset.tab;
    renderActiveTable();

    if (window.innerWidth < 768) {
        searchInput.blur();
    }
});

searchInput.addEventListener("input", () => {
    renderActiveTable();
});

exportCsvButton.addEventListener("click", () => {
    const rows = getFilteredRowsForActiveTab();
    exportUsersToCsv(rows, activeTab);
});

tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("[data-detail-index]");
    if (!button) return;

    const index = Number(button.dataset.detailIndex);
    const row = currentTableRows[index];
    if (!row) return;

    openDetailModal(row);
});

modalBackdrop.addEventListener("click", closeDetailModal);
closeModalButton.addEventListener("click", closeDetailModal);

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeDetailModal();
    }
});

if (clearAnalysisButton) {
    clearAnalysisButton.addEventListener("click", resetAnalysisState);
}

restoreSavedAnalysisMeta();

function restoreSavedAnalysisMeta() {
    try {
        const savedAnalysis = localStorage.getItem("igFollowInspectorLastAnalysis");
        if (!savedAnalysis) return;

        const meta = JSON.parse(savedAnalysis);
        if (!meta?.fileName || !meta?.date) return;

        showAnalysisInfo(meta);
    } catch {
        localStorage.removeItem("igFollowInspectorLastAnalysis");
    }
}

function resetAnalysisState() {
    localStorage.removeItem("igFollowInspectorLastAnalysis");

    if (analysisInfo) {
        analysisInfo.classList.add("hidden");
    }

    if (summarySection) {
        summarySection.classList.add("hidden");
    }

    if (resultsSection) {
        resultsSection.classList.add("hidden");
    }

    if (emptyState) {
        emptyState.classList.add("hidden");
    }

    if (howToExport) {
        howToExport.classList.remove("hidden");
    }

    tableBody.innerHTML = "";
    mobileCards.innerHTML = "";
    searchInput.value = "";
    setStatus("");

    appData = {
        followers: [],
        following: [],
        notFollowingBack: [],
        fans: [],
        mutuals: []
    };

    activeTab = "notFollowingBack";
    currentTableRows = [];

    document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));
    const defaultTab = document.querySelector('.tab[data-tab="notFollowingBack"]');
    if (defaultTab) {
        defaultTab.classList.add("active");
    }

    if (tabsContainer) {
        tabsContainer.scrollLeft = 0;
    }

    viewTitle.textContent = "Vista actual: No te siguen";
    viewCount.textContent = "0 resultados";

    analysisFileName.textContent = "";
    analysisDate.textContent = "";

    if (fileInput) {
        fileInput.value = "";
    }
}

function showAnalysisInfo(meta) {
    analysisFileName.textContent = meta.fileName;

    const date = new Date(meta.date);
    analysisDate.textContent =
        date.toLocaleDateString() +
        " " +
        date.toLocaleTimeString();

    analysisInfo.classList.remove("hidden");
}

async function processZipFile(file) {
    try {
        setStatus("Abriendo ZIP...", "default");

        const zip = await JSZip.loadAsync(file);
        const fileNames = Object.keys(zip.files);

        const followersFiles = findFollowersFiles(fileNames);
        const followingFiles = findFollowingFiles(fileNames);

        if (!followersFiles.length) {
            throw new Error("No encontré archivos de followers en el ZIP.");
        }

        if (!followingFiles.length) {
            throw new Error("No encontré archivos de following en el ZIP.");
        }

        let followers = [];
        let following = [];

        setStatus("Procesando followers...", "default");
        for (const fileName of followersFiles) {
            const content = await zip.files[fileName].async("string");

            if (fileName.endsWith(".html")) {
                followers = followers.concat(parseFollowersHTML(content, fileName));
            } else if (fileName.endsWith(".json")) {
                followers = followers.concat(parseFollowersJSON(content, fileName));
            }
        }

        setStatus("Procesando following...", "default");
        for (const fileName of followingFiles) {
            const content = await zip.files[fileName].async("string");

            if (fileName.endsWith(".html")) {
                following = following.concat(parseFollowingHTML(content, fileName));
            } else if (fileName.endsWith(".json")) {
                following = following.concat(parseFollowingJSON(content, fileName));
            }
        }

        followers = uniqueUsers(followers);
        following = uniqueUsers(following);

        appData = compareUsers(followers, following);

        renderSummary(appData);
        renderActiveTable();

        summarySection.classList.remove("hidden");
        resultsSection.classList.remove("hidden");

        if (howToExport) {
            howToExport.classList.add("hidden");
        }

        const conflicts = [...followers, ...following].filter((u) => u.hasMismatch).length;
        setStatus(
            `Listo. Seguidores: ${appData.followers.length}. Seguidos: ${appData.following.length}. Registros con posible inconsistencia: ${conflicts}.`,
            "success"
        );

        const analysisMeta = {
            fileName: file.name,
            date: new Date().toISOString()
        };

        localStorage.setItem("igFollowInspectorLastAnalysis", JSON.stringify(analysisMeta));
        showAnalysisInfo(analysisMeta);
    } catch (error) {
        setStatus(error.message || "Ocurrió un error procesando el ZIP.", "error");
        summarySection.classList.add("hidden");
        resultsSection.classList.add("hidden");

        if (howToExport) {
            howToExport.classList.remove("hidden");
        }
    }
}

function findFollowersFiles(fileNames) {
    return fileNames.filter((name) => {
        const lower = name.toLowerCase();
        return /(^|\/)followers(_\d+)?\.(html|json)$/.test(lower);
    });
}

function findFollowingFiles(fileNames) {
    return fileNames.filter((name) => {
        const lower = name.toLowerCase();
        return /(^|\/)following\.(html|json)$/.test(lower);
    });
}

function setStatus(text, type = "default") {
    statusEl.textContent = text;
    statusEl.dataset.type = type;
}

function normalizeUsername(username) {
    return String(username || "")
        .trim()
        .replace(/^@+/, "")
        .toLowerCase();
}

function uniqueUsers(users) {
    const map = new Map();

    users.forEach((user) => {
        const normalized = normalizeUsername(user.username);
        if (!normalized) return;

        const existing = map.get(normalized);

        const normalizedUser = {
            ...user,
            username: normalized
        };

        if (!existing) {
            map.set(normalized, normalizedUser);
            return;
        }

        map.set(normalized, mergeUserRecords(existing, normalizedUser));
    });

    return Array.from(map.values()).sort((a, b) => a.username.localeCompare(b.username));
}

function mergeUserRecords(a, b) {
    return {
        username: a.username || b.username,
        href: a.href || b.href || "",
        rawText: a.rawText || b.rawText || "",
        extractedFrom: a.extractedFrom || b.extractedFrom || "",
        sourceFile: a.sourceFile || b.sourceFile || "",
        profileUrl: a.profileUrl || b.profileUrl || "",
        hasMismatch: Boolean(a.hasMismatch || b.hasMismatch),
        extractedUsernameFromHref: a.extractedUsernameFromHref || b.extractedUsernameFromHref || "",
        extractedUsernameFromText: a.extractedUsernameFromText || b.extractedUsernameFromText || ""
    };
}

function makeUserRecord({
    username,
    href = "",
    rawText = "",
    extractedFrom = "",
    sourceFile = "",
    extractedUsernameFromHref = "",
    extractedUsernameFromText = ""
}) {
    const normalizedUsername = normalizeUsername(username);
    const normalizedHrefUsername = normalizeUsername(extractedUsernameFromHref);
    const normalizedTextUsername = normalizeUsername(extractedUsernameFromText);

    const hasMismatch =
        normalizedHrefUsername &&
        normalizedTextUsername &&
        normalizedHrefUsername !== normalizedTextUsername;

    return {
        username: normalizedUsername,
        href,
        rawText,
        extractedFrom,
        sourceFile,
        profileUrl: normalizedUsername ? `https://instagram.com/${normalizedUsername}` : "",
        hasMismatch,
        extractedUsernameFromHref: normalizedHrefUsername,
        extractedUsernameFromText: normalizedTextUsername
    };
}

function compareUsers(followers, following) {
    const followersSet = new Set(followers.map((user) => user.username));
    const followingSet = new Set(following.map((user) => user.username));

    const notFollowingBack = following.filter((user) => !followersSet.has(user.username));
    const fans = followers.filter((user) => !followingSet.has(user.username));
    const mutuals = following.filter((user) => followersSet.has(user.username));

    return {
        followers,
        following,
        notFollowingBack: sortUsers(notFollowingBack),
        fans: sortUsers(fans),
        mutuals: sortUsers(mutuals)
    };
}

function sortUsers(users) {
    return [...users].sort((a, b) => a.username.localeCompare(b.username));
}

function renderSummary(data) {
    followersCountEl.textContent = data.followers.length;
    followingCountEl.textContent = data.following.length;
    notFollowingBackCountEl.textContent = data.notFollowingBack.length;
    fansCountEl.textContent = data.fans.length;
    mutualsCountEl.textContent = data.mutuals.length;
}

function getRowsForActiveTab() {
    return appData[activeTab] || [];
}

function getFilteredRowsForActiveTab() {
    const term = searchInput.value.trim().toLowerCase();
    const rows = getRowsForActiveTab();

    if (!term) return rows;

    return rows.filter((user) => {
        return (
            user.username.includes(term) ||
            user.rawText.toLowerCase().includes(term) ||
            user.sourceFile.toLowerCase().includes(term)
        );
    });
}

function renderActiveTable() {
    const rows = getFilteredRowsForActiveTab();
    currentTableRows = rows;

    tableBody.innerHTML = "";
    mobileCards.innerHTML = "";

    viewTitle.textContent = `Vista actual: ${getTabLabel(activeTab)}`;
    viewCount.textContent = `${rows.length} resultado${rows.length === 1 ? "" : "s"}`;

    if (!rows.length) {
        emptyState.classList.remove("hidden");
        return;
    }

    emptyState.classList.add("hidden");

    rows.forEach((user, index) => {
        renderDesktopRow(user, index);
        renderMobileCard(user, index);
    });
}

function renderDesktopRow(user, index) {
    const tr = document.createElement("tr");

    const sourceLabel = escapeHtml(shortFileName(user.sourceFile));
    const originBadge = user.hasMismatch
        ? `<span class="badge badge-warn">revisar</span>`
        : `<span class="badge badge-ok">${escapeHtml(user.extractedFrom || "ok")}</span>`;

    tr.innerHTML = `
      <td>@${escapeHtml(user.username)}</td>
      <td>
        <a href="${escapeAttribute(user.profileUrl)}" target="_blank" rel="noopener noreferrer">
          abrir perfil
        </a>
      </td>
      <td>
        <div>${sourceLabel}</div>
        <div class="muted">${originBadge}</div>
      </td>
      <td>
        <button class="detail-button" data-detail-index="${index}">
          ver origen
        </button>
      </td>
    `;

    tableBody.appendChild(tr);
}

function renderMobileCard(user, index) {
    const article = document.createElement("article");

    const badge = user.hasMismatch
        ? `<span class="badge badge-warn">revisar</span>`
        : `<span class="badge badge-ok">${escapeHtml(user.extractedFrom || "ok")}</span>`;

    article.className = "user-card";
    article.innerHTML = `
      <div class="user-card-top">
        <div>
          <div class="user-card-name">@${escapeHtml(user.username)}</div>
          <div class="user-card-sub">${escapeHtml(shortFileName(user.sourceFile))}</div>
        </div>
        <div>${badge}</div>
      </div>
  
      <div class="user-card-meta">
        <div class="meta-line">
          <strong>Origen</strong>
          <span>${escapeHtml(user.extractedFrom || "desconocido")}</span>
        </div>
        <div class="meta-line">
          <strong>Texto original</strong>
          <span>${escapeHtml(user.rawText || "(vacío)")}</span>
        </div>
      </div>
  
      <div class="user-card-actions">
        <a class="secondary-button" href="${escapeAttribute(user.profileUrl)}" target="_blank" rel="noopener noreferrer">
          Abrir perfil
        </a>
        <button class="detail-button" data-detail-index="${index}">
          Ver origen
        </button>
      </div>
    `;

    mobileCards.appendChild(article);
}

function openDetailModal(user) {
    const mismatchText = user.hasMismatch ? "Sí" : "No";

    modalBody.innerHTML = `
    <div class="detail-grid">
      <strong>Username normalizado</strong>
      <div class="codeish">@${escapeHtml(user.username || "")}</div>

      <strong>Texto original</strong>
      <div class="codeish">${escapeHtml(user.rawText || "(vacío)")}</div>

      <strong>Username desde texto</strong>
      <div class="codeish">${escapeHtml(user.extractedUsernameFromText || "(no disponible)")}</div>

      <strong>Username desde href</strong>
      <div class="codeish">${escapeHtml(user.extractedUsernameFromHref || "(no disponible)")}</div>

      <strong>Archivo fuente</strong>
      <div class="codeish">${escapeHtml(user.sourceFile || "(desconocido)")}</div>

      <strong>Método de extracción</strong>
      <div class="codeish">${escapeHtml(user.extractedFrom || "(desconocido)")}</div>

      <strong>Link original</strong>
      <div class="codeish">${escapeHtml(user.href || "(no disponible)")}</div>

      <strong>Posible inconsistencia</strong>
      <div class="codeish">${mismatchText}</div>
    </div>
  `;

    detailModal.classList.remove("hidden");
}

function closeDetailModal() {
    detailModal.classList.add("hidden");
}

function exportUsersToCsv(users, name) {
    const headers = [
        "username",
        "profile_url",
        "source_file",
        "raw_text",
        "href",
        "extracted_from",
        "username_from_text",
        "username_from_href",
        "has_mismatch"
    ];

    const rows = users.map((user) => [
        user.username,
        user.profileUrl,
        user.sourceFile,
        user.rawText,
        user.href,
        user.extractedFrom,
        user.extractedUsernameFromText,
        user.extractedUsernameFromHref,
        user.hasMismatch ? "true" : "false"
    ]);

    const csvContent = [headers, ...rows]
        .map((row) => row.map(csvEscape).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
}

function csvEscape(value) {
    const stringValue = String(value ?? "");
    return `"${stringValue.replace(/"/g, '""')}"`;
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
    return escapeHtml(value);
}

function shortFileName(path) {
    const parts = String(path || "").split("/");
    return parts[parts.length - 1] || path;
}

function extractUsernameFromUrl(url) {
    try {
        const cleanUrl = String(url || "").replace(/&amp;/g, "&");

        let match = cleanUrl.match(/instagram\.com\/_u\/([^/?#]+)/i);
        if (match) return normalizeUsername(match[1]);

        match = cleanUrl.match(/instagram\.com\/([^/?#]+)/i);
        if (!match) return "";

        const value = normalizeUsername(match[1]);

        if (["p", "stories", "explore", "reel", "reels", "accounts"].includes(value)) {
            return "";
        }

        return value;
    } catch {
        return "";
    }
}

function parseFollowersHTML(html, sourceFile) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const links = Array.from(doc.querySelectorAll("a"));
    const users = [];

    links.forEach((link) => {
        const href = link.getAttribute("href") || "";
        if (!href.includes("instagram.com")) return;

        const rawText = (link.textContent || "").trim();
        const usernameFromText = normalizeUsername(rawText);
        const usernameFromHref = extractUsernameFromUrl(href);

        const finalUsername = usernameFromText || usernameFromHref;
        if (!finalUsername) return;

        users.push(
            makeUserRecord({
                username: finalUsername,
                href,
                rawText,
                extractedFrom: usernameFromText ? "text" : "href",
                sourceFile,
                extractedUsernameFromHref: usernameFromHref,
                extractedUsernameFromText: usernameFromText
            })
        );
    });

    return users;
}

function parseFollowingHTML(html, sourceFile) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const links = Array.from(doc.querySelectorAll("a"));
    const users = [];

    links.forEach((link) => {
        const href = link.getAttribute("href") || "";
        if (!href.includes("instagram.com")) return;

        const rawText = (link.textContent || "").trim();
        const usernameFromText = normalizeUsername(rawText);
        const usernameFromHref = extractUsernameFromUrl(href);

        const finalUsername = usernameFromHref || usernameFromText;
        if (!finalUsername) return;

        users.push(
            makeUserRecord({
                username: finalUsername,
                href,
                rawText,
                extractedFrom: usernameFromHref ? "href" : "text",
                sourceFile,
                extractedUsernameFromHref: usernameFromHref,
                extractedUsernameFromText: usernameFromText
            })
        );
    });

    return users;
}

function parseFollowersJSON(content, sourceFile) {
    const json = JSON.parse(content);
    const users = [];

    if (Array.isArray(json)) {
        json.forEach((entry) => {
            const username = entry?.string_list_data?.[0]?.value;
            if (!username) return;

            users.push(
                makeUserRecord({
                    username,
                    rawText: username,
                    extractedFrom: "json",
                    sourceFile,
                    extractedUsernameFromText: username
                })
            );
        });
    }

    if (Array.isArray(json.relationships_followers)) {
        json.relationships_followers.forEach((entry) => {
            const username = entry?.string_list_data?.[0]?.value;
            if (!username) return;

            users.push(
                makeUserRecord({
                    username,
                    rawText: username,
                    extractedFrom: "json",
                    sourceFile,
                    extractedUsernameFromText: username
                })
            );
        });
    }

    return users;
}

function parseFollowingJSON(content, sourceFile) {
    const json = JSON.parse(content);
    const users = [];

    if (Array.isArray(json.relationships_following)) {
        json.relationships_following.forEach((entry) => {
            const username = entry?.string_list_data?.[0]?.value;
            if (!username) return;

            users.push(
                makeUserRecord({
                    username,
                    rawText: username,
                    extractedFrom: "json",
                    sourceFile,
                    extractedUsernameFromText: username
                })
            );
        });
    }

    if (Array.isArray(json)) {
        json.forEach((entry) => {
            const username = entry?.string_list_data?.[0]?.value;
            if (!username) return;

            users.push(
                makeUserRecord({
                    username,
                    rawText: username,
                    extractedFrom: "json",
                    sourceFile,
                    extractedUsernameFromText: username
                })
            );
        });
    }

    return users;
}