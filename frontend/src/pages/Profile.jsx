import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, User, Camera } from 'lucide-react';

const API_URL = 'http://localhost:5000/api';

export default function Profile({ user }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(`${API_URL}/users/${user.uid}`);
        const data = await res.json();
        if (data.uid) {
          setUsername(data.username || '');
          setDisplayName(data.displayName || user.displayName || '');
          setBio(data.bio || '');
          setPhotoURL(data.photoURL || user.photoURL || '');
        } else {
          setDisplayName(user.displayName || '');
          setPhotoURL(user.photoURL || '');
        }
      } catch (err) {
        console.error('Failed to load profile', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!username.trim() || !displayName.trim()) {
      setMessage({ text: 'Username and Display Name are required!', type: 'error' });
      return;
    }

    try {
      const res = await fetch(`${API_URL}/users/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: user.uid,
          email: user.email,
          username: username.toLowerCase().replace(/[^a-z0-9_]/g, ''),
          displayName,
          bio,
          photoURL
        })
      });
      
      let data;
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        throw new Error(text.substring(0, 50) || 'Server error occurred');
      }

      if (!res.ok) throw new Error(data.error || 'Failed to save');
      
      setMessage({ text: 'Profile updated successfully!', type: 'success' });
      setTimeout(() => setMessage({ text: '', type: '' }), 3000);
    } catch (err) {
      setMessage({ text: err.message, type: 'error' });
    }
  };

  if (loading) return <div className="min-h-screen bg-dark-900 flex items-center justify-center text-white">Loading profile...</div>;

  return (
    <div className="min-h-screen bg-dark-900 p-6 flex flex-col items-center">
      <div className="w-full max-w-2xl flex items-center gap-4 mb-8">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-dark-800 rounded-xl text-gray-400 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-2xl font-bold text-white">Edit Profile</h1>
      </div>

      <div className="w-full max-w-2xl bg-dark-800 border border-dark-700 rounded-3xl p-8">
        
        {message.text && (
          <div className={`mb-6 p-4 rounded-xl text-sm font-medium ${message.type === 'error' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          <div className="flex flex-col items-center mb-8">
            <div className="relative group cursor-pointer" onClick={() => document.getElementById('avatarUpload').click()}>
              <div className="w-24 h-24 rounded-full bg-dark-900 border-2 border-primary flex items-center justify-center overflow-hidden">
                {photoURL ? (
                  <img src={photoURL} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-10 h-10 text-gray-500" />
                )}
              </div>
              <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="w-6 h-6 text-white" />
              </div>
            </div>
            <input 
              type="file" 
              id="avatarUpload" 
              accept="image/*" 
              className="hidden" 
              onChange={(e) => {
                const file = e.target.files[0];
                if (file) {
                  // Check size (limit to 2MB to prevent MongoDB payload issues)
                  if (file.size > 2 * 1024 * 1024) {
                    setMessage({ text: 'Image must be less than 2MB', type: 'error' });
                    return;
                  }
                  const reader = new FileReader();
                  reader.onloadend = () => setPhotoURL(reader.result);
                  reader.readAsDataURL(file);
                }
              }} 
            />
            <p className="text-xs text-gray-500 mt-3 text-center">Click avatar to select an image from your computer</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Unique Username</label>
              <div className="relative">
                <span className="absolute left-4 top-3 text-gray-500">@</span>
                <input 
                  type="text" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  className="w-full bg-dark-900 border border-dark-700 rounded-xl py-3 pl-8 pr-4 text-white focus:border-primary focus:outline-none transition-colors"
                  placeholder="cool_user_99"
                  required
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Only lowercase letters, numbers, and underscores.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Display Name</label>
              <input 
                type="text" 
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-dark-900 border border-dark-700 rounded-xl p-3 text-white focus:border-primary focus:outline-none transition-colors"
                placeholder="Your Name"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">Bio (Optional)</label>
              <textarea 
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-dark-900 border border-dark-700 rounded-xl p-3 h-24 resize-none text-white focus:border-primary focus:outline-none transition-colors"
                placeholder="Write something about yourself..."
              />
            </div>
          </div>

          <button type="submit" className="w-full bg-primary hover:bg-primaryHover text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-transform transform active:scale-95">
            <Save className="w-5 h-5" /> Save Profile
          </button>
        </form>
      </div>
    </div>
  );
}
