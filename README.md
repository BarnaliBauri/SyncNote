# SyncNote – Real-Time Collaborative Markdown Editor

SyncNote is a full-stack, real-time collaborative Markdown editor that allows users to create, edit, organize, and share documents. Multiple authorized users can collaborate on the same document simultaneously, with changes synchronized in real time.

## 🌐 Live Demo

**Live Application:** https://syncnote-jcxl.onrender.com

**GitHub Repository:** https://github.com/BarnaliBauri/SyncNote

## 📸 Screenshots

Screenshots of the application:

### Application Screenshots

| Login Page | Signup Page |
|---|---|
| ![Login](screenshots/Login.png) | ![Signup](screenshots/Sign%20up.png) |

| Dashboard | Markdown Editor |
|---|---|
| ![Dashboard](screenshots/Dashboard.png) | ![Markdown Editor](<screenshots/Markdown Editor.png>) |

| Document Sharing | Version History |
|---|---|
| ![Document Sharing](<screenshots/Share Document.png>) | ![Version History](screenshots/Version%20History.png) |


## ✨ Key Features

### 1. User Authentication
- User registration and login.
- Secure password hashing using bcrypt.
- JWT-based authentication using HttpOnly cookies.
- Protected routes and session management.
- Logout functionality.

### 2. Real-Time Collaboration
- Multiple users can edit the same document simultaneously.
- Real-time synchronization using Yjs and WebSocket.
- Persistent collaborative document data stored in MongoDB.

### 3. Document Management
- Create, edit, rename, and delete documents.
- Pin and unpin important documents.
- Archive and restore documents.
- Organize documents into categories:
  - General
  - Ideas
  - Backlogs
  - Projects

### 4. Document Sharing and Permissions
- Share documents with other registered users.
- Assign Editor or Viewer permissions.
- Update collaborator roles and remove collaborators.
- Enforce role-based access control.

### 5. Markdown Editor
- CodeMirror-powered editing experience.
- Markdown formatting and live preview.
- Markdown rendering using Marked.
- HTML sanitization using DOMPurify.

### 6. Version History
- Maintain document version history.
- Automatic document snapshots.
- Preview previous versions.
- Restore earlier document versions.

### 7. Dashboard
- My Workspace and Shared with Me views.
- Pinned and recently edited documents.
- Category-based filtering.
- Search documents by title.
- Archived document management.

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript, Bootstrap |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Real-Time Collaboration | Yjs, y-websocket, WebSocket |
| Code Editor | CodeMirror |
| Markdown | Marked, DOMPurify |
| Authentication | JWT, bcrypt, HttpOnly Cookies |
| Security | Helmet, CORS |
| Deployment | Render, MongoDB Atlas |
| Version Control | Git, GitHub |

## 🏗️ Project Architecture

SyncNote follows a client-server architecture. The Express backend handles authentication, document management, permissions, and database operations. Yjs and WebSocket handle real-time collaboration.

```mermaid
flowchart TD
    A[User / Browser] --> B[Frontend - HTML, CSS, JavaScript]
    B --> C[Express.js Backend]
    C --> D[Authentication - JWT / Cookies]
    C --> E[REST APIs]
    E --> F[MongoDB Atlas]
    B <--> G[Yjs + WebSocket]
    G <--> C
    C --> H[Document Permissions]
    F --> I[Users, Documents, Versions]
```

### Main Components

- **Frontend:** Provides the dashboard, document editor, Markdown preview, and collaboration interface.
- **Express.js:** Handles application routes, business logic, and API requests.
- **MongoDB:** Stores users, documents, collaborators, and document versions.
- **JWT Authentication:** Protects user sessions and restricted resources.
- **Yjs and WebSocket:** Synchronize document changes between collaborators.

## 📁 Project Structure

The project is organized into backend, frontend, database models, routes, and supporting modules.

```text
SyncNote/
│
├── config/
│   └── database.js
│
├── controllers/
│   ├── authController.js
│   └── documentController.js
│
├── middleware/
│   └── auth.js
│
├── models/
│   ├── User.js
│   ├── Document.js
│   └── DocumentVersion.js
│
├── routes/
│   ├── authRoutes.js
│   └── documentRoutes.js
│
├── public/
│   ├── html/
│   ├── css/
│   └── js/
│
├── screenshots/
│   ├── login.png
│   ├── signup.png
│   ├── dashboard.png
│   ├── editor.png
│   ├── sharing.png
│   └── version-history.png
│
├── docs/
│   ├── architecture.png
│   └── test-cases.md
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── server.js
└── README.md
```

## ⚙️ Installation and Setup

Follow these steps to run SyncNote locally.

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/) (Node.js 20 or later recommended)
- npm
- [MongoDB](https://www.mongodb.com/) local installation or MongoDB Atlas account
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/BarnaliBauri/SyncNote.git
```

### 2. Navigate to the Project Directory

```bash
cd SyncNote
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory.

Use the following configuration:

```env
PORT=5001

MONGO_URI=mongodb://127.0.0.1:27017/syncnote

JWT_SECRET=your_long_random_secret_key

NODE_ENV=development

CLIENT_URL=http://localhost:5001
```

For MongoDB Atlas, replace the local MongoDB URI with your own Atlas connection string.

**Important:** Never commit your actual `.env` file or expose your database credentials and JWT secret.

### 5. Start the Application

```bash
npm run start
```

The backend server should start on:

```text
http://localhost:5001
```

### 6. Open the Application

Open the login page in your browser:

```text
http://localhost:5001/html/login.html
```

Register a new account to get started.

## 🔐 Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign and verify JWTs |
| `NODE_ENV` | Application environment |
| `CLIENT_URL` | Frontend origin used for CORS and WebSocket origin validation |

## 🧪 Testing

The application has been manually tested for key workflows, including:

- User registration, login, and logout.
- Document creation, editing, renaming, and deletion.
- Pinning, archiving, and restoring documents.
- Document search and category filtering.
- Sharing documents with other users.
- Editor and Viewer permission checks.
- Real-time collaborative editing.
- Document version preview and restoration.
- Session protection and unauthorized access handling.

## 🚀 Deployment

SyncNote is deployed using:

- **Render:** Hosts the Node.js and Express.js application.
- **MongoDB Atlas:** Provides cloud database storage.
- **GitHub:** Maintains the source code and version history.

**Live Application:** https://syncnote-jcxl.onrender.com

## 🔮 Future Improvements

Potential enhancements for future releases:

- Real-time collaborator presence and cursor indicators.
- Document comments and activity notifications.
- Advanced document organization and tagging.
- Improved mobile responsiveness.
- Export documents to PDF and other formats.

## 👩‍💻 Author

**Barnali Bauri**

- GitHub: https://github.com/BarnaliBauri

---

⭐ If you find this project interesting, consider giving the repository a star!
