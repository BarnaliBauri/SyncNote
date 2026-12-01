
import * as Y from "yjs";

import Document from "../models/Document.js";
import Collaboration from "../models/Collaboration.js";


// ==========================================
// 1. PERSISTENCE VARIABLES
// ==========================================

// Debounced save timers, indexed by document ID.
const saveTimers = new Map();

// Store initialization separately for each actual Yjs document.
// A new Y.Doc created after reconnect gets its own initialization.
const initializationPromises = new WeakMap();

// Prevent duplicate update listeners on the same Yjs document.
const boundDocuments = new WeakSet();


// ==========================================
// 2. SAVE YJS STATE TO MONGODB
// ==========================================

export async function saveYjsState(documentId, ydoc) {

    const encodedState = Buffer.from(
        Y.encodeStateAsUpdate(ydoc)
    );

    await Collaboration.findOneAndUpdate(
        { document: documentId },
        {
            $set: {
                state: encodedState
            }
        },
        {
            upsert: true,
            new: true
        }
    );

}


// ==========================================
// 3. SCHEDULE AUTOMATIC PERSISTENCE
// ==========================================

function scheduleSave(documentId, ydoc) {

    const oldTimer = saveTimers.get(documentId);

    if (oldTimer) {
        clearTimeout(oldTimer);
    }

    const timer = setTimeout(async () => {

        try {

            await saveYjsState(documentId, ydoc);

            console.log(
                "Yjs state saved to MongoDB:",
                documentId
            );

        } catch (error) {

            console.error(
                "Yjs save error:",
                error
            );

        } finally {

            // Only delete the timer if this is still
            // the currently registered timer.
            if (saveTimers.get(documentId) === timer) {
                saveTimers.delete(documentId);
            }

        }

    }, 500);

    saveTimers.set(documentId, timer);

}


// ==========================================
// 4. LOAD AND BIND YJS DOCUMENT
// ==========================================

export async function bindState(documentId, ydoc) {

    // Check whether this exact Yjs document has already
    // started its initialization.
    let initialization =
        initializationPromises.get(ydoc);


    if (!initialization) {

        initialization = (async () => {

            // Load the normal document record.
            const document = await Document.findById(documentId);

            if (!document) {
                throw new Error("Document does not exist");
            }


            // Load the persisted Yjs state.
            const savedState = await Collaboration.findOne({
                document: documentId
            });


            if (savedState?.state?.length) {

                console.log(
                    "Loading existing Yjs state:",
                    documentId
                );

                // Apply the saved binary Yjs state.
                Y.applyUpdate(
                    ydoc,
                    new Uint8Array(savedState.state)
                );

                console.log(
                    "Yjs content loaded from MongoDB:",
                    ydoc.getText("content").toString()
                );

                console.log(
                    "Yjs content length:",
                    ydoc.getText("content").length
                );

            } else {

                // No saved Yjs state exists.
                // Initialize from the normal document content.
                console.log(
                    "Initializing Yjs state:",
                    documentId
                );

                const sharedText = ydoc.getText("content");

                if (document.content) {

                    sharedText.insert(
                        0,
                        document.content
                    );

                }

                // Save the initial Yjs state.
                await saveYjsState(documentId, ydoc);

            }

        })();

        // Store the promise against this actual Y.Doc.
        initializationPromises.set(
            ydoc,
            initialization
        );

    }


    // Wait until MongoDB loading is complete.
    await initialization;


    // Register the persistence listener only once
    // for this particular Yjs document.
    if (!boundDocuments.has(ydoc)) {

        ydoc.on("update", () => {

            scheduleSave(
                documentId,
                ydoc
            );

        });

        boundDocuments.add(ydoc);

    }

}


// ==========================================
// 5. WRITE YJS STATE IMMEDIATELY
// ==========================================

export async function writeState(documentId, ydoc) {

    // Cancel any pending debounced save.
    const timer = saveTimers.get(documentId);

    if (timer) {

        clearTimeout(timer);

        saveTimers.delete(documentId);

    }

    // Save the latest state immediately.
    await saveYjsState(
        documentId,
        ydoc
    );

}


// ==========================================
// 6. WAIT FOR YJS INITIALIZATION
// ==========================================

export async function waitForYjsInitialization(ydoc) {

    // Initialization is associated with the actual Y.Doc,
    // not just its document ID.
    const initialization =
        initializationPromises.get(ydoc);

    if (!initialization) {

        throw new Error(
            "Yjs document initialization has not started."
        );

    }

    await initialization;

}
