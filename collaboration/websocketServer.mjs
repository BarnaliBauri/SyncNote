import { WebSocketServer } from "ws";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import {
    setupWSConnection,
    setPersistence,
    getYDoc
} from "@y/websocket-server/utils";

import Document from "../models/Document.js";

import {
    bindState,
    writeState,
    waitForYjsInitialization
} from "./persistence.mjs";


// ==========================================
// RESTORE LIVE YJS DOCUMENT CONTENT
// ==========================================

export async function restoreYjsContent(documentId, content) {

    // Get the existing shared Yjs document.
    const ydoc = getYDoc(documentId);

    // Wait until MongoDB state has finished loading.
    // Pass the actual Yjs document instance.
    await waitForYjsInitialization(ydoc);

    // Get the shared Markdown text.
    const sharedText = ydoc.getText("content");

    // Replace existing content with restored content.
    ydoc.transact(() => {

        if (sharedText.length > 0) {

            sharedText.delete(
                0,
                sharedText.length
            );

        }

        if (content.length > 0) {

            sharedText.insert(
                0,
                content
            );

        }

    });

    // Persist the restored Yjs state immediately.
    await writeState(
        documentId,
        ydoc
    );

    console.log(
        "Yjs document restored successfully:",
        documentId
    );

}


// ==========================================
// 1. CHECK INCOMING WEBSOCKET MESSAGES
// ==========================================

function isDocumentWriteMessage(data) {

    try {

        // Normalize WebSocket RawData.
        let bytes;

        if (Buffer.isBuffer(data)) {

            bytes = data;

        } else if (Array.isArray(data)) {

            bytes = Buffer.concat(data);

        } else if (data instanceof ArrayBuffer) {

            bytes = new Uint8Array(data);

        } else if (ArrayBuffer.isView(data)) {

            bytes = new Uint8Array(
                data.buffer,
                data.byteOffset,
                data.byteLength
            );

        } else {

            console.warn(
                "Unknown WebSocket message format"
            );

            return true;

        }


        // Read the Yjs message type safely.
        function readVarUint(array, offset) {

            let value = 0;
            let multiplier = 1;

            while (offset < array.length) {

                const byte = array[offset++];

                value += (byte & 0x7f) * multiplier;

                if ((byte & 0x80) === 0) {

                    return {
                        value,
                        offset
                    };

                }

                multiplier *= 128;

                if (multiplier > Number.MAX_SAFE_INTEGER) {
                    return null;
                }

            }

            return null;

        }


        const first = readVarUint(bytes, 0);

        if (!first) {

            console.warn(
                "Invalid empty Yjs message"
            );

            return true;

        }


        const messageType = first.value;


        // Only inspect Yjs sync messages.
        if (messageType !== 0) {

            console.log(
                "Viewer message:",
                {
                    messageType
                }
            );

            return false;

        }


        const second = readVarUint(
            bytes,
            first.offset
        );

        if (!second) {

            console.warn(
                "Incomplete Yjs sync message"
            );

            return true;

        }


        const syncType = second.value;

        console.log(
            "Viewer Yjs message:",
            {
                messageType,
                syncType,
                size: bytes.length
            }
        );


        // Block actual document updates.
        // Allow Sync Step 1 and Sync Step 2.
        if (syncType === 2) {

            console.warn(
                "Blocked viewer document update"
            );

            return true;

        }

        return false;

    } catch (error) {

        console.error(
            "Viewer message parsing error:",
            error.message
        );

        return true;

    }

}


// ==========================================
// 2. CREATE VIEWER-PROTECTED WEBSOCKET
// ==========================================

function createProtectedSocket(ws, role) {

    // Owners and editors use the normal WebSocket.
    if (role !== "viewer") {
        return ws;
    }


    // Keep the original WebSocket event handler.
    const originalOn = ws.on;


    // Intercept incoming messages before Yjs processes them.
    ws.on = function (event, listener) {

        if (event !== "message") {

            return originalOn.call(
                this,
                event,
                listener
            );

        }


        const protectedListener = function (data, isBinary) {

            if (isDocumentWriteMessage(data)) {

                console.warn(
                    "Blocked document write from viewer"
                );

                return;

            }

            return listener.call(
                this,
                data,
                isBinary
            );

        };


        return originalOn.call(
            this,
            event,
            protectedListener
        );

    };


    return ws;

}


// ==========================================
// 3. INITIALIZE COLLABORATION SERVER
// ==========================================

export function initializeCollaboration(server) {

const wss = new WebSocketServer({
    noServer: true,

    // Maximum incoming WebSocket message size: 1 MB
    maxPayload: 1 * 1024 * 1024
});


    // Register MongoDB persistence functions.
    setPersistence({
        bindState,
        writeState
    });


    // ======================================
    // 4. HANDLE WEBSOCKET CONNECTION
    // ======================================

    server.on("upgrade", async (req, socket, head) => {

        const url = new URL(
            req.url,
            "http://localhost"
        );


        // Accept only collaboration connections.
        if (!url.pathname.startsWith("/collaboration/")) {

            socket.destroy();
            return;

        }

        // Validate WebSocket connection origin.
const allowedOrigins = [
    process.env.CLIENT_URL || `http://localhost:${process.env.PORT || 5001}`
];

const origin = req.headers.origin;

if (!origin || !allowedOrigins.includes(origin)) {

    console.warn(
        "Blocked WebSocket connection from origin:",
        origin
    );

    socket.destroy();
    return;

}


        try {

            // Extract document ID.
            const documentId = url.pathname
                .split("/")
                .filter(Boolean)
                .pop();


            if (!mongoose.Types.ObjectId.isValid(documentId)) {

                socket.destroy();
                return;

            }


            // ==================================
            // 5. AUTHENTICATE USER
            // ==================================

            const cookies = req.headers.cookie || "";

            const tokenCookie = cookies
                .split(";")
                .map(item => item.trim())
                .find(item =>
                    item.startsWith("syncnote_token=")
                );


            if (!tokenCookie) {

                socket.destroy();
                return;

            }


            const token = decodeURIComponent(
                tokenCookie.substring(
                    "syncnote_token=".length
                )
            );


            const decoded = jwt.verify(
    token,
    process.env.JWT_SECRET,
    {
        algorithms: ["HS256"]
    }
);


            if (!decoded.id) {

                socket.destroy();
                return;

            }


            // ==================================
            // 6. CHECK DOCUMENT ACCESS
            // ==================================

            // Allow owners, editors and viewers.
            const document = await Document.findOne({

                _id: documentId,

                $or: [

                    {
                        owner: decoded.id
                    },

                    {
                        collaborators: {
                            $elemMatch: {
                                user: decoded.id,
                                role: {
                                    $in: ["editor", "viewer"]
                                }
                            }
                        }
                    }

                ]

            });


            if (!document) {

                console.warn(
                    "Unauthorized document access:",
                    decoded.id
                );

                socket.destroy();
                return;

            }


            // ==================================
            // 7. DETERMINE USER ROLE
            // ==================================

            let role = "viewer";


            if (
                String(document.owner) === String(decoded.id)
            ) {

                role = "owner";

            } else {

                const collaborator =
                    document.collaborators.find(item =>

                        String(item.user) === String(decoded.id)

                    );


                if (collaborator) {
                    role = collaborator.role;
                }

            }


            console.log(
                `WebSocket access granted: ${role}`
            );


            // ==================================
            // 8. WAIT FOR YJS INITIALIZATION
            // ==================================

            console.log(
                "Waiting for Yjs initialization:",
                documentId
            );


            // getYDoc() creates the shared Yjs document
            // and starts its asynchronous bindState process.
            const ydoc = getYDoc(documentId);


            // IMPORTANT:
            // Do not establish the WebSocket connection
            // until MongoDB state has been loaded.
            await waitForYjsInitialization(ydoc);


            console.log(
                "Yjs initialization completed:",
                documentId
            );


            // ==================================
            // 9. ESTABLISH WEBSOCKET CONNECTION
            // ==================================

            wss.handleUpgrade(
                req,
                socket,
                head,
                ws => {

                    // Apply viewer write protection.
                    const protectedSocket =
                        createProtectedSocket(ws, role);


                    // The document is already initialized.
                    // The initial Yjs sync can now safely begin.
                    setupWSConnection(
                        protectedSocket,
                        req,
                        {
                            docName: documentId
                        }
                    );

                }
            );


        } catch (error) {

            console.error(
                "WebSocket authentication / initialization error:",
                error
            );

            socket.destroy();

        }

    });


    console.log(
        "SyncNote collaboration WebSocket initialized"
    );

}
