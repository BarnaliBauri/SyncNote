const http = require("http");
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
const helmet = require("helmet");

dotenv.config();

const connectDB = require("./config/database");

const app = express();
// Trust Render's reverse proxy
app.set("trust proxy", 1);

// Middleware

// Security headers


app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],

            scriptSrc: [
                "'self'",
                "https://cdn.jsdelivr.net",
                "https://esm.sh"
            ],

            styleSrc: [
    "'self'",
    "'unsafe-inline'",
    "https://cdn.jsdelivr.net"
],

            connectSrc: [
                "'self'",
                "https://cdn.jsdelivr.net",
                "https://esm.sh"
            ],

            imgSrc: [
                "'self'",
                "data:"
            ],

            fontSrc: [
                "'self'",
                "https://cdn.jsdelivr.net",
                "data:"
            ],

            objectSrc: ["'none'"]
        }
    }
}));



app.use(cors({
    origin: process.env.CLIENT_URL || `http://localhost:${process.env.PORT || 5001}`,
    credentials: true
}));

app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({
    extended: true,
    limit: "1mb"
}));

app.use(cookieParser());
// CSRF protection using Origin validation
app.use((req, res, next) => {

    const safeMethods = ["GET", "HEAD", "OPTIONS"];

    if (safeMethods.includes(req.method)) {
        return next();
    }

    const allowedOrigin =
        process.env.CLIENT_URL ||
        `http://localhost:${process.env.PORT || 5001}`;

    const requestOrigin = req.headers.origin;

    if (requestOrigin !== allowedOrigin) {
        return res.status(403).json({
            success: false,
            message: "Request blocked: Invalid origin"
        });
    }

    next();

});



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

// Centralized error-handling middleware
app.use((err, req, res, next) => {
    console.error("Server Error:", err.message);

    if (res.headersSent) {
        return next(err);
    }

    res.status(err.status || 500).json({
        success: false,
        message: err.status === 413
            ? "Request payload is too large"
            : "Internal server error"
    });
});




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

    server.listen(PORT, "0.0.0.0", () => {
    console.log(`SyncNote running on port ${PORT}`);
    console.log("WebSocket collaboration is ready");
});
};

startServer();

