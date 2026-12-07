
const jwt = require("jsonwebtoken");

const protect = (req, res, next) => {
    try {
        const token = req.cookies?.syncnote_token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Please login to continue"
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"]
            }
        );

        req.user = decoded;

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired session. Please login again."
        });
    }
};

module.exports = protect;
