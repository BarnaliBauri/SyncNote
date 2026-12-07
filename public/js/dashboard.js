
const API_URL = "/api/documents";

let documents = [];
let currentRenameId = null;
let currentUserId = null;

const documentList = document.getElementById("document-list");
const documentCount = document.getElementById("document-count");
const messageBox = document.getElementById("message");

const createModal = new bootstrap.Modal(
    document.getElementById("createModal")
);

const renameModal = new bootstrap.Modal(
    document.getElementById("renameModal")
);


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


// ================= FETCH DOCUMENTS =================

async function loadDocuments() {

    try {

        documentList.textContent = "Loading documents...";

        const response = await fetch(API_URL);

        if (response.status === 401) {

            window.location.href = "/html/login.html";
            return;

        }

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.message || "Unable to load documents"
            );

        }

        documents = data.documents || [];

        renderDocuments();

    } catch (error) {

        console.error(
            "Document Loading Error:",
            error
        );

        documentList.textContent =
            "Unable to load documents.";

    }

}


// ================= RENDER DOCUMENTS =================

function renderDocuments() {

    const searchValue = document
        .getElementById("search-documents")
        .value.trim().toLowerCase();

    const filterValue = document
        .getElementById("document-filter")
        .value;


    const filteredDocuments = documents.filter(doc => {

        const matchesSearch = (doc.title || "")
            .toLowerCase()
            .includes(searchValue);

        const isOwner =
            String(doc.owner?._id || doc.owner) === String(currentUserId);

        const matchesFilter =
            filterValue === "all" ||
            (filterValue === "owned" && isOwner) ||
            (filterValue === "shared" && !isOwner);

        return matchesSearch && matchesFilter;

    });


    documentCount.textContent =
        `${filteredDocuments.length} document(s)`;

    documentList.replaceChildren();


    // EMPTY STATE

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
            "Create a new document to get started.";

        state.append(heading, description);

        empty.appendChild(state);

        documentList.appendChild(empty);

        return;

    }


    // DOCUMENT CARDS

    filteredDocuments.forEach(doc => {

        const isOwner =
            String(doc.owner?._id || doc.owner) === String(currentUserId);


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
        title.textContent = doc.title;


        // OWNER INFORMATION

        const owner = document.createElement("p");
        owner.className = "document-info";

        owner.textContent = isOwner
            ? "My document"
            : `Shared by ${doc.owner?.name || "Another user"}`;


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

        status.textContent = isOwner
            ? "Owner"
            : "Shared";


        // BUTTON CONTAINER

        const buttons = document.createElement("div");
        buttons.className = "d-flex gap-2 flex-wrap";


        // ================= OPEN BUTTON =================

        const openButton = document.createElement("button");

        openButton.type = "button";
        openButton.className = "btn btn-primary btn-sm";

        openButton.innerHTML =
            '<i class="bi bi-pencil-square"></i> Open';

        openButton.addEventListener("click", () => {

            window.location.href =
                `/html/editor.html?id=${encodeURIComponent(doc._id)}`;

        });

        buttons.appendChild(openButton);


        // ================= RENAME BUTTON =================

        if (isOwner) {

            const renameButton = document.createElement("button");

            renameButton.type = "button";

            renameButton.className =
                "btn btn-sm btn-outline-primary";

            renameButton.textContent = "Rename";

            renameButton.addEventListener("click", () => {

                openRenameModal(
                    doc._id,
                    doc.title
                );

            });


            // ================= DELETE BUTTON =================

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";

            deleteButton.className =
                "btn btn-sm btn-outline-danger";

            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {

                deleteDocument(doc._id);

            });

            buttons.append(
                renameButton,
                deleteButton
            );

        }


        // ADD ELEMENTS

        actions.append(
            status,
            buttons
        );

        card.append(
            icon,
            title,
            owner,
            updated,
            actions
        );

        column.appendChild(card);

        documentList.appendChild(column);

    });

}


// ================= CURRENT USER =================

async function initializeDashboard() {

    try {

        const response = await fetch("/api/auth/me");

        if (!response.ok) {

            window.location.href = "/html/login.html";
            return;

        }

        const data = await response.json();

        currentUserId =
            data.user.id || data.user._id;


        document.getElementById("navbar-user").textContent =
            data.user.name;

        document.getElementById("welcome-heading").textContent =
            `Welcome, ${data.user.name}!`;


        await loadDocuments();

    } catch (error) {

        console.error(
            "Dashboard Initialization Error:",
            error
        );

        showMessage(
            "Unable to load dashboard.",
            "error"
        );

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

            showMessage(
                "Please enter a document title",
                "error"
            );

            return;

        }


        const button =
            document.getElementById("save-document-btn");

        button.disabled = true;
        button.textContent = "Creating...";


        try {

            const response = await fetch(API_URL, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({ title })

            });


            const data = await response.json();

            if (!response.ok) {

                throw new Error(data.message);

            }


            createModal.hide();

            showMessage(
                "Document created successfully!"
            );

            await loadDocuments();


        } catch (error) {

            showMessage(
                error.message,
                "error"
            );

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

            showMessage(
                "Title cannot be empty",
                "error"
            );

            return;

        }


        try {

            const response = await fetch(
                `${API_URL}/${encodeURIComponent(currentRenameId)}`,

                {

                    method: "PATCH",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({ title })

                }

            );


            const data = await response.json();

            if (!response.ok) {

                throw new Error(data.message);

            }


            renameModal.hide();

            showMessage(
                "Document renamed successfully!"
            );

            await loadDocuments();


        } catch (error) {

            showMessage(
                error.message,
                "error"
            );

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
                method: "DELETE"
            }

        );


        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.message);

        }


        showMessage(
            "Document deleted successfully!"
        );

        await loadDocuments();


    } catch (error) {

        showMessage(
            error.message,
            "error"
        );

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


// ==========================================
// RENAME MODAL ACCESSIBILITY FIX
// ==========================================

const renameModalElement =
    document.getElementById("renameModal");


if (renameModalElement) {

    renameModalElement.addEventListener(
        "hide.bs.modal",
        function () {

            const activeElement = document.activeElement;

            // Remove focus from elements inside
            // the modal before Bootstrap hides it.
            if (renameModalElement.contains(activeElement)) {

                activeElement.blur();

            }

        }
    );

}


// ================= INITIALIZE =================

initializeDashboard();
