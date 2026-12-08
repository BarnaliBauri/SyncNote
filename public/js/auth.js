
const API_URL = "/api/auth";

const messageBox = document.getElementById("message");

// Display messages
function showMessage(message, type) {
    messageBox.textContent = message;
    messageBox.className = `message ${type}`;
}

// ================= SIGNUP =================

const signupForm = document.getElementById("signup-form");

if (signupForm) {

    signupForm.addEventListener("submit", async (e) => {

        e.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirm-password").value;

        const button = document.getElementById("signup-btn");

        if (password !== confirmPassword) {
            showMessage("Passwords do not match", "error");
            return;
        }

        button.disabled = true;
        button.textContent = "Creating Account...";

        try {

            const response = await fetch(`${API_URL}/signup`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    name,
                    email,
                    password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message);
            }

            showMessage(data.message, "success");

            setTimeout(() => {
                window.location.href = "/html/dashboard.html";
            }, 700);

        } catch (error) {

            showMessage(error.message, "error");

        } finally {

            button.disabled = false;
            button.textContent = "Create Account";
        }

    });
}


// ================= LOGIN =================

const loginForm = document.getElementById("login-form");

if (loginForm) {

    loginForm.addEventListener("submit", async (e) => {

        e.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const button = document.getElementById("login-btn");

        button.disabled = true;
        button.textContent = "Logging in...";

        try {

            const response = await fetch(`${API_URL}/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    email,
                    password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message);
            }

            showMessage(data.message, "success");

            setTimeout(() => {
                window.location.href = "/html/dashboard.html";
            }, 700);

        } catch (error) {

            showMessage(error.message, "error");

        } finally {

            button.disabled = false;
            button.textContent = "Login";
        }

    });
}



 // ================= PASSWORD SHOW / HIDE =================

document.querySelectorAll(".password-toggle").forEach(button => {

    button.addEventListener("click", () => {

        const targetId = button.dataset.target;
        const passwordInput = document.getElementById(targetId);
        const eyeIcon = button.querySelector("i");

        if (!passwordInput || !eyeIcon) return;

        const isPasswordHidden =
            passwordInput.type === "password";

        passwordInput.type = isPasswordHidden
            ? "text"
            : "password";

        eyeIcon.classList.toggle("bi-eye", !isPasswordHidden);
        eyeIcon.classList.toggle("bi-eye-slash", isPasswordHidden);

        button.setAttribute(
            "aria-label",
            isPasswordHidden ? "Hide password" : "Show password"
        );

        button.setAttribute(
            "aria-pressed",
            String(isPasswordHidden)
        );

    });

});
