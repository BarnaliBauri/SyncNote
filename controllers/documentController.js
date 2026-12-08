
const Document = require("../models/Document");
const User = require("../models/User");
const mongoose = require("mongoose");


// ================= CREATE DOCUMENT =================

const createDocument = async (req, res) => {
    try {
        const { title } = req.body || {};

        // Validate title
        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Document title is required"
            });
        }

        const cleanTitle = title.trim();

        // Validate title length
        if (cleanTitle.length > 150) {
            return res.status(400).json({
                success: false,
                message: "Title cannot exceed 150 characters"
            });
        }

        // Create document
        const document = await Document.create({
            title: cleanTitle,
            content: "",
            owner: req.user.id,
            lastEditedBy: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: "Document created successfully",
            document
        });

    } catch (error) {
        console.error("Create Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create document"
        });
    }
};




// ================= GET ALL DOCUMENTS =================

const getDocuments = async (req, res) => {
    try {
        const userId = req.user.id;
        const { view = "all" } = req.query;

        const baseQuery = {
            $or: [
                { owner: userId },
                { "collaborators.user": userId }
            ]
        };

        let query = { ...baseQuery };

        switch (view) {
            case "all":
                query.isArchived = false;
                break;

            case "shared":
                query = {
                    ...baseQuery,
                    owner: { $ne: userId },
                    isArchived: false
                };
                break;

            case "pinned":
                query = {
                    ...baseQuery,
                    owner: userId,
                    isPinned: true,
                    isArchived: false
                };
                break;

            case "archived":
                query = {
                    ...baseQuery,
                    owner: userId,
                    isArchived: true
                };
                break;

            case "ideas":
                query = {
                    ...baseQuery,
                    owner: userId,
                    category: "Ideas",
                    isArchived: false
                };
                break;

            case "backlogs":
                query = {
                    ...baseQuery,
                    owner: userId,
                    category: "Backlogs",
                    isArchived: false
                };
                break;

            case "projects":
                query = {
                    ...baseQuery,
                    owner: userId,
                    category: "Projects",
                    isArchived: false
                };
                break;

            default:
                return res.status(400).json({
                    success: false,
                    message: "Invalid document view"
                });
        }

        const documents = await Document.find(query)
            .populate("owner", "name email")
            .populate("lastEditedBy", "name")
            .sort({ updatedAt: -1 });

        return res.status(200).json({
            success: true,
            count: documents.length,
            documents
        });

    } catch (error) {
        console.error("Get Documents Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch documents"
        });
    }
};



// ================= GET SINGLE DOCUMENT =================


const getDocumentById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        const document = await Document.findOne({
            _id: id,
            $or: [
                { owner: req.user.id },
                { "collaborators.user": req.user.id }
            ]
        })
            .populate("owner", "name email")
            .populate("lastEditedBy", "name");

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or access denied"
            });
        }

        // Determine current user's permission
        let role = "viewer";

        if (String(document.owner._id) === String(req.user.id)) {
            role = "owner";
        } else {
            const collaborator = document.collaborators.find(
                item => String(item.user) === String(req.user.id)
            );

            if (collaborator) {
                role = collaborator.role;
            }
        }

        return res.status(200).json({
            success: true,
            document,
            permission: {
                role,
                canView: true,
                canEdit: role === "owner" || role === "editor",
                canShare: role === "owner"
            }
        });

    } catch (error) {
        console.error("Get Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch document"
        });
    }
};


// ================= RENAME DOCUMENT =================

const renameDocument = async (req, res) => {
    try {
        const { id } = req.params;
        const { title } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Document title is required"
            });
        }

        if (title.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Title cannot exceed 150 characters"
            });
        }

        const document = await Document.findOneAndUpdate(
            {
                _id: id,
                owner: req.user.id
            },
            {
                title: title.trim(),
                lastEditedBy: req.user.id
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Document renamed successfully",
            document
        });

    } catch (error) {
        console.error("Rename Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to rename document"
        });
    }
};


// ================= DELETE DOCUMENT =================

const deleteDocument = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        const document = await Document.findOneAndDelete({
            _id: id,
            owner: req.user.id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Document deleted successfully"
        });

    } catch (error) {
        console.error("Delete Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete document"
        });
    }
};


// ================= UPDATE DOCUMENT CONTENT =================

const updateDocumentContent = async (req, res) => {
    try {
        const { id } = req.params;
        const { content } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        if (typeof content !== "string") {
            return res.status(400).json({
                success: false,
                message: "Invalid document content"
            });
        }

        if (content.length > 1000000) {
            return res.status(413).json({
                success: false,
                message: "Document content is too large"
            });
        }

        const document = await Document.findOne({
            _id: id,
            $or: [
                { owner: req.user.id },
                {
                    collaborators: {
                        $elemMatch: {
                            user: req.user.id,
                            role: "editor"
                        }
                    }
                }
            ]
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you don't have editing permission"
            });
        }

        document.content = content;
        document.lastEditedBy = req.user.id;

        await document.save();

        return res.status(200).json({
            success: true,
            message: "Document saved successfully",
            updatedAt: document.updatedAt
        });

    } catch (error) {
        console.error("Update Content Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save document"
        });
    }
};


// ================= SHARE DOCUMENT =================

const shareDocument = async (req, res) => {
    try {
        const { id } = req.params;
        const { email, role } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!["viewer", "editor"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Role must be viewer or editor"
            });
        }

        const document = await Document.findOne({
            _id: id,
            owner: req.user.id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        const invitedUser = await User.findOne({
            email: normalizedEmail
        });

        if (!invitedUser) {
            return res.status(404).json({
                success: false,
                message: "No SyncNote account exists with this email"
            });
        }

        if (String(invitedUser._id) === String(req.user.id)) {
            return res.status(400).json({
                success: false,
                message: "You already own this document"
            });
        }

        const existingCollaborator = document.collaborators.find(
            item => String(item.user) === String(invitedUser._id)
        );

        if (existingCollaborator) {
            existingCollaborator.role = role;
        } else {
            document.collaborators.push({
                user: invitedUser._id,
                role
            });
        }

        await document.save();

        return res.status(200).json({
            success: true,
            message: existingCollaborator
                ? "Collaborator permission updated"
                : "Document shared successfully",
            collaborator: {
                id: invitedUser._id,
                name: invitedUser.name,
                email: invitedUser.email,
                role
            }
        });

    } catch (error) {
        console.error("Share Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to share document"
        });
    }
};


// ================= GET COLLABORATORS =================

const getCollaborators = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        const document = await Document.findOne({
            _id: id,
            owner: req.user.id
        })
            .populate("collaborators.user", "name email");

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        const collaborators = document.collaborators
            .filter(item => item.user)
            .map(item => ({
                id: item.user._id,
                name: item.user.name,
                email: item.user.email,
                role: item.role
            }));

        return res.status(200).json({
            success: true,
            collaborators
        });

    } catch (error) {
        console.error("Get Collaborators Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load collaborators"
        });
    }
};


// ================= UPDATE COLLABORATOR ROLE =================

const updateCollaboratorRole = async (req, res) => {
    try {
        const { id, userId } = req.params;
        const { role } = req.body || {};

        if (
            !mongoose.Types.ObjectId.isValid(id) ||
            !mongoose.Types.ObjectId.isValid(userId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid document or user ID"
            });
        }

        if (!["viewer", "editor"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Role must be viewer or editor"
            });
        }

        const document = await Document.findOne({
            _id: id,
            owner: req.user.id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        const collaborator = document.collaborators.find(
            item => String(item.user) === String(userId)
        );

        if (!collaborator) {
            return res.status(404).json({
                success: false,
                message: "Collaborator not found"
            });
        }

        collaborator.role = role;

        await document.save();

        return res.status(200).json({
            success: true,
            message: "Collaborator permission updated successfully",
            collaborator: {
                userId,
                role
            }
        });

    } catch (error) {
        console.error("Update Collaborator Role Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update collaborator permission"
        });
    }
};


// ================= REMOVE COLLABORATOR =================

const removeCollaborator = async (req, res) => {
    try {
        const { id, userId } = req.params;

        if (
            !mongoose.Types.ObjectId.isValid(id) ||
            !mongoose.Types.ObjectId.isValid(userId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid document or user ID"
            });
        }

        const document = await Document.findOne({
            _id: id,
            owner: req.user.id
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        const collaboratorExists = document.collaborators.some(
            item => String(item.user) === String(userId)
        );

        if (!collaboratorExists) {
            return res.status(404).json({
                success: false,
                message: "Collaborator not found"
            });
        }

        document.collaborators = document.collaborators.filter(
            item => String(item.user) !== String(userId)
        );

        await document.save();

        return res.status(200).json({
            success: true,
            message: "Collaborator access removed successfully"
        });

    } catch (error) {
        console.error("Remove Collaborator Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to remove collaborator"
        });
    }
};



// ================= PIN / UNPIN DOCUMENT =================

const togglePinDocument = async (req, res) => {
    try {
        const { id } = req.params;
        const { isPinned } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        if (typeof isPinned !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isPinned must be true or false"
            });
        }

        const document = await Document.findOneAndUpdate(
            {
                _id: id,
                owner: req.user.id
            },
            {
                isPinned
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        return res.status(200).json({
            success: true,
            message: isPinned
                ? "Document pinned successfully"
                : "Document unpinned successfully",
            document
        });

    } catch (error) {
        console.error("Pin Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update pin status"
        });
    }
};


// ================= ARCHIVE / RESTORE DOCUMENT =================

const toggleArchiveDocument = async (req, res) => {
    try {
        const { id } = req.params;
        const { isArchived } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        if (typeof isArchived !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isArchived must be true or false"
            });
        }

        const document = await Document.findOneAndUpdate(
            {
                _id: id,
                owner: req.user.id
            },
            {
                isArchived
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        return res.status(200).json({
            success: true,
            message: isArchived
                ? "Document archived successfully"
                : "Document restored successfully",
            document
        });

    } catch (error) {
        console.error("Archive Document Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update archive status"
        });
    }
};


// ================= UPDATE DOCUMENT CATEGORY =================

const updateDocumentCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const { category } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        const allowedCategories = ["General", "Ideas", "Backlogs", "Projects"];

        if (!allowedCategories.includes(category)) {
            return res.status(400).json({
                success: false,
                message: "Category must be General, Ideas, Backlogs, or Projects"
            });
        }

        const document = await Document.findOneAndUpdate(
            {
                _id: id,
                owner: req.user.id
            },
            {
                category
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found or you are not the owner"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Document category updated successfully",
            document
        });

    } catch (error) {
        console.error("Update Document Category Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update document category"
        });
    }
};


// ================= RECENT DOCUMENTS =================

const getRecentDocuments = async (req, res) => {
    try {
        const userId = req.user.id;

        const documents = await Document.find({
            isArchived: false,
            $or: [
                { owner: userId },
                { "collaborators.user": userId }
            ]
        })
            .populate("owner", "name email")
            .populate("lastEditedBy", "name")
            .sort({ updatedAt: -1 })
            .limit(10);

        return res.status(200).json({
            success: true,
            count: documents.length,
            documents
        });

    } catch (error) {
        console.error("Recent Documents Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch recent documents"
        });
    }
};


// ================= EXPORT CONTROLLERS =================


module.exports = {
    createDocument,
    getDocuments,
    getDocumentById,
    renameDocument,
    deleteDocument,
    updateDocumentContent,
    shareDocument,
    getCollaborators,
    updateCollaboratorRole,
    removeCollaborator,

    // Workspace features
    togglePinDocument,
    toggleArchiveDocument,
    updateDocumentCategory,
    getRecentDocuments
};