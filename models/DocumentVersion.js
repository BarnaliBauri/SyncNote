
const mongoose = require("mongoose");

const documentVersionSchema = new mongoose.Schema(
    {
        document: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Document",
            required: true,
            index: true
        },

        content: {
            type: String,
            required: true
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        versionNumber: {
            type: Number,
            required: true
        },

        description: {
            type: String,
            default: "Manual save"
        }
    },
    {
        timestamps: true
    }
);

documentVersionSchema.index(
    { document: 1, versionNumber: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "DocumentVersion",
    documentVersionSchema
);
