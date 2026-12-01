
const express = require("express");
const router = express.Router();

const {
    signup,
    login,
    logout,
    getProfile
} = require("../controllers/authController");

const protect = require("../middleware/auth");

// Public routes
router.post("/signup", signup);
router.post("/login", login);

// Protected routes
router.post("/logout", protect, logout);
router.get("/me", protect, getProfile);

module.exports = router;
