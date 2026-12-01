
const express = require("express");
const router = express.Router();

const protect = require("../middleware/auth");

const {
    createDocument,
    getDocuments,
    getDocumentById,
    renameDocument,
    deleteDocument,
    updateDocumentContent,
    shareDocument,
    getCollaborators,
    updateCollaboratorRole,
    removeCollaborator
} = require("../controllers/documentController");

const {
    saveVersion,
    getVersionHistory,
    restoreVersion
} = require("../controllers/versionController");

// All document routes require authentication
router.use(protect);

// Create a document
router.post("/", createDocument);

// Get all accessible documents
router.get("/", getDocuments);

// Get a single document
router.get("/:id", getDocumentById);

// Rename a document
router.patch("/:id", renameDocument);

// Delete a document
router.delete("/:id", deleteDocument);

// Update document content
router.patch("/:id/content", updateDocumentContent);

// Share a document
router.post("/:id/share", shareDocument);

// Get collaborators for a document
router.get("/:id/collaborators", getCollaborators);

// Update collaborator permission
router.patch("/:id/collaborators/:userId", updateCollaboratorRole);

// Remove collaborator access
router.delete("/:id/collaborators/:userId", removeCollaborator);


// ================= VERSION HISTORY =================

// Save a new document version
router.post("/:id/versions", saveVersion);

// Get document version history
router.get("/:id/versions", getVersionHistory);

// Restore a previous version
router.post("/:id/versions/:versionId/restore", restoreVersion);

module.exports = router;