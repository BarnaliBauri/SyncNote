const http = require("http");
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");

dotenv.config();

const connectDB = require("./config/database");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Authentication routes
app.use("/api/auth", require("./routes/authRoutes"));
// Document routes
app.use("/api/documents", require("./routes/documentRoutes"));
// Root route
app.get("/", (req, res) => {
    res.redirect("/html/login.html");
});

// Protect dashboard BEFORE static middleware
const protect = require("./middleware/auth");

app.get("/html/dashboard.html", protect, (req, res) => {
    res.sendFile(
        path.join(__dirname, "public", "html", "dashboard.html")
    );
});

// Static files
app.get("/html/editor.html", protect, (req, res) => {
    res.sendFile(
        path.join(__dirname, "public", "html", "editor.html")
    );
});
app.use(express.static(path.join(__dirname, "public")));

// Start server after database connection

const PORT = process.env.PORT || 5001;

const startServer = async () => {
    await connectDB();

    // Create one HTTP server for Express and WebSockets.
    const server = http.createServer(app);

    // Initialize the collaboration server.
    const { initializeCollaboration } = await import(
        "./collaboration/websocketServer.mjs"
    );

    initializeCollaboration(server);

    server.listen(PORT, () => {
        console.log(`SyncNote running at http://localhost:${PORT}`);
        console.log("WebSocket collaboration is ready");
    });
};

startServer();

