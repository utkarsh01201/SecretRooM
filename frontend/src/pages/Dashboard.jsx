import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, signOut } from '../firebase';
import { LogOut, Plus, LogIn, User, Search, Edit3, MessageSquare } from 'lucide-react';


const API_URL = 'http://localhost:5000/api';

export default function Dashboard({ user }) {
  const navigate = useNavigate();
  const [roomId, setRoomId] = useState('');
  const [roomLimit, setRoomLimit] = useState(2);
  const [searchUsername, setSearchUsername] = useState('');

  const [searchError, setSearchError] = useState('');

  const handleCreateRoom = () => {
    const newRoomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    navigate(`/room/${newRoomId}?limit=${roomLimit}`);
  };


  const handleJoinRoom = (e) => {
    e.preventDefault();
    if (roomId.trim()) {
      navigate(`/room/${roomId.toUpperCase()}`);
    }
  };

  const handleSearchUser = async (e) => {
    e.preventDefault();
    setSearchError('');
    if (!searchUsername.trim()) return;

    try {
      const cleanUsername = searchUsername.toLowerCase().replace(/[^a-z0-9_]/g, '');
      const res = await fetch(`${API_URL}/users/search/${cleanUsername}`);
      const data = await res.json();
      
      if (!res.ok) throw new Error("Invalid username. User not found!");
      
      // Prevent messaging yourself
      if (data.uid === user.uid) {
        throw new Error("You can't message yourself here, use Solo Mode!");
      }

      // Navigate to DM route instead of generic room
      navigate(`/dm/${cleanUsername}`);
      
    } catch (err) {
      setSearchError(err.message);
      setTimeout(() => setSearchError(''), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-dark-900 p-6 flex flex-col items-center relative">
      
      {/* Toast Error Popup */}
      {searchError && (
        <div className="absolute top-6 left-1/2 transform -translate-x-1/2 bg-red-500/90 text-white px-6 py-3 rounded-full shadow-lg shadow-red-500/20 z-50 animate-[slideIn_0.3s_ease-out] border border-red-400/50">
          {searchError}
        </div>
      )}

      {/* Header */}
      <div className="w-full max-w-6xl flex justify-between items-center mb-10 md:mb-16">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 md:w-12 md:h-12 bg-primary/20 rounded-2xl flex items-center justify-center border border-primary/30 shadow-lg shadow-primary/10">
            <img src="/image.png" alt="Logo" className="w-6 h-6 md:w-8 md:h-8 object-contain" />
          </div>
          <h1 className="text-xl md:text-2xl font-black text-white tracking-tighter uppercase italic">SecretRooM</h1>
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          <button 
            onClick={() => navigate('/messages')}
            className="p-3 bg-dark-800/50 backdrop-blur-md hover:bg-dark-700 text-gray-300 rounded-2xl transition-all border border-dark-700 hover:border-pink-500 shadow-xl"
            title="Messages"
          >
            <MessageSquare className="w-5 h-5 text-pink-400" />
          </button>
          <button 
            onClick={() => navigate('/profile')}
            className="p-3 bg-dark-800/50 backdrop-blur-md hover:bg-dark-700 text-gray-300 rounded-2xl transition-all border border-dark-700 hover:border-primary shadow-xl"
            title="Profile"
          >
            <Edit3 className="w-5 h-5 text-primary" />
          </button>


          <button 
            onClick={() => signOut(auth)}
            className="p-3 bg-dark-800/50 backdrop-blur-md hover:bg-red-500/20 hover:text-red-400 text-gray-400 rounded-2xl transition-all border border-dark-700 hover:border-red-500/50 shadow-xl"
            title="Logout"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>


      {/* Hero Section */}
      <div className="w-full max-w-6xl mb-12 text-left">
        <h2 className="text-3xl md:text-5xl font-black text-white mb-4 leading-tight">
          Welcome back,<br/>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-pink-500 to-blue-500">
            {user.displayName || 'Secret User'}
          </span>
        </h2>
        <p className="text-gray-400 max-w-2xl text-sm md:text-base leading-relaxed">
          The ultimate private communication platform. Encrypted, instant, and completely anonymous. 
          Choose your mode below to get started.
        </p>
      </div>

      {/* Main Grid */}
      <div className="w-full max-w-6xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">

        
        {/* Create Room */}
        <div className="bg-dark-800/50 backdrop-blur-xl border border-dark-700 rounded-[2.5rem] p-6 md:p-8 flex flex-col items-center text-center group hover:border-primary transition-all hover:shadow-[0_0_40px_rgba(110,95,255,0.1)] hover:-translate-y-1">
          <div className="bg-primary/10 p-5 rounded-3xl mb-6 group-hover:scale-110 transition-transform shadow-inner">
            <Plus className="w-8 h-8 md:w-10 md:h-10 text-primary" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Create Room</h2>
          <p className="text-gray-400 text-xs md:text-sm mb-6 flex-1">Start a new private group chat room instantly.</p>
          
          <div className="w-full mb-6 bg-dark-900/50 p-3 rounded-2xl border border-dark-700/50">
            <label className="block text-[9px] text-gray-500 uppercase tracking-[0.2em] font-black mb-3 text-left">Room Capacity</label>
            <div className="flex gap-1.5">
              {[2, 3, 5, 10].map(num => (
                <button
                  key={num}
                  onClick={() => setRoomLimit(num)}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${roomLimit === num ? 'bg-primary text-white shadow-lg shadow-primary/20 scale-105' : 'bg-dark-800 text-gray-500 hover:text-gray-300'}`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <button 
            onClick={handleCreateRoom}
            className="w-full bg-primary hover:bg-primaryHover text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-primary/20 active:scale-95"
          >
            Create
          </button>
        </div>

        {/* Join Room */}
        <div className="bg-dark-800/50 backdrop-blur-xl border border-dark-700 rounded-[2.5rem] p-6 md:p-8 flex flex-col items-center text-center group hover:border-blue-500 transition-all hover:shadow-[0_0_40px_rgba(59,130,246,0.1)] hover:-translate-y-1">
          <div className="bg-blue-500/10 p-5 rounded-3xl mb-6 group-hover:scale-110 transition-transform">
            <LogIn className="w-8 h-8 md:w-10 md:h-10 text-blue-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Join Room</h2>
          <p className="text-gray-400 text-xs md:text-sm mb-8 flex-1">Enter a Room ID to connect with someone.</p>
          <form onSubmit={handleJoinRoom} className="w-full flex flex-col gap-2">
            <input 
              type="text" 
              placeholder="ENTER ROOM ID" 
              className="w-full bg-dark-900/80 border border-dark-700 rounded-2xl px-4 py-4 text-center font-black uppercase focus:outline-none focus:border-blue-400 transition-all placeholder:text-gray-600 tracking-widest text-sm"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              required
            />
            <button type="submit" className="w-full bg-blue-500 hover:bg-blue-600 text-white py-4 rounded-2xl font-bold transition-all shadow-lg shadow-blue-500/20 active:scale-95">
              Join Now
            </button>
          </form>
        </div>

        {/* Search Users (DM) */}
        <div className="bg-dark-800/50 backdrop-blur-xl border border-dark-700 rounded-[2.5rem] p-6 md:p-8 flex flex-col items-center text-center group hover:border-pink-500 transition-all hover:shadow-[0_0_40px_rgba(236,72,153,0.1)] hover:-translate-y-1">
          <div className="bg-pink-500/10 p-5 rounded-3xl mb-6 group-hover:scale-110 transition-transform">
            <Search className="w-8 h-8 md:w-10 md:h-10 text-pink-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Direct Msg</h2>
          <p className="text-gray-400 text-xs md:text-sm mb-4 flex-1">Search by unique username to chat directly.</p>
          <form onSubmit={handleSearchUser} className="w-full flex flex-col gap-2">
            <div className="relative">
              <input 
                type="text" 
                placeholder="username" 
                className="w-full bg-dark-900/80 border border-dark-700 rounded-2xl px-4 py-4 pl-10 focus:outline-none focus:border-pink-400 transition-all text-sm"
                value={searchUsername}
                onChange={(e) => setSearchUsername(e.target.value)}
                required
              />
              <Search className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2" />
            </div>
            <button type="submit" className="w-full bg-pink-500 hover:bg-pink-600 text-white py-4 rounded-2xl font-bold transition-all shadow-lg shadow-pink-500/20 active:scale-95">
              Search
            </button>
          </form>
        </div>

        {/* Solo Mode */}
        <div className="bg-dark-800/50 backdrop-blur-xl border border-dark-700 rounded-[2.5rem] p-6 md:p-8 flex flex-col items-center text-center group hover:border-emerald-500 transition-all hover:shadow-[0_0_40px_rgba(16,185,129,0.1)] hover:-translate-y-1">
          <div className="bg-emerald-500/10 p-5 rounded-3xl mb-6 group-hover:scale-110 transition-transform">
            <User className="w-8 h-8 md:w-10 md:h-10 text-emerald-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Solo Mode</h2>
          <p className="text-gray-400 text-xs md:text-sm mb-8 flex-1">Your private space. Notes, music, and games.</p>
          <button 
            onClick={() => navigate('/solo')}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
          >
            Enter Solo
          </button>
        </div>


      </div>
    </div>
  );
}
