
const mongoose = require("mongoose");

const collaborationSchema = new mongoose.Schema(
    {
        document: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Document",
            required: true,
            unique: true,
            index: true
        },

        // Binary Yjs document state
        state: {
            type: Buffer,
            required: true
        }
    },
    {
        timestamps: true,
        collection: "collaborations"
    }
);

module.exports = mongoose.model(
    "Collaboration",
    collaborationSchema
);
