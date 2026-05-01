# SecretRooM 🚪🤫

A full-stack private real-time space platform with Chat Rooms and Solo Mode capabilities.

## Tech Stack
- **Frontend**: React (Vite), TailwindCSS, React Router, Socket.IO Client, Firebase Auth
- **Backend**: Node.js, Express, Socket.IO, Mongoose (MongoDB)

## Features
- **Firebase Authentication** (Email/Password & Google Sign-In)
- **Real-time 1-on-1 Chat Rooms** (Socket.IO)
  - Join by unique ID
  - Live typing indicators
  - Chat bubbles with timestamps
- **Solo Mode**
  - Personal Notes (CRUD with MongoDB)
  - Mini Game (Tic Tac Toe)
  - Embedded Music Player (Spotify Lofi)
- **Modern Dark UI** with TailwindCSS

---

## 🚀 Setup Instructions

### 1. Backend Setup

1. Open a terminal and navigate to the `backend` folder:
   ```bash
   cd SecretRooM/backend
   npm install
   ```

2. Create a `.env` file in the `backend` folder and add your MongoDB URI:
   ```env
   PORT=5000
   MONGO_URI=mongodb+srv://<username>:<password>@cluster0...
   ```
   *(A default `.env` is already created using your previous MongoDB URI)*

3. Start the backend server:
   ```bash
   npm run dev
   ```

### 2. Frontend Setup

1. Open a new terminal and navigate to the `frontend` folder:
   ```bash
   cd SecretRooM/frontend
   npm install
   ```

2. **Configure Firebase**:
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Create a new project
   - Go to **Authentication** > **Sign-in method**
   - Enable **Email/Password** and **Google** sign-in providers
   - Go to **Project Settings** > **General** > **Your apps** > **Web app**
   - Copy the `firebaseConfig` object.
   - Open `frontend/src/firebase.js` and replace the placeholder config with your actual keys.

3. Start the React app:
   ```bash
   npm run dev
   ```

4. Open your browser to the URL shown in the terminal (usually `http://localhost:5173`).

---

Enjoy your private space! 🚀
