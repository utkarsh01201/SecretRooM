import { useState, useEffect } from 'react';
import { ArrowLeft, Save, Trash2, Music, Gamepad2, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import TicTacToe from '../components/TicTacToe';

const API_URL = 'http://localhost:5000/api'; // Change in production

export default function SoloMode({ user }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('notes');
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  useEffect(() => {
    fetchNotes();
  }, [user.uid]);

  const fetchNotes = async () => {
    try {
      const res = await fetch(`${API_URL}/notes/${user.uid}`);
      const data = await res.json();
      setNotes(data);
    } catch (err) {
      console.error('Error fetching notes:', err);
    }
  };

  const handleSaveNote = async () => {
    if (!title.trim() || !content.trim()) return;
    
    try {
      const res = await fetch(`${API_URL}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: user.uid, title, content })
      });
      const newNote = await res.json();
      setNotes([newNote, ...notes]);
      setTitle('');
      setContent('');
    } catch (err) {
      console.error('Error saving note:', err);
    }
  };

  const handleDeleteNote = async (id) => {
    try {
      await fetch(`${API_URL}/notes/${id}`, { method: 'DELETE' });
      setNotes(notes.filter(n => n._id !== id));
    } catch (err) {
      console.error('Error deleting note:', err);
    }
  };

  return (
    <div className="min-h-screen bg-dark-900 text-white p-6">
      <div className="max-w-5xl mx-auto">
        
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => navigate('/dashboard')} className="p-2 bg-dark-800 hover:bg-dark-700 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold">Solo Mode <span className="text-sm font-normal text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded ml-2">Private Space</span></h1>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-8 border-b border-dark-700 pb-4 overflow-x-auto no-scrollbar">
          <button 
            onClick={() => setActiveTab('notes')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${activeTab === 'notes' ? 'bg-primary text-white' : 'bg-dark-800 text-gray-400 hover:text-white'}`}
          >
            <FileText className="w-4 h-4" /> Notes
          </button>
          <button 
            onClick={() => setActiveTab('game')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${activeTab === 'game' ? 'bg-emerald-500 text-white' : 'bg-dark-800 text-gray-400 hover:text-white'}`}
          >
            <Gamepad2 className="w-4 h-4" /> Mini Game
          </button>
          <button 
            onClick={() => setActiveTab('music')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${activeTab === 'music' ? 'bg-pink-500 text-white' : 'bg-dark-800 text-gray-400 hover:text-white'}`}
          >
            <Music className="w-4 h-4" /> Music Player
          </button>
        </div>

        {/* Content */}
        <div className="bg-dark-800 border border-dark-700 rounded-2xl p-6 min-h-[500px]">
          
          {/* Notes Tab */}
          {activeTab === 'notes' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Note Editor */}
              <div className="md:col-span-1 flex flex-col gap-4">
                <h3 className="text-lg font-semibold">New Note</h3>
                <input 
                  type="text" 
                  placeholder="Title" 
                  className="bg-dark-900 border border-dark-700 rounded-lg px-4 py-2 focus:outline-none focus:border-primary"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                />
                <textarea 
                  placeholder="Write your thoughts here..." 
                  className="bg-dark-900 border border-dark-700 rounded-lg px-4 py-3 h-48 focus:outline-none focus:border-primary resize-none"
                  value={content}
                  onChange={e => setContent(e.target.value)}
                />
                <button 
                  onClick={handleSaveNote}
                  disabled={!title.trim() || !content.trim()}
                  className="flex items-center justify-center gap-2 bg-primary hover:bg-primaryHover disabled:opacity-50 text-white py-2 rounded-lg transition-colors"
                >
                  <Save className="w-4 h-4" /> Save Note
                </button>
              </div>

              {/* Saved Notes list */}
              <div className="md:col-span-2">
                <h3 className="text-lg font-semibold mb-4">Your Notes</h3>
                {notes.length === 0 ? (
                  <p className="text-gray-500 italic">No notes yet. Create one!</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {notes.map(note => (
                      <div key={note._id} className="bg-dark-900 border border-dark-700 p-4 rounded-xl group relative">
                        <button 
                          onClick={() => handleDeleteNote(note._id)}
                          className="absolute top-3 right-3 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <h4 className="font-bold text-lg mb-2 pr-6">{note.title}</h4>
                        <p className="text-gray-400 text-sm whitespace-pre-wrap">{note.content}</p>
                        <p className="text-xs text-gray-600 mt-4">{new Date(note.createdAt).toLocaleDateString()}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Game Tab */}
          {activeTab === 'game' && (
            <div className="flex flex-col items-center justify-center py-8">
              <h3 className="text-2xl font-bold mb-8 text-emerald-400">Tic Tac Toe</h3>
              <TicTacToe />
            </div>
          )}

          {/* Music Tab */}
          {activeTab === 'music' && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="bg-pink-500/10 p-6 rounded-full mb-6">
                <Music className="w-16 h-16 text-pink-500" />
              </div>
              <h3 className="text-2xl font-bold mb-4">Lofi Focus Player</h3>
              <p className="text-gray-400 max-w-md mb-8">Listen to relaxing lofi beats while you work or relax in your private space.</p>
              
              <div className="w-full max-w-md bg-dark-900 border border-dark-700 p-4 rounded-2xl">
                {/* Embed a generic lofi radio or audio element */}
                <iframe 
                  width="100%" 
                  height="152" 
                  frameBorder="0" 
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
                  loading="lazy"
                  src="https://open.spotify.com/embed/playlist/0vvXsWCC9xrXsKd4Zsnsnj?utm_source=generator&theme=0"
                  className="rounded-xl"
                ></iframe>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
