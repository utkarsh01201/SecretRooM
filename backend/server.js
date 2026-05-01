require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/secretroom', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ MongoDB Error:', err));

// Mongoose Models
const UserSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true },
  email: String,
  username: { type: String, unique: true, sparse: true },
  displayName: String,
  photoURL: String,
  bio: String,
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', UserSchema);

const NoteSchema = new mongoose.Schema({
  uid: String,
  title: String,
  content: String,
  createdAt: { type: Date, default: Date.now }
});
const Note = mongoose.model('Note', NoteSchema);

const MessageSchema = new mongoose.Schema({
  roomId: { type: String, required: true, index: true },
  uid: String, // sender uid
  name: String, // sender name
  text: String,
  timestamp: { type: Date, default: Date.now },
  system: { type: Boolean, default: false },
  participants: [String] // Array of uids for DM discovery
});
const Message = mongoose.model('Message', MessageSchema);

const RoomSchema = new mongoose.Schema({
  roomId: { type: String, required: true, unique: true },
  limit: { type: Number, default: 10 },
  createdAt: { type: Date, default: Date.now }
});
const RoomModel = mongoose.model('Room', RoomSchema);



// Express Routes for Users
app.post('/api/users/profile', async (req, res) => {
  const { uid, email, username, displayName, photoURL, bio } = req.body;
  
  try {
    // Check if username is taken by someone else
    if (username) {
      const existing = await User.findOne({ username });
      if (existing && existing.uid !== uid) {
        return res.status(400).json({ error: 'Username is already taken' });
      }
    }

    const user = await User.findOneAndUpdate(
      { uid },
      { email, username, displayName, photoURL, bio },
      { new: true, upsert: true }
    );
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/users/:uid', async (req, res) => {
  const user = await User.findOne({ uid: req.params.uid });
  res.json(user || {});
});

app.get('/api/users/search/:identifier', async (req, res) => {
  const { identifier } = req.params;
  // Try searching by username first
  let user = await User.findOne({ username: identifier });
  // If not found, try searching by uid
  if (!user) {
    user = await User.findOne({ uid: identifier });
  }
  
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});


// Express Routes for Solo Mode (Notes)
app.get('/api/notes/:uid', async (req, res) => {
  const notes = await Note.find({ uid: req.params.uid }).sort('-createdAt');
  res.json(notes);
});

app.post('/api/notes', async (req, res) => {
  const note = new Note(req.body);
  await note.save();
  res.json(note);
});

app.delete('/api/notes/:id', async (req, res) => {
  await Note.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

// Express Routes for Messages
app.get('/api/messages/:roomId', async (req, res) => {
  try {
    const messages = await Message.find({ roomId: req.params.roomId }).sort('timestamp').limit(100);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/conversations/:uid', async (req, res) => {
  try {
    // Find unique roomIds where user is a participant
    const rooms = await Message.find({ participants: req.params.uid }).distinct('roomId');
    
    const conversations = [];
    for (const roomId of rooms) {
      // Get last message
      const lastMsg = await Message.findOne({ roomId }).sort('-timestamp');
      // Find the other participant
      const otherUid = lastMsg.participants.find(p => p !== req.params.uid);
      if (otherUid) {
        const otherUser = await User.findOne({ uid: otherUid });
        conversations.push({
          roomId,
          lastMessage: lastMsg.text,
          timestamp: lastMsg.timestamp,
          otherUser: otherUser || { uid: otherUid, displayName: 'Unknown User' }
        });
      }
    }
    
    // Sort by most recent
    conversations.sort((a, b) => b.timestamp - a.timestamp);
    res.json(conversations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Socket.io for Real-time Chat
const roomUsers = {}; // Tracks users in rooms
// Metadata is now in MongoDB (RoomModel)

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join_room', async (data) => {
    const { roomId, user, limit } = data;
    
    // Initialize room users array if not exists
    if (!roomUsers[roomId]) {
      roomUsers[roomId] = [];
    }

    try {
      // Find or create room metadata in DB
      let roomMeta = await RoomModel.findOne({ roomId });
      
      if (!roomMeta && limit) {
        roomMeta = new RoomModel({ roomId, limit: parseInt(limit) });
        await roomMeta.save();
      }

      const currentLimit = roomMeta ? roomMeta.limit : 10;

      // Check limit
      if (roomUsers[roomId].length >= currentLimit && !roomUsers[roomId].find(u => u.uid === user.uid)) {
        socket.emit('room_full', { limit: currentLimit });
        return;
      }

      socket.join(roomId);
      socket.emit('room_info', { limit: currentLimit });
      
      // Add user if not already in room
      if (!roomUsers[roomId].find(u => u.uid === user.uid)) {
        roomUsers[roomId].push({ id: socket.id, ...user });
      }

      io.to(roomId).emit('update_users', roomUsers[roomId]);
      socket.to(roomId).emit('receive_message', {
        system: true,
        text: `${user.name || 'User'} joined the room.`,
        timestamp: Date.now()
      });
    } catch (err) {
      console.error('Room join error:', err);
    }
  });

  socket.on('start_call', (data) => {
    // Broadcast to room
    socket.to(data.roomId).emit('incoming_call', { 
      ...data, 
      fromUid: data.fromUid || socket.id 
    });

    // If it's a DM or we have a target UID, send a global notification
    if (data.targetUid) {
      io.to(`global_${data.targetUid}`).emit('new_notification', {
        ...data,
        type: 'call',
        fromUid: data.fromUid,
        fromName: data.from,
        fromUsername: data.fromUsername
      });

    }
  });


  socket.on('accept_call', (data) => {
    socket.to(data.roomId).emit('call_accepted', data);
  });

  socket.on('join_call', (data) => {
    socket.to(data.roomId).emit('user_joined_call', data);
  });

  socket.on('end_call', (data) => {
    socket.to(data.roomId).emit('call_ended');
  });

  socket.on('webrtc_signal', (data) => {
    // data: { targetSocketId, signal, fromUid, fromName }
    io.to(data.targetSocketId).emit('webrtc_signal', {
      signal: data.signal,
      fromSocketId: socket.id,
      fromUid: data.fromUid,
      fromName: data.fromName
    });
  });






  socket.on('send_message', async (data) => {
    // Save to DB
    try {
      const msg = new Message({
        roomId: data.roomId,
        uid: data.uid,
        name: data.name,
        text: data.text,
        timestamp: data.timestamp || Date.now(),
        system: data.system || false,
        participants: data.participants || [] // Should be passed from frontend for DMs
      });
      await msg.save();
      io.to(data.roomId).emit('receive_message', data);
    } catch (err) {
      console.error('Error saving message:', err);
    }
  });


  socket.on('typing', (data) => {
    socket.to(data.roomId).emit('user_typing', data.user);
  });

  socket.on('stop_typing', (data) => {
    socket.to(data.roomId).emit('user_stop_typing', data.user);
  });

  socket.on('join_global', (uid) => {
    socket.join(`global_${uid}`);
  });

  socket.on('send_notification', (data) => {
    socket.to(`global_${data.targetUid}`).emit('new_notification', data);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    // Remove user from any rooms they were in
    for (const roomId in roomUsers) {
      const idx = roomUsers[roomId].findIndex(u => u.id === socket.id);
      if (idx !== -1) {
        const user = roomUsers[roomId][idx];
        roomUsers[roomId].splice(idx, 1);
        io.to(roomId).emit('update_users', roomUsers[roomId]);
        socket.to(roomId).emit('receive_message', {
          system: true,
          text: `${user.name || 'User'} left the room.`,
          timestamp: Date.now()
        });
      }
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
