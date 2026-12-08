const API_URL = "/api/documents";

let documents = [];
let currentRenameId = null;
let currentUserId = null;
let currentView = "all";

const documentList = document.getElementById("document-list");
const documentCount = document.getElementById("document-count");
const messageBox = document.getElementById("message");

const createModal = new bootstrap.Modal(
    document.getElementById("createModal")
);

const renameModal = new bootstrap.Modal(
    document.getElementById("renameModal")
);


// ================= VIEW CONFIGURATION =================

const viewConfig = {
    all: {
        title: "My Workspace",
        heading: "Your Documents",
        description: "Everything you've created and everything shared with you."
    },
    shared: {
        title: "Shared with me",
        heading: "Shared Documents",
        description: "Documents other people have shared with you."
    },
    pinned: {
        title: "Pinned",
        heading: "Pinned Documents",
        description: "Your important documents, all in one place."
    },
    recent: {
        title: "Recent Documents",
        heading: "Recently Updated",
        description: "Your 10 most recently updated accessible documents."
    },
    ideas: {
        title: "Ideas",
        heading: "Ideas",
        description: "Documents organized in your Ideas collection."
    },
    backlogs: {
        title: "Backlogs",
        heading: "Backlogs",
        description: "Documents saved in your Backlogs collection."
    },
    projects: {
        title: "Projects",
        heading: "Projects",
        description: "Documents organized in your Projects collection."
    },
    archived: {
        title: "Archived",
        heading: "Archived Documents",
        description: "Your archived documents. You can restore them anytime."
    }
};


// ================= MESSAGE =================

function showMessage(message, type = "success") {

    messageBox.textContent = message;

    messageBox.className =
        `alert alert-${type === "error" ? "danger" : "success"} mt-3`;

    setTimeout(() => {

        messageBox.textContent = "";
        messageBox.className = "";

    }, 3000);

}


// ================= API RESPONSE =================

async function handleResponse(response) {

    if (response.status === 401) {

        window.location.href = "/html/login.html";

        throw new Error("Session expired. Please log in again.");

    }

    const data = await response.json();

    if (!response.ok) {

        throw new Error(
            data.message || "Something went wrong."
        );

    }

    return data;

}


// ================= UPDATE PAGE HEADING =================

function updatePageHeading(view) {

    const config = viewConfig[view];

    if (!config) return;

    const breadcrumb = document.getElementById("breadcrumb-title");
    const sectionTitle = document.getElementById("section-title");
    const sectionDescription = document.getElementById("section-description");

    if (breadcrumb) {
        breadcrumb.textContent = config.title;
    }

    if (sectionTitle) {
        sectionTitle.textContent = config.heading;
    }

    if (sectionDescription) {
        sectionDescription.textContent = config.description;
    }

}


// ================= SIDEBAR NAVIGATION =================

function initializeSidebar() {

    const navigationItems = document.querySelectorAll(
        ".sidebar-nav-item[data-view]"
    );

    navigationItems.forEach(item => {

        item.addEventListener("click", () => {

            const view = item.dataset.view;

            // Settings and Help are not implemented yet.
            if (view === "settings" || view === "help") {

                showMessage(
                    view === "settings"
                        ? "Settings is not available yet."
                        : "Help & Support is not available yet.",
                    "error"
                );

                return;

            }

            if (!viewConfig[view]) return;

            currentView = view;

            // Update active sidebar item.
            navigationItems.forEach(navItem => {
                navItem.classList.remove("active");
            });

            item.classList.add("active");

            // Reset the existing owner/shared filter.
            const filter = document.getElementById("document-filter");

            if (filter) {

                filter.value = "all";
                filter.disabled = view !== "all";

            }

            updatePageHeading(view);

            loadDocuments(view);

        });

    });

}


// ================= FETCH DOCUMENTS =================

async function loadDocuments(view = currentView) {

    try {

        documentList.textContent = "Loading documents...";

        let url;

        if (view === "recent") {

            url = `${API_URL}/recent`;

        } else if (view === "all") {

            url = API_URL;

        } else {

            url = `${API_URL}?view=${encodeURIComponent(view)}`;

        }

        const response = await fetch(url, {
            credentials: "same-origin"
        });

        const data = await handleResponse(response);

        documents = data.documents || [];

        renderDocuments();

    } catch (error) {

        console.error("Document Loading Error:", error);

        documentList.textContent = "Unable to load documents.";

        if (error.message !== "Session expired. Please log in again.") {
            showMessage(error.message, "error");
        }

    }

}


// ================= DOCUMENT HELPERS =================

function isDocumentOwner(doc) {

    return String(doc.owner?._id || doc.owner) === String(currentUserId);

}


function createButton(text, className, onClick) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = className;
    button.textContent = text;

    button.addEventListener("click", onClick);

    return button;

}


// ================= RENDER DOCUMENTS =================

function renderDocuments() {

    const searchValue = document
        .getElementById("search-documents")
        .value.trim()
        .toLowerCase();

    const filterValue = document
        .getElementById("document-filter")
        .value;


    const filteredDocuments = documents.filter(doc => {

        const matchesSearch = (doc.title || "")
            .toLowerCase()
            .includes(searchValue);

        const owner = isDocumentOwner(doc);

        // Apply the existing owner/shared filter only in My Workspace.
        const matchesFilter =
            currentView !== "all" ||
            filterValue === "all" ||
            (filterValue === "owned" && owner) ||
            (filterValue === "shared" && !owner);

        return matchesSearch && matchesFilter;

    });


    documentCount.textContent =
        `${filteredDocuments.length} document(s)`;

    documentList.replaceChildren();


    // ================= EMPTY STATE =================

    if (filteredDocuments.length === 0) {

        const empty = document.createElement("div");
        empty.className = "col-12";

        const state = document.createElement("div");
        state.className = "empty-state";

        const heading = document.createElement("h5");
        heading.textContent = "No documents found";

        const description = document.createElement("p");
        description.className = "text-muted mb-0";

        description.textContent =
            currentView === "archived"
                ? "You don't have any archived documents."
                : currentView === "pinned"
                    ? "Pin a document to see it here."
                    : "Create a new document to get started.";

        state.append(heading, description);
        empty.appendChild(state);
        documentList.appendChild(empty);

        return;

    }


    // ================= DOCUMENT CARDS =================

    filteredDocuments.forEach(doc => {

        const owner = isDocumentOwner(doc);

        const column = document.createElement("div");
        column.className = "col-md-6 col-lg-4";

        const card = document.createElement("div");
        card.className = "document-card";


        // DOCUMENT ICON

        const icon = document.createElement("div");
        icon.className = "document-icon";
        icon.textContent = "▤";


        // DOCUMENT TITLE

        const title = document.createElement("h5");
        title.className = "document-title";
        title.textContent = doc.title || "Untitled Document";


        // OWNER INFORMATION

        const ownerInfo = document.createElement("p");
        ownerInfo.className = "document-info";

        ownerInfo.textContent = owner
            ? "My document"
            : `Shared by ${doc.owner?.name || "Another user"}`;


        // CATEGORY INFORMATION

        const categoryInfo = document.createElement("p");
        categoryInfo.className = "document-info";

        categoryInfo.textContent =
            `Category: ${doc.category || "General"}`;


        // LAST UPDATED

        const updated = document.createElement("p");
        updated.className = "document-info";

        updated.textContent =
            `Last updated: ${new Date(doc.updatedAt).toLocaleString()}`;


        // ACTION CONTAINER

        const actions = document.createElement("div");
        actions.className = "document-actions";


        // STATUS BADGE

        const status = document.createElement("span");
        status.className = "badge text-bg-light";

        if (currentView === "archived") {

            status.textContent = "Archived";

        } else if (doc.isPinned) {

            status.textContent = owner ? "Pinned" : "Shared";

        } else {

            status.textContent = owner ? "Owner" : "Shared";

        }


        // BUTTON CONTAINER

        const buttons = document.createElement("div");
        buttons.className = "d-flex gap-2 flex-wrap";


        // ================= OPEN BUTTON =================

        const openButton = createButton(
            "Open",
            "btn btn-primary btn-sm",
            () => {

                window.location.href =
                    `/html/editor.html?id=${encodeURIComponent(doc._id)}`;

            }
        );

        buttons.appendChild(openButton);


        // ================= OWNER ACTIONS =================

        if (owner) {

            if (currentView === "archived") {

                // RESTORE BUTTON

                const restoreButton = createButton(
                    "Restore",
                    "btn btn-sm btn-outline-success",
                    () => toggleArchive(doc._id, false)
                );

                buttons.appendChild(restoreButton);

            } else {

                // PIN / UNPIN BUTTON

                const pinButton = createButton(
                    doc.isPinned ? "Unpin" : "Pin",
                    "btn btn-sm btn-outline-primary",
                    () => togglePin(doc._id, !doc.isPinned)
                );

                buttons.appendChild(pinButton);


                // ARCHIVE BUTTON

                const archiveButton = createButton(
                    "Archive",
                    "btn btn-sm btn-outline-secondary",
                    () => toggleArchive(doc._id, true)
                );

                buttons.appendChild(archiveButton);


                // CATEGORY SELECT

                const categorySelect = document.createElement("select");

                categorySelect.className = "form-select form-select-sm";
                categorySelect.setAttribute("aria-label", "Document category");

                const categories = [
                    "General",
                    "Ideas",
                    "Backlogs",
                    "Projects"
                ];

                categories.forEach(category => {

                    const option = document.createElement("option");

                    option.value = category;
                    option.textContent = category;

                    categorySelect.appendChild(option);

                });

                categorySelect.value = doc.category || "General";

                categorySelect.addEventListener("change", () => {

                    updateCategory(doc._id, categorySelect.value);

                });

                buttons.appendChild(categorySelect);


                // RENAME BUTTON

                const renameButton = createButton(
                    "Rename",
                    "btn btn-sm btn-outline-primary",
                    () => openRenameModal(doc._id, doc.title)
                );

                buttons.appendChild(renameButton);


                // DELETE BUTTON

                const deleteButton = createButton(
                    "Delete",
                    "btn btn-sm btn-outline-danger",
                    () => deleteDocument(doc._id)
                );

                buttons.appendChild(deleteButton);

            }

        }


        // ADD ELEMENTS

        actions.append(status, buttons);

        card.append(
            icon,
            title,
            ownerInfo,
            categoryInfo,
            updated,
            actions
        );

        column.appendChild(card);

        documentList.appendChild(column);

    });

}


// ================= PIN / UNPIN =================

async function togglePin(id, isPinned) {

    try {

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(id)}/pin`,
            {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ isPinned })
            }
        );

        const data = await handleResponse(response);

        showMessage(data.message || "Pin status updated.");

        await loadDocuments();

    } catch (error) {

        showMessage(error.message, "error");

    }

}


// ================= ARCHIVE / RESTORE =================

async function toggleArchive(id, isArchived) {

    const confirmed = confirm(
        isArchived
            ? "Are you sure you want to archive this document?"
            : "Restore this document to your workspace?"
    );

    if (!confirmed) return;

    try {

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(id)}/archive`,
            {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ isArchived })
            }
        );

        const data = await handleResponse(response);

        showMessage(data.message || "Archive status updated.");

        await loadDocuments();

    } catch (error) {

        showMessage(error.message, "error");

    }

}


// ================= UPDATE CATEGORY =================

async function updateCategory(id, category) {

    try {

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(id)}/category`,
            {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ category })
            }
        );

        const data = await handleResponse(response);

        showMessage(data.message || "Category updated.");

        await loadDocuments();

    } catch (error) {

        showMessage(error.message, "error");

        await loadDocuments();

    }

}


// ================= CURRENT USER =================

async function initializeDashboard() {

    try {

        const response = await fetch("/api/auth/me", {
            credentials: "same-origin"
        });

        const data = await handleResponse(response);

        currentUserId = data.user.id || data.user._id;

        document.getElementById("navbar-user").textContent =
            data.user.name;

        document.getElementById("welcome-heading").textContent =
            `Welcome, ${data.user.name}!`;


        initializeSidebar();

        await loadDocuments();

    } catch (error) {

        console.error("Dashboard Initialization Error:", error);

        if (error.message !== "Session expired. Please log in again.") {
            showMessage("Unable to load dashboard.", "error");
        }

    }

}


// ================= CREATE DOCUMENT =================

document.getElementById("create-document-btn")
    .addEventListener("click", () => {

        document.getElementById("document-title").value = "";

        createModal.show();

    });


document.getElementById("save-document-btn")
    .addEventListener("click", async () => {

        const title = document
            .getElementById("document-title")
            .value.trim();

        if (!title) {

            showMessage("Please enter a document title", "error");

            return;

        }

        const button = document.getElementById("save-document-btn");

        button.disabled = true;
        button.textContent = "Creating...";

        try {

            const response = await fetch(API_URL, {

                method: "POST",

                credentials: "same-origin",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({ title })

            });

            const data = await handleResponse(response);

            createModal.hide();

            showMessage("Document created successfully!");

            // Newly created documents belong in My Workspace.
            currentView = "all";

            document.querySelectorAll(".sidebar-nav-item[data-view]")
                .forEach(item => {
                    item.classList.toggle(
                        "active",
                        item.dataset.view === "all"
                    );
                });

            document.getElementById("document-filter").disabled = false;
            document.getElementById("document-filter").value = "all";

            updatePageHeading("all");

            await loadDocuments("all");

        } catch (error) {

            showMessage(error.message, "error");

        } finally {

            button.disabled = false;
            button.textContent = "Create Document";

        }

    });


// ================= RENAME DOCUMENT =================

function openRenameModal(id, title) {

    currentRenameId = id;

    document.getElementById("rename-title").value = title;

    renameModal.show();

}


document.getElementById("confirm-rename-btn")
    .addEventListener("click", async () => {

        const title = document
            .getElementById("rename-title")
            .value.trim();

        if (!title) {

            showMessage("Title cannot be empty", "error");

            return;

        }

        try {

            const response = await fetch(
                `${API_URL}/${encodeURIComponent(currentRenameId)}`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ title })
                }
            );

            const data = await handleResponse(response);

            renameModal.hide();

            showMessage("Document renamed successfully!");

            await loadDocuments();

        } catch (error) {

            showMessage(error.message, "error");

        }

    });


// ================= DELETE DOCUMENT =================

async function deleteDocument(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(id)}`,
            {
                method: "DELETE",
                credentials: "same-origin"
            }
        );

        const data = await handleResponse(response);

        showMessage("Document deleted successfully!");

        await loadDocuments();

    } catch (error) {

        showMessage(error.message, "error");

    }

}


// ================= SEARCH & FILTER =================

document.getElementById("search-documents")
    .addEventListener("input", renderDocuments);


document.getElementById("document-filter")
    .addEventListener("change", renderDocuments);


// ================= LOGOUT =================

document.getElementById("logout-btn")
    .addEventListener("click", async () => {

        const button = document.getElementById("logout-btn");

        button.disabled = true;

        try {

            const response = await fetch(
                "/api/auth/logout",
                {
                    method: "POST",
                    credentials: "same-origin"
                }
            );

            if (!response.ok) {

                throw new Error("Unable to logout. Please try again.");

            }

            window.location.replace("/html/login.html");

        } catch (error) {

            showMessage(error.message, "error");

            button.disabled = false;

        }

    });


// ================= RENAME MODAL ACCESSIBILITY FIX =================

const renameModalElement =
    document.getElementById("renameModal");

if (renameModalElement) {

    renameModalElement.addEventListener(
        "hide.bs.modal",
        function () {

            const activeElement = document.activeElement;

            if (renameModalElement.contains(activeElement)) {

                activeElement.blur();

            }

        }
    );

}


/* =========================================
   SIDEBAR COLLAPSE / EXPAND
========================================= */

function initializeSidebarToggle() {

    const appShell = document.querySelector(".app-shell");
    const toggleButton = document.getElementById("sidebar-toggle");

    if (!appShell || !toggleButton) return;

    const icon = toggleButton.querySelector("i");

    // Restore previous sidebar state.
    const savedState = localStorage.getItem("syncnote-sidebar-collapsed");

    function updateSidebar(collapsed) {

        appShell.classList.toggle("sidebar-collapsed", collapsed);

        toggleButton.setAttribute(
            "aria-expanded",
            String(!collapsed)
        );

        toggleButton.setAttribute(
            "aria-label",
            collapsed ? "Expand sidebar" : "Collapse sidebar"
        );

        toggleButton.title = collapsed
            ? "Expand sidebar"
            : "Collapse sidebar";

        icon.className = collapsed
            ? "bi bi-chevron-right"
            : "bi bi-chevron-left";

        // Add tooltips to navigation items.
        document.querySelectorAll(".sidebar-nav-item[data-view]")
            .forEach(item => {

                const label = item.querySelector("span");

                item.title = collapsed && label
                    ? label.textContent.trim()
                    : "";

            });

        localStorage.setItem(
            "syncnote-sidebar-collapsed",
            String(collapsed)
        );
    }

    updateSidebar(savedState === "true");

    toggleButton.addEventListener("click", () => {

        const collapsed = !appShell.classList.contains(
            "sidebar-collapsed"
        );

        updateSidebar(collapsed);

    });
}



// ================= INITIALIZE ===============
initializeSidebarToggle();
initializeDashboard();