
const Document = require("../models/Document");
const DocumentVersion = require("../models/DocumentVersion");
const mongoose = require("mongoose");

// =====================================
// CHECK DOCUMENT ACCESS
// =====================================

async function getDocumentAccess(documentId, userId) {

    const document = await Document.findOne({
        _id: documentId,
        $or: [
            { owner: userId },
            { "collaborators.user": userId }
        ]
    });

    if (!document) return null;

    let role = "viewer";

    if (String(document.owner) === String(userId)) {
        role = "owner";
    } else {
        const collaborator = document.collaborators.find(
            item => String(item.user) === String(userId)
        );

        if (collaborator) {
            role = collaborator.role;
        }
    }

    return {
        document,
        role
    };
}


// =====================================
// SAVE DOCUMENT VERSION
// =====================================

const saveVersion = async (req, res) => {

    try {

        const { id } = req.params;
        const { content, description } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        if (typeof content !== "string") {
            return res.status(400).json({
                success: false,
                message: "Document content is required"
            });
        }

        if (content.length > 1000000) {
            return res.status(413).json({
                success: false,
                message: "Document content is too large"
            });
        }

        const access = await getDocumentAccess(id, req.user.id);

        if (!access || !["owner", "editor"].includes(access.role)) {
            return res.status(403).json({
                success: false,
                message: "You don't have permission to save versions"
            });
        }

        const latestVersion = await DocumentVersion.findOne({
            document: id
        }).sort({ versionNumber: -1 });

        const versionNumber = latestVersion
            ? latestVersion.versionNumber + 1
            : 1;

        const version = await DocumentVersion.create({
            document: id,
            content,
            createdBy: req.user.id,
            versionNumber,
            description:
                typeof description === "string" && description.trim()
                    ? description.trim().slice(0, 200)
                    : "Manual save"
        });

        return res.status(201).json({
            success: true,
            message: "Document version saved successfully",
            version
        });

    } catch (error) {

        console.error("Save Version Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save document version"
        });

    }

};


// =====================================
// GET DOCUMENT VERSION HISTORY
// =====================================

const getVersionHistory = async (req, res) => {

    try {

        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        const access = await getDocumentAccess(id, req.user.id);

        if (!access) {
            return res.status(404).json({
                success: false,
                message: "Document not found or access denied"
            });
        }

        const versions = await DocumentVersion.find({
            document: id
        })
        .populate("createdBy", "name email")
        .sort({ versionNumber: -1 });

        return res.status(200).json({
            success: true,
            count: versions.length,
            versions
        });

    } catch (error) {

        console.error("Get Version History Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch version history"
        });

    }

};




const restoreVersion = async (req, res) => {

    try {

        const { id, versionId } = req.params;

        // 1. Validate IDs
        if (
            !mongoose.Types.ObjectId.isValid(id) ||
            !mongoose.Types.ObjectId.isValid(versionId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid document or version ID"
            });
        }

        // 2. Check document access
        const access = await getDocumentAccess(
            id,
            req.user.id
        );

        if (!access) {
            return res.status(404).json({
                success: false,
                message: "Document not found or access denied"
            });
        }

        // 3. Only owner and editor can restore
        if (!["owner", "editor"].includes(access.role)) {
            return res.status(403).json({
                success: false,
                message: "You don't have permission to restore versions"
            });
        }

        // 4. Find the requested version
        const version = await DocumentVersion.findOne({
            _id: versionId,
            document: id
        });

        if (!version) {
            return res.status(404).json({
                success: false,
                message: "Version not found"
            });
        }

        const restoredContent = version.content;

        // 5. Restore the active Yjs document
        const { restoreYjsContent } = await import(
            "../collaboration/websocketServer.mjs"
        );

        await restoreYjsContent(
            id,
            restoredContent
        );

        // 6. Update the MongoDB document
        const updatedDocument = await Document.findByIdAndUpdate(
            id,
            {
                $set: {
                    content: restoredContent,
                    lastEditedBy: req.user.id
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedDocument) {
            throw new Error("Unable to update restored document");
        }

        // 7. Create a new version for the restoration
        const latestVersion = await DocumentVersion.findOne({
            document: id
        }).sort({ versionNumber: -1 });

        const newVersionNumber = latestVersion
            ? latestVersion.versionNumber + 1
            : 1;

        const restoredSnapshot = await DocumentVersion.create({
            document: id,
            content: restoredContent,
            createdBy: req.user.id,
            versionNumber: newVersionNumber,
            description: `Restored from version ${version.versionNumber}`
        });

        // 8. Send response
        return res.status(200).json({
            success: true,
            message: "Document version restored successfully",
            restoredFrom: version.versionNumber,
            newVersion: restoredSnapshot
        });

    } catch (error) {

        console.error("Restore Version Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to restore document version"
        });

    }

};



// =====================================
// EXPORT
// =====================================

module.exports = {
    saveVersion,
    getVersionHistory,
    restoreVersion
};
