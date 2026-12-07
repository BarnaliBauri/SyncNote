
const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150,
            default: "Untitled Document"
        },

        content: {
            type: String,
            default: ""
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        collaborators: {
    type: [
        {
            user: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            },

            role: {
                type: String,
                enum: ["viewer", "editor"],
                default: "viewer"
            }
        }
    ],

    default: [],

    validate: {
        validator: function (collaborators) {
            const userIds = collaborators.map(
                collaborator => collaborator.user.toString()
            );

            return userIds.length === new Set(userIds).size;
        },

        message: "A user cannot be added as a collaborator more than once."
    }
},

        lastEditedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }
    },
    {
        timestamps: true,
        collection: "documents"
    }
);

module.exports = mongoose.model("Document", documentSchema);
