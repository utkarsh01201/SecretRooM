import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, User, Search } from 'lucide-react';

const API_URL = 'http://localhost:5000/api';

export default function Messages({ user }) {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/conversations/${user.uid}`)
      .then(res => res.json())
      .then(data => {
        setConversations(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching conversations:', err);
        setLoading(false);
      });
  }, [user.uid]);

  const filteredConversations = conversations.filter(conv => 
    conv.otherUser.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    conv.otherUser.username?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-dark-900 flex flex-col items-center p-6">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button 
            onClick={() => navigate('/dashboard')}
            className="p-2 bg-dark-800 hover:bg-dark-700 text-gray-400 rounded-xl transition-colors border border-dark-700"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold text-white">Your Messages</h1>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 w-5 h-5" />
          <input 
            type="text" 
            placeholder="Search conversations..."
            className="w-full bg-dark-800 border border-dark-700 rounded-2xl pl-12 pr-4 py-3 text-white focus:outline-none focus:border-primary transition-colors"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Conversation List */}
        <div className="bg-dark-800 border border-dark-700 rounded-3xl overflow-hidden shadow-xl">
          {loading ? (
            <div className="p-12 text-center text-gray-500">Loading conversations...</div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center">
              <MessageSquare className="w-12 h-12 text-dark-600 mb-4" />
              <p className="text-gray-400 font-medium">No messages yet</p>
              <p className="text-gray-500 text-sm mt-1">Search for users on the dashboard to start a DM.</p>
              <button 
                onClick={() => navigate('/dashboard')}
                className="mt-6 text-primary hover:underline font-medium"
              >
                Go to Dashboard
              </button>
            </div>
          ) : (
            <div className="divide-y divide-dark-700">
              {filteredConversations.map((conv) => (
                <div 
                  key={conv.roomId}
                  onClick={() => navigate(`/dm/${conv.otherUser.username || conv.otherUser.uid}`)}
                  className="p-5 flex items-center gap-4 hover:bg-dark-700/50 cursor-pointer transition-colors group"
                >
                  <div className="w-14 h-14 rounded-full bg-dark-900 border-2 border-dark-700 flex items-center justify-center overflow-hidden shrink-0 group-hover:border-primary transition-colors">
                    {conv.otherUser.photoURL ? (
                      <img src={conv.otherUser.photoURL} alt={conv.otherUser.displayName} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-6 h-6 text-gray-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <h3 className="text-white font-bold truncate">
                        {conv.otherUser.displayName || 'Anonymous'}
                        <span className="text-gray-500 text-sm font-normal ml-2">
                          {conv.otherUser.username ? `@${conv.otherUser.username}` : `ID: ${conv.otherUser.uid.substring(0, 8)}...`}
                        </span>
                      </h3>
                      <span className="text-[11px] text-gray-500 shrink-0">
                        {new Date(conv.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <p className="text-gray-400 text-sm truncate group-hover:text-gray-300 transition-colors">
                      {conv.lastMessage}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
