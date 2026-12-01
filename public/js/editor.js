
// ==========================================
// 1. IMPORT REQUIRED LIBRARIES
// ==========================================

import * as Y from "https://esm.sh/yjs@13.6.33";

import { WebsocketProvider } from
    "https://esm.sh/y-websocket@3.1.0?deps=yjs@13.6.33";

import { EditorView } from
    "https://esm.sh/@codemirror/view@6?deps=@codemirror/state@6";

import { EditorState } from
    "https://esm.sh/@codemirror/state@6";

import { basicSetup } from
    "https://esm.sh/codemirror@6?deps=@codemirror/state@6,@codemirror/view@6";

import { markdown } from
    "https://esm.sh/@codemirror/lang-markdown@6?deps=@codemirror/state@6,@codemirror/view@6";

import { yCollab } from
    "https://esm.sh/y-codemirror.next?deps=yjs@13.6.33,@codemirror/state@6,@codemirror/view@6";

import { marked } from
    "https://esm.sh/marked";

import DOMPurify from
    "https://esm.sh/dompurify";


// ==========================================
// 2. ELEMENTS AND VARIABLES
// ==========================================

const API_URL = "/api/documents";

const params = new URLSearchParams(window.location.search);
const documentId = params.get("id");

const titleInput = document.getElementById("document-title");
const preview = document.getElementById("markdown-preview");
const saveStatus = document.getElementById("save-status");
const editorContainer = document.getElementById("markdown-editor");

const collaborationStatus =
    document.getElementById("collaboration-status");

const collaboratorsElement =
    document.getElementById("collaborators");

// Share UI elements
const shareButton = document.getElementById("share-document-btn");
const shareForm = document.getElementById("share-document-form");
const shareEmail = document.getElementById("share-email");
const shareRole = document.getElementById("share-role");
const shareMessage = document.getElementById("share-message");
const collaboratorList = document.getElementById("collaborator-list");
const inviteButton = document.getElementById("invite-collaborator-btn");

// Version History UI elements
const saveVersionButton =
    document.getElementById("save-version-btn");

const versionHistoryButton =
    document.getElementById("version-history-btn");

const versionHistoryModal =
    document.getElementById("versionHistoryModal");

const versionHistoryList =
    document.getElementById("version-history-list");

const versionHistoryMessage =
    document.getElementById("version-history-message");

let ydoc;
let ytext;
let provider;
let editor;

let canRename = false;
let canEdit = false;
let canShare = false;
let connected = false;
let editorInitialized = false;


// ==========================================
// AUTOMATIC VERSION SNAPSHOT VARIABLES
// ==========================================

let autoSnapshotTimer = null;
let maxSnapshotTimer = null;

let lastSavedSnapshotContent = null;

let isSavingVersion = false;

// TEMPORARY: 10 seconds for testing.
// Change to 2 * 60 * 1000 after testing.
const AUTO_SNAPSHOT_DELAY = 10 * 1000;

// Maximum snapshot interval: 5 minutes.
const MAX_SNAPSHOT_DELAY = 5 * 60 * 1000;


// ==========================================
// 3. STATUS FUNCTIONS
// ==========================================

function setStatus(message) {

    if (saveStatus) {
        saveStatus.textContent = message;
    }

}

function setCollaborationStatus(message) {

    if (collaborationStatus) {
        collaborationStatus.textContent = message;
    }

}

function showError(message) {

    setStatus(message);
    console.error(message);

}


// ==========================================
// 4. HTML ESCAPING
// ==========================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);

}


// ==========================================
// 5. LOAD DOCUMENT AND CHECK PERMISSIONS
// ==========================================

async function loadDocument() {

    if (!documentId) {
        showError("Document ID is missing.");
        return;
    }

    try {

        setStatus("Loading document...");
        setCollaborationStatus("Checking permissions...");

        const [documentResponse, profileResponse] =
            await Promise.all([

                fetch(`${API_URL}/${encodeURIComponent(documentId)}`, {
                    credentials: "same-origin"
                }),

                fetch("/api/auth/me", {
                    credentials: "same-origin"
                })

            ]);

        if (
            documentResponse.status === 401 ||
            profileResponse.status === 401
        ) {

            window.location.href = "/html/login.html";
            return;

        }

        const documentData = await documentResponse.json();
        const profileData = await profileResponse.json();

        if (!documentResponse.ok || !documentData.success) {

            throw new Error(
                documentData.message || "Unable to load document."
            );

        }

        if (!profileResponse.ok || !profileData.success) {

            throw new Error(
                profileData.message || "Unable to load profile."
            );

        }

        const doc = documentData.document;
        const user = profileData.user;

        const permission = documentData.permission;

        if (!permission) {
            throw new Error("Document permissions are missing.");
        }

        canRename = permission.role === "owner";
        canEdit = permission.canEdit;
        canShare = permission.canShare;

        console.log("Current user permissions:", permission);

        initializeShareUI();

        if (saveVersionButton) {

            saveVersionButton.disabled = true;

            saveVersionButton.title = canEdit
                ? "Save current document version"
                : "Only owners and editors can save versions";

        }

        if (titleInput) {

            titleInput.value = doc.title || "Untitled Document";
            titleInput.readOnly = !canRename;

        }

        if (!canEdit) {

            setStatus("View-only access");
            setCollaborationStatus("Connecting in viewer mode...");

        }

        initializeCollaboration(user);

    } catch (error) {

        showError(error.message);
        setCollaborationStatus("Connection unavailable");

    }

}


// ==========================================
// 6. INITIALIZE SHARE UI
// ==========================================

function initializeShareUI() {

    if (!shareButton) return;

    if (canShare) {

        shareButton.classList.remove("d-none");
        shareButton.onclick = loadCollaborators;

    } else {

        shareButton.classList.add("d-none");

    }

}


// ==========================================
// 7. LOAD AND DISPLAY COLLABORATORS
// ==========================================

async function loadCollaborators() {

    if (!documentId || !collaboratorList) return;

    collaboratorList.innerHTML = `
        <p class="text-muted small">
            Loading collaborators...
        </p>
    `;

    try {

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(documentId)}/collaborators`,
            {
                credentials: "same-origin"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {

            throw new Error(
                data.message || "Unable to load collaborators."
            );

        }

        const collaborators = data.collaborators || [];

        if (collaborators.length === 0) {

            collaboratorList.innerHTML = `
                <p class="text-muted small">
                    No collaborators yet.
                    Invite someone to collaborate.
                </p>
            `;

            return;

        }

        collaboratorList.innerHTML = collaborators.map(person => `

            <div class="border-bottom py-3">

                <div class="d-flex justify-content-between align-items-center">

                    <div>
                        <div class="fw-semibold">
                            ${escapeHTML(person.name)}
                        </div>

                        <div class="text-muted small">
                            ${escapeHTML(person.email)}
                        </div>
                    </div>

                    <button
                        class="btn btn-sm btn-outline-danger remove-collaborator-btn"
                        data-user-id="${escapeHTML(person.id)}"
                        type="button"
                    >
                        <i class="bi bi-person-x"></i> Remove
                    </button>

                </div>

                <div class="d-flex align-items-center gap-2 mt-2">

                    <label class="small text-muted">
                        Permission:
                    </label>

                    <select
                        class="form-select form-select-sm collaborator-role"
                        data-user-id="${escapeHTML(person.id)}"
                        style="max-width: 140px;"
                    >

                        <option value="viewer"
                            ${person.role === "viewer" ? "selected" : ""}>
                            Viewer
                        </option>

                        <option value="editor"
                            ${person.role === "editor" ? "selected" : ""}>
                            Editor
                        </option>

                    </select>

                </div>

            </div>

        `).join("");


        // UPDATE COLLABORATOR ROLE

        collaboratorList.querySelectorAll(".collaborator-role")
            .forEach(select => {

                select.addEventListener("change", async () => {

                    const userId = select.dataset.userId;
                    const role = select.value;

                    select.disabled = true;

                    try {

                        const response = await fetch(
                            `${API_URL}/${encodeURIComponent(documentId)}/collaborators/${encodeURIComponent(userId)}`,
                            {
                                method: "PATCH",

                                headers: {
                                    "Content-Type": "application/json"
                                },

                                credentials: "same-origin",

                                body: JSON.stringify({ role })
                            }
                        );

                        const result = await response.json();

                        if (!response.ok || !result.success) {

                            throw new Error(
                                result.message || "Unable to update permission."
                            );

                        }

                        shareMessage.textContent =
                            "Permission updated successfully.";

                        shareMessage.className =
                            "mt-3 small text-success";

                    } catch (error) {

                        console.error("Update permission error:", error);

                        shareMessage.textContent = error.message;

                        shareMessage.className =
                            "mt-3 small text-danger";

                        await loadCollaborators();

                    } finally {

                        select.disabled = false;

                    }

                });

            });


        // REMOVE COLLABORATOR

        collaboratorList.querySelectorAll(".remove-collaborator-btn")
            .forEach(button => {

                button.addEventListener("click", async () => {

                    const userId = button.dataset.userId;

                    const confirmed = confirm(
                        "Are you sure you want to remove this collaborator?"
                    );

                    if (!confirmed) return;

                    button.disabled = true;
                    button.textContent = "Removing...";

                    try {

                        const response = await fetch(
                            `${API_URL}/${encodeURIComponent(documentId)}/collaborators/${encodeURIComponent(userId)}`,
                            {
                                method: "DELETE",
                                credentials: "same-origin"
                            }
                        );

                        const result = await response.json();

                        if (!response.ok || !result.success) {

                            throw new Error(
                                result.message || "Unable to remove collaborator."
                            );

                        }

                        shareMessage.textContent =
                            "Collaborator access removed successfully.";

                        shareMessage.className =
                            "mt-3 small text-success";

                        await loadCollaborators();

                    } catch (error) {

                        console.error("Remove collaborator error:", error);

                        shareMessage.textContent = error.message;

                        shareMessage.className =
                            "mt-3 small text-danger";

                        button.disabled = false;

                        button.innerHTML =
                            '<i class="bi bi-person-x"></i> Remove';

                    }

                });

            });

    } catch (error) {

        console.error("Load collaborators error:", error);

        collaboratorList.innerHTML = `
            <p class="text-danger small">
                ${escapeHTML(error.message)}
            </p>
        `;

    }

}


// ==========================================
// 8. SHARE DOCUMENT FORM
// ==========================================

if (shareForm) {

    shareForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (!canShare) return;

        const email = shareEmail.value.trim();
        const role = shareRole.value;

        if (!email) {

            shareMessage.textContent =
                "Please enter an email address.";

            shareMessage.className =
                "mt-3 small text-danger";

            return;

        }

        inviteButton.disabled = true;
        inviteButton.textContent = "Sending invitation...";

        shareMessage.textContent = "";

        try {

            const response = await fetch(
                `${API_URL}/${encodeURIComponent(documentId)}/share`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "same-origin",

                    body: JSON.stringify({
                        email,
                        role
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {

                throw new Error(
                    data.message || "Unable to share document."
                );

            }

            shareMessage.textContent = data.message;

            shareMessage.className =
                "mt-3 small text-success";

            shareForm.reset();

            await loadCollaborators();

        } catch (error) {

            console.error("Share document error:", error);

            shareMessage.textContent = error.message;

            shareMessage.className =
                "mt-3 small text-danger";

        } finally {

            inviteButton.disabled = false;

            inviteButton.innerHTML =
                '<i class="bi bi-person-plus"></i> Invite Collaborator';

        }

    });

}


// ==========================================
// 9. AUTOMATIC SNAPSHOT TIMER FUNCTIONS
// ==========================================

function clearAutomaticSnapshotTimers() {

    console.log("Clearing automatic snapshot timers.");

    clearTimeout(autoSnapshotTimer);
    clearTimeout(maxSnapshotTimer);

    autoSnapshotTimer = null;
    maxSnapshotTimer = null;

}


function scheduleAutomaticSnapshot() {

    console.log("SNAPSHOT TIMER SCHEDULING STARTED");

    if (!canEdit || !connected || !ytext) {

        console.log("Snapshot scheduling blocked.", {
            canEdit,
            connected,
            hasYText: Boolean(ytext)
        });

        return;

    }

    clearTimeout(autoSnapshotTimer);

    console.log("INACTIVITY TIMER SCHEDULED");

    autoSnapshotTimer = setTimeout(() => {

        console.log("INACTIVITY TIMER FIRED");

        saveDocumentVersion(
            "Automatic snapshot",
            true
        );

    }, AUTO_SNAPSHOT_DELAY);


    if (!maxSnapshotTimer) {

        console.log("MAXIMUM TIMER SCHEDULED");

        maxSnapshotTimer = setTimeout(() => {

            console.log("MAXIMUM TIMER FIRED");

            saveDocumentVersion(
                "Automatic snapshot",
                true
            );

        }, MAX_SNAPSHOT_DELAY);

    }

}


// ==========================================
// 10. SAVE DOCUMENT VERSION
// ==========================================

async function saveDocumentVersion(
    description = "Manual save",
    isAutomatic = false
) {

    console.log("SAVE VERSION FUNCTION CALLED");
    console.log("Automatic:", isAutomatic);

    if (!canEdit) {

        console.log("Snapshot blocked: user cannot edit.");
        return false;

    }

    if (!connected || !ytext) {

        console.log("Snapshot blocked: not connected or YText missing.");
        return false;

    }

    if (isSavingVersion) {

        console.log("Snapshot skipped: another save is in progress.");
        return false;

    }

    const content = ytext.toString();

    if (
        isAutomatic &&
        content === lastSavedSnapshotContent
    ) {

        console.log("Snapshot skipped: content unchanged.");

        clearAutomaticSnapshotTimers();

        return false;

    }

    isSavingVersion = true;

    if (saveVersionButton) {
        saveVersionButton.disabled = true;
    }

    setStatus(
        isAutomatic
            ? "Creating automatic snapshot..."
            : "Saving version..."
    );

    console.log("Sending version save request...");

    try {

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(documentId)}/versions`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    content,
                    description
                })
            }
        );

        console.log("Snapshot API response:", response.status);

        const data = await response.json();

        if (!response.ok || !data.success) {

            throw new Error(
                data.message || "Unable to save version."
            );

        }

        lastSavedSnapshotContent = content;

        console.log("Snapshot saved successfully:", data.version);

        clearAutomaticSnapshotTimers();

        if (ytext && ytext.toString() !== content) {

            console.log("New edits detected during save.");

            scheduleAutomaticSnapshot();

        }

        const savedVersion = data.version;

        if (isAutomatic) {

            setStatus(
                savedVersion?.versionNumber
                    ? `Automatic snapshot: Version ${savedVersion.versionNumber}`
                    : "Automatic snapshot saved"
            );

        } else {

            setStatus(
                savedVersion?.versionNumber
                    ? `Version ${savedVersion.versionNumber} saved successfully`
                    : "Version saved successfully"
            );

        }

        return true;

    } catch (error) {

        console.error("Save version error:", error);

        setStatus(
            isAutomatic
                ? "Automatic snapshot failed. Will retry after your next edit."
                : error.message
        );

        if (isAutomatic) {
            clearAutomaticSnapshotTimers();
        }

        return false;

    } finally {

        isSavingVersion = false;

        if (saveVersionButton) {
            saveVersionButton.disabled = !canEdit || !connected;
        }

    }

}


// Manual Save Version button

if (saveVersionButton) {

    saveVersionButton.addEventListener("click", () => {

        saveDocumentVersion();

    });

}


// ==========================================
// 11. LOAD VERSION HISTORY
// ==========================================

async function loadVersionHistory() {

    if (!documentId || !versionHistoryList) return;

    versionHistoryList.replaceChildren();

    const loadingMessage = document.createElement("p");
    loadingMessage.className = "text-muted small";
    loadingMessage.textContent = "Loading version history...";

    versionHistoryList.appendChild(loadingMessage);

    if (versionHistoryMessage) {
        versionHistoryMessage.textContent = "";
        versionHistoryMessage.className = "small mb-3";
    }

    try {

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(documentId)}/versions`,
            {
                credentials: "same-origin"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {

            throw new Error(
                data.message || "Unable to load version history."
            );

        }

        const versions = data.versions || [];

        versionHistoryList.replaceChildren();

        if (versions.length === 0) {

            const emptyMessage = document.createElement("p");

            emptyMessage.className = "text-muted text-center py-4";
            emptyMessage.textContent = "No saved versions yet.";

            versionHistoryList.appendChild(emptyMessage);

            return;

        }

        versions.forEach(version => {

            const card = document.createElement("div");

            card.className = "border rounded p-3 mb-3";

            const header = document.createElement("div");

            header.className =
                "d-flex justify-content-between align-items-start flex-wrap gap-2";

            const details = document.createElement("div");

            const heading = document.createElement("h6");

            heading.className = "mb-1";
            heading.textContent =
                `Version ${version.versionNumber}`;

            const author = document.createElement("p");

            author.className = "text-muted small mb-1";

            const creator = version.createdBy;

            const authorName =
                typeof creator === "object"
                    ? creator?.name || creator?.email || "Unknown user"
                    : "Unknown user";

            author.textContent = `Saved by ${authorName}`;

            const date = document.createElement("p");

            date.className = "text-muted small mb-1";

            const createdAt = version.createdAt
                ? new Date(version.createdAt)
                : null;

            date.textContent =
                createdAt && !Number.isNaN(createdAt.getTime())
                    ? createdAt.toLocaleString()
                    : "Date unavailable";

            const description = document.createElement("p");

            description.className = "small mb-0";
            description.textContent =
                version.description || "Manual save";

            details.append(
                heading,
                author,
                date,
                description
            );

            header.appendChild(details);


            // PREVIEW BUTTON

            const previewButton = document.createElement("button");

            previewButton.type = "button";
            previewButton.className = "btn btn-sm btn-outline-secondary";
            previewButton.textContent = "Preview";

            previewButton.addEventListener("click", () => {
                showVersionPreview(version);
            });

            header.appendChild(previewButton);


            // RESTORE BUTTON

            if (canEdit) {

                const restoreButton = document.createElement("button");

                restoreButton.type = "button";
                restoreButton.className =
                    "btn btn-sm btn-outline-primary";

                restoreButton.innerHTML =
                    '<i class="bi bi-arrow-counterclockwise"></i> Restore';

                restoreButton.addEventListener("click", () => {
                    restoreDocumentVersion(version);
                });

                header.appendChild(restoreButton);

            }

            card.appendChild(header);
            versionHistoryList.appendChild(card);

        });

    } catch (error) {

        console.error("Load version history error:", error);

        versionHistoryList.replaceChildren();

        const errorMessage = document.createElement("p");

        errorMessage.className = "text-danger small";
        errorMessage.textContent = error.message;

        versionHistoryList.appendChild(errorMessage);

    }

}


// ==========================================
// 12. PREVIEW OLD DOCUMENT VERSION
// ==========================================

function showVersionPreview(version) {

    const content = String(version.content ?? "");

    const previewWindow = window.open("", "_blank");

    if (!previewWindow) {
        alert("Please allow pop-ups to preview this version.");
        return;
    }

    const html = DOMPurify.sanitize(marked.parse(content));

    previewWindow.document.open();

    previewWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <title>Version ${Number(version.versionNumber)}</title>
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <link
                href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
                rel="stylesheet"
            >
        </head>
        <body class="bg-light">
            <main class="container py-4">
                <h3>Version ${Number(version.versionNumber)}</h3>
                <p class="text-muted">Read-only preview</p>
                <article class="bg-white rounded p-4 shadow-sm">
                    ${html}
                </article>
            </main>
        </body>
        </html>
    `);

    previewWindow.document.close();

}


// ==========================================
// 13. RESTORE DOCUMENT VERSION
// ==========================================

async function restoreDocumentVersion(version) {

    if (!canEdit) {

        alert("You do not have permission to restore versions.");
        return;

    }

    const confirmed = confirm(
        `Are you sure you want to restore Version ${version.versionNumber}?\n\nYour current document content will be replaced.`
    );

    if (!confirmed) return;

    try {

        if (versionHistoryMessage) {

            versionHistoryMessage.textContent =
                "Restoring version...";

            versionHistoryMessage.className =
                "small mb-3 text-primary";

        }

        clearAutomaticSnapshotTimers();

        const response = await fetch(
            `${API_URL}/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(version._id)}/restore`,
            {
                method: "POST",

                credentials: "same-origin"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {

            throw new Error(
                data.message || "Unable to restore version."
            );

        }

        if (versionHistoryMessage) {

            versionHistoryMessage.textContent =
                data.message || "Version restored successfully.";

            versionHistoryMessage.className =
                "small mb-3 text-success";

        }

        setStatus(
            `Version ${version.versionNumber} restored successfully`
        );

        lastSavedSnapshotContent = String(version.content ?? "");

        if (ytext) {
            renderPreview(ytext.toString());
        }

        await loadVersionHistory();

    } catch (error) {

        console.error("Restore version error:", error);

        if (versionHistoryMessage) {

            versionHistoryMessage.textContent = error.message;

            versionHistoryMessage.className =
                "small mb-3 text-danger";

        }

    }

}


// ==========================================
// 14. VERSION HISTORY MODAL EVENT
// ==========================================

if (versionHistoryModal) {

    versionHistoryModal.addEventListener(
        "show.bs.modal",
        loadVersionHistory
    );

}


// ==========================================
// 15. INITIALIZE YJS AND WEBSOCKET
// ==========================================

function initializeCollaboration(user) {

    ydoc = new Y.Doc();

    ytext = ydoc.getText("content");

    const protocol =
        window.location.protocol === "https:" ? "wss:" : "ws:";

    const serverUrl =
        `${protocol}//${window.location.host}/collaboration`;

    console.log("YJS DOCUMENT ID:", documentId);
    console.log("YJS SERVER URL:", serverUrl);
    console.log("YJS USER ROLE:", canEdit ? "editor/owner" : "viewer");

    provider = new WebsocketProvider(
        serverUrl,
        documentId,
        ydoc
    );

    provider.awareness.setLocalStateField("user", {
        name: user.name || "Anonymous",
        color: "#5146d8"
    });

    setCollaborationStatus("Connecting...");
    setStatus("Connecting to collaboration server...");


    // WEBSOCKET CONNECTION STATUS

    provider.on("status", event => {

        console.log("YJS WEBSOCKET STATUS:", event.status);
        console.log("YJS PROVIDER SYNCED:", provider.synced);

        if (event.status === "connected") {

            setCollaborationStatus(
                canEdit
                    ? "Connected"
                    : "Connected (Viewer mode)"
            );

        }

        if (event.status === "disconnected") {

            connected = false;

            if (saveVersionButton) {
                saveVersionButton.disabled = true;
            }

            setCollaborationStatus("Reconnecting...");
            setStatus("Connection lost. Reconnecting...");

        }

    });


    // INITIAL YJS SYNCHRONIZATION

    provider.on("sync", isSynced => {

        console.log("YJS SYNC EVENT:", isSynced);
        console.log("YJS PROVIDER SYNCED:", provider.synced);

        if (isSynced) {

            connected = true;

            // ======================================
            // DIAGNOSTIC LOGS: BROWSER YJS CONTENT
            // ======================================

            console.log(
                "BROWSER YJS CONTENT AFTER SYNC:",
                ytext.toString()
            );

            console.log(
                "BROWSER YJS CONTENT LENGTH:",
                ytext.length
            );


            if (saveVersionButton) {
                saveVersionButton.disabled = !canEdit;
            }

            setCollaborationStatus(
                canEdit
                    ? "Live collaboration connected"
                    : "Live collaboration connected (View only)"
            );

            if (!editorInitialized) {

                editorInitialized = true;

                initializeEditor();

            }

        } else {

            connected = false;

            if (saveVersionButton) {
                saveVersionButton.disabled = true;
            }

            setCollaborationStatus("Synchronizing...");

        }

    });


    // CONNECTION ERRORS

    provider.on("connection-error", error => {

        console.error("YJS CONNECTION ERROR:", error);
        console.error("WebSocket connection error:", error);

        setCollaborationStatus("Connection error");

    });


    // ACTIVE COLLABORATOR AWARENESS

    provider.awareness.on(
        "change",
        updateCollaborators
    );

}


// ==========================================
// 16. INITIALIZE CODEMIRROR WITH YJS
// ==========================================

function initializeEditor() {

    if (!editorContainer) {

        showError("Editor container not found.");
        return;

    }


    // ======================================
    // DIAGNOSTIC LOGS: BEFORE CODEMIRROR
    // ======================================

    console.log(
        "CONTENT BEFORE CODEMIRROR INITIALIZATION:",
        ytext.toString()
    );

    console.log(
        "CONTENT LENGTH BEFORE CODEMIRROR:",
        ytext.length
    );


    const state = EditorState.create({

        doc: ytext.toString(),

        extensions: [

            basicSetup,

            markdown(),

            yCollab(
                ytext,
                provider.awareness
            ),

            EditorState.readOnly.of(!canEdit),

            EditorView.editable.of(canEdit),

            EditorView.updateListener.of(update => {

                if (update.docChanged) {

                    console.log("EDITOR CHANGE DETECTED");

                    const content =
                        update.state.doc.toString();

                    renderPreview(content);

                    if (canEdit && connected) {

                        console.log(
                            "Editor is eligible for automatic snapshots."
                        );

                        scheduleAutomaticSnapshot();

                    } else {

                        console.log(
                            "Automatic snapshot not scheduled.",
                            {
                                canEdit,
                                connected
                            }
                        );

                    }

                    if (connected) {

                        setStatus(
                            canEdit
                                ? "Live changes synchronized"
                                : "Viewing live changes"
                        );

                    }

                }

            }),

            EditorView.theme({

                "&": {
                    height: "100%",
                    fontSize: "15px"
                }

            })

        ]

    });

    editor = new EditorView({

        state,

        parent: editorContainer

    });

    renderPreview(ytext.toString());

    setStatus(
        canEdit
            ? "All changes synchronized"
            : "View-only access"
    );

}


// ==========================================
// 17. LIVE MARKDOWN PREVIEW
// ==========================================

function renderPreview(content) {

    try {

        const html = marked.parse(content);

        if (preview) {
            preview.innerHTML = DOMPurify.sanitize(html);
        }

    } catch (error) {

        console.error("Markdown preview error:", error);

    }

}


// ==========================================
// 18. ACTIVE COLLABORATORS
// ==========================================

function updateCollaborators() {

    if (!provider) return;

    const users = Array.from(
        provider.awareness.getStates().values()
    )
        .map(state => state.user)
        .filter(Boolean);

    const uniqueNames = [
        ...new Set(users.map(user => user.name))
    ];

    if (collaboratorsElement) {

        const count = uniqueNames.length;

        collaboratorsElement.textContent =
            `${count} active user${count === 1 ? "" : "s"}`;

    }

    console.log("Active collaborators:", uniqueNames);

}


// ==========================================
// 19. SAVE DOCUMENT TITLE
// ==========================================

if (titleInput) {

    titleInput.addEventListener("change", async () => {

        if (!canRename) return;

        const title = titleInput.value.trim();

        if (!title) {

            titleInput.value = "Untitled Document";
            return;

        }

        try {

            const response = await fetch(
                `${API_URL}/${encodeURIComponent(documentId)}`,
                {
                    method: "PATCH",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    credentials: "same-origin",

                    body: JSON.stringify({ title })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {

                throw new Error(
                    data.message || "Unable to rename document."
                );

            }

            setStatus("Document title saved");

        } catch (error) {

            showError(error.message);

        }

    });

}


// ==========================================
// 20. CLEAN UP WHEN LEAVING
// ==========================================

window.addEventListener("pagehide", () => {

    clearAutomaticSnapshotTimers();

    if (provider) {
        provider.destroy();
    }

    if (editor) {
        editor.destroy();
    }

    if (ydoc) {
        ydoc.destroy();
    }

});


// ==========================================
// 21. START APPLICATION
// ==========================================

loadDocument();
