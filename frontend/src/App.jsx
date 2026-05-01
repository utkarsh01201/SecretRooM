import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { auth } from './firebase';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Room from './pages/Room';
import SoloMode from './pages/SoloMode';
import Profile from './pages/Profile';
import Messages from './pages/Messages';
import { io } from 'socket.io-client';
import { useNavigate } from 'react-router-dom';
import { Phone, X } from 'lucide-react';

const SOCKET_URL = 'http://localhost:5000';

function GlobalToast({ user, toast, setToast, globalCall, setGlobalCall }) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    const socket = io(SOCKET_URL);
    socket.emit('join_global', user.uid);

    socket.on('new_notification', (data) => {
      if (data.type === 'call') {
        setGlobalCall(data);
      } else {
        setToast(data);
        setTimeout(() => setToast(null), 5000);
      }
    });

    return () => socket.disconnect();
  }, [user, setToast, setGlobalCall]);

  const handleAcceptGlobalCall = () => {
    if (!globalCall) return;
    const path = globalCall.roomId.includes('_') ? `/dm/${globalCall.fromName}` : `/room/${globalCall.roomId}`;
    setGlobalCall(null);
    navigate(path);
  };

  if (!toast) return null;

  return (
    <div 
      onClick={() => {
        setToast(null);
        navigate(`/dm/${toast.fromUid || toast.fromUsername}`);
      }}
      className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 bg-dark-800/95 hover:bg-dark-700 text-white px-5 py-4 rounded-2xl shadow-2xl shadow-pink-500/10 cursor-pointer animate-[slideIn_0.3s_ease-out] flex items-center gap-4 border border-pink-500/30 min-w-[320px] backdrop-blur-md"
    >
      <div className="w-12 h-12 rounded-full bg-pink-500/20 border border-pink-500/40 flex items-center justify-center overflow-hidden shrink-0">
        {toast.photoURL ? (
          <img src={toast.photoURL} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="text-lg font-bold text-pink-400">{toast.fromUsername.charAt(0).toUpperCase()}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-pink-400 text-sm mb-0.5">@{toast.fromUsername}</p>
        <p className="text-sm text-gray-200 truncate">{toast.text}</p>
        <p className="text-[10px] text-pink-300/60 mt-1 uppercase tracking-wider font-semibold">Click to reply</p>
      </div>
    </div>
  );
}


function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [globalCall, setGlobalCall] = useState(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-dark-900 text-white">Loading...</div>;
  }

  return (
    <Router>
      {/* Global Call Notification */}
      {globalCall && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] bg-dark-800 border-2 border-emerald-500 p-6 rounded-3xl shadow-[0_0_50px_rgba(16,185,129,0.3)] flex items-center gap-6 animate-[slideIn_0.3s_ease-out] min-w-[350px]">
          <div className="w-14 h-14 rounded-full bg-emerald-500/20 flex items-center justify-center animate-pulse">
            <Phone className="w-7 h-7 text-emerald-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-bold">Incoming Secure Call</h3>
            <p className="text-gray-400 text-sm">from {globalCall.fromName}</p>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setGlobalCall(null)}
              className="p-3 rounded-2xl bg-dark-700 text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <button 
              onClick={() => {
                const identifier = globalCall.fromUid || globalCall.fromUsername;
                const path = globalCall.roomId.includes('_') 
                  ? `/dm/${identifier}?autoAccept=true` 
                  : `/room/${globalCall.roomId}?autoAccept=true`;
                window.location.href = path;
                setGlobalCall(null);
              }}
              className="px-6 py-3 rounded-2xl bg-emerald-500 text-white font-bold hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20"
            >
              Accept
            </button>

          </div>
        </div>
      )}

      <GlobalToast user={user} toast={toast} setToast={setToast} globalCall={globalCall} setGlobalCall={setGlobalCall} />
      <Routes>
        <Route path="/" element={!user ? <Login /> : <Navigate to="/dashboard" />} />
        <Route path="/dashboard" element={user ? <Dashboard user={user} /> : <Navigate to="/" />} />
        <Route path="/room/:id" element={user ? <Room user={user} /> : <Navigate to="/" />} />
        <Route path="/dm/:targetIdentifier" element={user ? <Room user={user} isDM={true} /> : <Navigate to="/" />} />
        <Route path="/solo" element={user ? <SoloMode user={user} /> : <Navigate to="/" />} />
        <Route path="/profile" element={user ? <Profile user={user} /> : <Navigate to="/" />} />
        <Route path="/messages" element={user ? <Messages user={user} /> : <Navigate to="/" />} />
      </Routes>
    </Router>

  );
}

export default App;
