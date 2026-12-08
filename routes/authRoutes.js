
const express = require("express");
const router = express.Router();

const {
    signup,
    login,
    logout,
    getProfile
} = require("../controllers/authController");

const protect = require("../middleware/auth");

const {
    loginLimiter,
    signupLimiter
} = require("../middleware/rateLimiter");

// Public routes with rate limiting
router.post("/signup", signupLimiter, signup);
router.post("/login", loginLimiter, login);

// Protected routes
router.post("/logout", protect, logout);
router.get("/me", protect, getProfile);

module.exports = router;
