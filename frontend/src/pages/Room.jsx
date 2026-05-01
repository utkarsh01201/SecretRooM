import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';

import { io } from 'socket.io-client';
import { Send, ArrowLeft, Copy, Check, User, Phone, PhoneOff, Mic, MicOff, Video, VideoOff, ShieldCheck, Paperclip, FileText, Image as ImageIcon, Download } from 'lucide-react';



const SOCKET_URL = 'http://localhost:5000'; // Change in production

function ProfileView({ uid }) {
  const [profile, setProfile] = useState(null);
  useEffect(() => {
    fetch(`http://localhost:5000/api/users/${uid}`)
      .then(res => res.json())
      .then(data => setProfile(data))
      .catch(err => console.error(err));
  }, [uid]);

  if (!profile) return <div className="text-center text-gray-500 py-8">Loading profile...</div>;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="w-24 h-24 rounded-full bg-dark-900 border-2 border-primary flex items-center justify-center overflow-hidden mb-4">
        {profile.photoURL ? (
          <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" />
        ) : (
          <User className="w-10 h-10 text-gray-500" />
        )}
      </div>
      <h3 className="text-xl font-bold text-white">{profile.displayName || 'Unknown User'}</h3>
      <p className="text-primary font-medium mb-4">@{profile.username || 'nousername'}</p>
      {profile.bio && (
        <p className="text-sm text-gray-400 bg-dark-900 p-3 rounded-xl w-full">{profile.bio}</p>
      )}
    </div>
  );
}

export default function Room({ user, isDM }) {
  const { id, targetIdentifier } = useParams();

  const navigate = useNavigate();
  const location = useLocation();

  const [socket, setSocket] = useState(null);
  const [actualRoomId, setActualRoomId] = useState(id);
  const [targetUser, setTargetUser] = useState(null);
  const [myProfile, setMyProfile] = useState(null);
  const [dmError, setDmError] = useState('');
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [roomFull, setRoomFull] = useState(false);
  const [maxLimit, setMaxLimit] = useState(10);
  const [usersInRoom, setUsersInRoom] = useState([]);

  const [isTyping, setIsTyping] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isCalling, setIsCalling] = useState(false);
  const [callStatus, setCallStatus] = useState('connecting');
  const [micOn, setMicOn] = useState(true);
  const [videoOn, setVideoOn] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [callTimer, setCallTimer] = useState(0);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef({}); // Map of uid -> RTCPeerConnection
  const [remoteStreams, setRemoteStreams] = useState({}); // Map of uid -> MediaStream
  const localVideoRef = useRef(null);





  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    const initRoom = async () => {
      let currentRoomId = id;
      const queryParams = new URLSearchParams(location.search);
      const limit = queryParams.get('limit');

      if (isDM) {

        try {
          const res = await fetch(`${SOCKET_URL}/api/users/search/${targetIdentifier}`);
          const data = await res.json();
          if (!res.ok) throw new Error("User not found!");

          setTargetUser(data);
          currentRoomId = [user.uid, data.uid].sort().join('_');
          setActualRoomId(currentRoomId);

          
          // Now we have the target UID, we can join the correct room
          const dmRoomId = [user.uid, data.uid].sort().join('_');
          setupSocket(dmRoomId, data);
        } catch (err) {
          console.error('DM Resolution error:', err);
          setDmError(true);
        }
      } else {
        setupSocket(id, null);
      }
    };

    const setupSocket = (currentRoomId, targetData) => {
      const newSocket = io(SOCKET_URL);
      setSocket(newSocket);
      setActualRoomId(currentRoomId);
      const queryParams = new URLSearchParams(location.search);
      const limit = queryParams.get('limit');

      newSocket.on('room_full', (data) => {
        setRoomFull(true);
        if (data && data.limit) setMaxLimit(data.limit);
        newSocket.disconnect();
      });

      newSocket.on('room_info', (data) => {
        if (data && data.limit) setMaxLimit(data.limit);
      });


      // Fetch history
      fetch(`${SOCKET_URL}/api/messages/${currentRoomId}`)
        .then(res => res.json())
        .then(history => {
          if (Array.isArray(history)) setMessages(history);
        })
        .catch(err => console.error('Error fetching history:', err));

      newSocket.on('receive_message', (msg) => {
        setMessages((prev) => {
          // Avoid duplicates if history was just loaded
          if (prev.find(m => m.timestamp === msg.timestamp && m.text === msg.text)) return prev;
          return [...prev, msg];
        });
      });


      newSocket.on('user_typing', (userName) => {
        setIsTyping(true);
      });

      newSocket.on('user_stop_typing', () => {
        setIsTyping(false);
      });

      newSocket.on('incoming_call', (data) => {
        // Don't show if it's from us, or if we're already in a call
        if (data.fromUid === user.uid || isCalling) return;
        console.log('Incoming call received:', data);
        setIncomingCall(data);
      });



      newSocket.on('call_accepted', (data) => {
        setCallStatus('secure');
      });

      newSocket.on('call_ended', () => {
        setIsCalling(false);
        setIncomingCall(null);
        closeCall();
      });

      newSocket.on('user_joined_call', (data) => {
        console.log('Another user joined the call:', data.fromUid);
        if (data.fromUid !== user.uid && socket) {
          createPeerConnection(newSocket, data.fromSocketId, data.fromUid);
        }
      });


      newSocket.on('webrtc_signal', async (data) => {
        console.log('WebRTC signal received from:', data.fromUid, data.signal.type || 'candidate');
        
        if (!pcRef.current[data.fromUid]) {
          createPeerConnection(newSocket, data.fromSocketId, data.fromUid);
        }
        
        const pc = pcRef.current[data.fromUid];

        if (data.signal.type === 'offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.signal));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          newSocket.emit('webrtc_signal', {
            targetSocketId: data.fromSocketId,
            signal: answer,
            fromUid: user.uid,
            fromName: myProfile?.displayName || user.displayName || user.email
          });
        } else if (data.signal.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.signal));
        } else if (data.signal.candidate) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(data.signal));
          } catch (e) {
            console.error('Error adding ice candidate', e);
          }
        }
      });

      // Join room after setup
      newSocket.emit('join_room', {
        roomId: currentRoomId,
        limit: limit,
        user: { 
          uid: user.uid, 
          name: user.displayName || user.email,
          photoURL: user.photoURL
        }
      });

      // Auto-accept call if coming from a notification
      const params = new URLSearchParams(window.location.search);
      if (params.get('autoAccept') === 'true') {
        setTimeout(() => {
          acceptCall();
        }, 3000); 
      }
    };
 
    initRoom();
    
    const params = new URLSearchParams(window.location.search);
    if (params.get('autoAccept') === 'true') {
      setTimeout(() => {
        acceptCall();
      }, 2000); // Wait for socket to join and users to load
    }
 
    return () => {

      if (socket) socket.disconnect();
    };
  }, [id, isDM, targetIdentifier, user]);

  useEffect(() => {
    let interval;
    if (isCalling && callStatus === 'secure') {
      interval = setInterval(() => {
        setCallTimer(prev => prev + 1);
      }, 1000);
    } else {
      setCallTimer(0);
    }
    return () => clearInterval(interval);
  }, [isCalling, callStatus]);

  useEffect(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = micOn;
      });
    }
  }, [micOn]);

  useEffect(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(track => {
        track.enabled = videoOn;
      });
    }
  }, [videoOn]);

  useEffect(() => {
    return () => {
      closeCall();
    };
  }, []);

  const closeCall = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
    Object.values(pcRef.current).forEach(pc => pc.close());
    pcRef.current = {};
    setRemoteStreams({});
  };

  const createPeerConnection = (currentSocket, targetSocketId, targetUid) => {
    console.log('Creating PC for:', targetUid);
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        currentSocket.emit('webrtc_signal', {
          targetSocketId,
          signal: event.candidate,
          fromUid: user.uid
        });
      }
    };

    pc.onnegotiationneeded = async () => {
      try {
        console.log('Negotiation needed for:', targetUid);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        currentSocket.emit('webrtc_signal', {
          targetSocketId,
          signal: offer,
          fromUid: user.uid,
          fromName: myProfile?.displayName || user.displayName || user.email,
          fromUsername: myProfile?.username || user.displayName || user.email
        });
      } catch (err) {
        console.error('Negotiation error:', err);
      }
    };

    pc.ontrack = (event) => {
      console.log('Received remote track for:', targetUid, event.track.kind);
      setRemoteStreams(prev => ({
        ...prev,
        [targetUid]: event.streams[0]
      }));
    };


    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pcRef.current[targetUid] = pc;
    return pc;
  };


  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };



  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim() || !socket) return;

    const msgData = {
      roomId: actualRoomId,
      uid: user.uid,
      name: user.displayName || user.email,
      text: input,
      timestamp: Date.now(),
      system: false,
      participants: isDM && targetUser ? [user.uid, targetUser.uid] : []
    };


    socket.emit('send_message', msgData);

    // If it's the first message and it's a call, the notification logic is already handled by start_call
    // but we can send a system message too if we want.

    // Send global notification if it's a DM and target isn't explicitly known to be looking at the chat
    if (isDM && targetUser && myProfile) {

      socket.emit('send_notification', {
        targetUid: targetUser.uid,
        fromUid: user.uid,
        fromUsername: myProfile.username || user.displayName || 'someone',
        photoURL: myProfile.photoURL || user.photoURL,
        text: input
      });

    }

    setInput('');
    socket.emit('stop_typing', { roomId: actualRoomId, user: user.displayName || user.email });
  };

  const handleTyping = (e) => {
    setInput(e.target.value);
    
    if (socket) {
      socket.emit('typing', { roomId: actualRoomId, user: user.displayName || user.email });
      
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('stop_typing', { roomId: actualRoomId, user: user.displayName || user.email });
      }, 1500);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("File is too large! Max 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const msgData = {
        roomId: actualRoomId,
        uid: user.uid,
        name: user.displayName || user.email,
        text: `Shared a file: ${file.name}`,
        file: {
          name: file.name,
          type: file.type,
          data: reader.result // Base64
        },
        timestamp: Date.now(),
        system: false,
        participants: isDM && targetUser ? [user.uid, targetUser.uid] : []
      };
      socket.emit('send_message', msgData);
    };
    reader.readAsDataURL(file);
  };

  const startCall = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      
      setIsCalling(true);
      setCallStatus('connecting');
      
      if (socket) {
        const targetUserInRoom = usersInRoom.find(u => u.uid !== user.uid);
        
        socket.emit('start_call', { 
          roomId: actualRoomId, 
          from: myProfile?.displayName || user.displayName || user.email,
          fromUsername: myProfile?.username || user.uid, // Use UID as fallback for reliability
          fromUid: user.uid,
          targetUid: isDM && targetUser ? targetUser.uid : (targetUserInRoom?.uid || null)
        });




        // Initialize PCs for all existing users
        usersInRoom.forEach(u => {
          if (u.uid !== user.uid) {
            createPeerConnection(socket, u.id, u.uid);
          }
        });
      }
    } catch (err) {
      console.error('Failed to get local stream', err);
      alert('Could not access camera/microphone. Please check permissions.');
    }
  };

  const acceptCall = async () => {
    try {
      // Wait for usersInRoom to be populated if it's empty
      if (usersInRoom.length < 1) {
        console.log('Waiting for users to join before accepting...');
        setTimeout(acceptCall, 500);
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      
      setIncomingCall(null);
      setIsCalling(true);
      setCallStatus('secure');
      
      if (socket) {
        socket.emit('accept_call', { 
          roomId: actualRoomId, 
          user: myProfile?.displayName || user.displayName || user.email 
        });

        const callerInfo = incomingCall || usersInRoom.find(u => u.uid !== user.uid);
        if (!callerInfo) {
          console.error('No caller info available to accept call');
          return;
        }

        const caller = usersInRoom.find(u => u.name === callerInfo.from || u.uid === callerInfo.fromUid || u.uid === callerInfo.uid);
        if (caller) {
          const pc = createPeerConnection(socket, caller.id, caller.uid);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc_signal', {
            targetSocketId: caller.id,
            signal: offer,
            fromUid: user.uid,
            fromName: myProfile?.displayName || user.displayName || user.email,
            fromUsername: myProfile?.username || user.uid // Use UID as fallback
          });

        }

      }
    } catch (err) {
      console.error('Failed to get local stream', err);
      alert('Could not access camera/microphone. Please check permissions.');
    }
  };


  const endCall = () => {
    setIsCalling(false);
    setIncomingCall(null);
    closeCall();
    if (socket) {
      socket.emit('end_call', { roomId: actualRoomId });
    }
  };



  const copyRoomId = () => {

    if (isDM) return;
    navigator.clipboard.writeText(actualRoomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (dmError) {
    return (
      <div className="min-h-screen bg-dark-900 flex items-center justify-center flex-col gap-4 text-white">
        <h2 className="text-2xl font-bold text-red-400">User Not Found</h2>
        <p className="text-gray-400">Could not find anyone with identifier: {targetIdentifier}</p>
        <button onClick={() => navigate('/dashboard')} className="bg-primary px-6 py-2 rounded-lg font-medium">Return to Dashboard</button>

      </div>
    );
  }

  if (roomFull) {
    return (
      <div className="min-h-screen bg-dark-900 flex items-center justify-center flex-col gap-4 text-white">
        <h2 className="text-2xl font-bold text-red-400">Room is Full</h2>
        <p className="text-gray-400">This room has reached its limit of {maxLimit} members.</p>
        <button onClick={() => navigate('/dashboard')} className="bg-primary px-6 py-2 rounded-lg font-medium">Return to Dashboard</button>
      </div>
    );
  }


  return (
    <div className="h-screen bg-dark-900 flex flex-col md:p-6 max-w-5xl mx-auto w-full relative">
      {/* Remote Audio Streams */}
      {Object.entries(remoteStreams).map(([uid, stream]) => (
        <audio key={uid} ref={el => { if (el) el.srcObject = stream; }} autoPlay />
      ))}
      
      {/* Incoming Call Notification */}


      {incomingCall && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[70] bg-dark-800 border-2 border-emerald-500 p-6 rounded-3xl shadow-2xl shadow-emerald-500/20 flex flex-col items-center gap-4 animate-[slideIn_0.3s_ease-out] min-w-[300px]">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center animate-pulse">
            <Phone className="w-8 h-8 text-emerald-400" />
          </div>
          <div className="text-center">
            <h3 className="text-white font-bold text-lg">Incoming Call</h3>
            <p className="text-gray-400 text-sm">from {incomingCall.from}</p>
          </div>
          <div className="flex gap-4 w-full">
            <button 
              onClick={() => setIncomingCall(null)}
              className="flex-1 py-3 rounded-xl bg-dark-700 text-gray-300 font-bold hover:bg-dark-600 transition-colors"
            >
              Ignore
            </button>
            <button 
              onClick={acceptCall}
              className="flex-1 py-3 rounded-xl bg-emerald-500 text-white font-bold hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20"
            >
              Accept
            </button>
          </div>
        </div>
      )}

      {/* Call Overlay */}

      {isCalling && (
        <div className="absolute inset-0 z-[60] bg-dark-900/95 backdrop-blur-xl flex flex-col items-center justify-center p-8 animate-[fadeIn_0.3s_ease-out]">
          <div className="w-full max-w-md flex flex-col items-center">
            <div className="relative mb-8">
              <div className="w-32 h-32 rounded-full bg-primary/20 flex items-center justify-center animate-pulse">
                <div className="w-24 h-24 rounded-full bg-primary/40 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center">
                    <Phone className="w-8 h-8 text-white animate-bounce" />
                  </div>
                </div>
              </div>
              <div className="absolute -top-2 -right-2 bg-emerald-500 p-2 rounded-full border-4 border-dark-900 shadow-lg">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
            </div>

            <h3 className="text-2xl font-bold text-white mb-2">Secure Voice Line</h3>
            <div className="flex flex-col items-center gap-1 mb-8">
              <p className="text-primary font-medium mb-8 flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${callStatus === 'connecting' ? 'bg-primary animate-ping' : 'bg-emerald-500'}`}></span>
              {callStatus === 'connecting' ? 'Ringing...' : 'Voice Connection Secure'}
            </p>

              {callStatus === 'secure' && (
                <span className="text-4xl font-mono font-bold text-white tracking-widest mt-2">
                  {formatTime(callTimer)}
                </span>
              )}
            </div>


            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8 w-full max-h-[60vh] overflow-y-auto p-2 no-scrollbar">
              {/* Local Video */}
              <div className="relative aspect-video rounded-3xl bg-dark-800 border border-primary/30 overflow-hidden shadow-2xl group">
                <video 
                  ref={localVideoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className={`w-full h-full object-cover ${!videoOn ? 'hidden' : ''}`} 
                />
                {!videoOn && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-dark-800">
                    <div className="w-20 h-20 rounded-full bg-dark-700 flex items-center justify-center mb-2">
                      <User className="w-10 h-10 text-gray-500" />
                    </div>
                    <span className="text-xs text-gray-400">You (Camera Off)</span>
                  </div>
                )}
                <div className="absolute bottom-4 left-4 bg-black/40 backdrop-blur-md px-3 py-1 rounded-lg text-[10px] text-white font-bold border border-white/10 uppercase tracking-widest">
                  You
                </div>
              </div>

              {/* Remote Videos */}
              {Object.entries(remoteStreams).map(([uid, stream]) => {
                const remoteUser = usersInRoom.find(u => u.uid === uid);
                return (
                  <div key={uid} className="relative aspect-video rounded-3xl bg-dark-800 border border-dark-700 overflow-hidden shadow-2xl">
                    <video 
                      autoPlay 
                      playsInline 
                      ref={el => { if (el) el.srcObject = stream; }} 
                      className="w-full h-full object-cover" 
                    />
                    <div className="absolute bottom-4 left-4 bg-black/40 backdrop-blur-md px-3 py-1 rounded-lg text-[10px] text-white font-bold border border-white/10 uppercase tracking-widest">
                      {remoteUser?.name || 'Secure Line'}
                    </div>
                  </div>
                );
              })}

              {/* Members who haven't enabled video yet */}
              {usersInRoom.filter(u => u.uid !== user.uid && !remoteStreams[u.uid]).map(u => (
                <div key={u.uid} className="relative aspect-video rounded-3xl bg-dark-800 border border-dark-700 overflow-hidden shadow-2xl flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-dark-700 flex items-center justify-center mb-3">
                    <User className="w-8 h-8 text-gray-500" />
                  </div>
                  <span className="text-xs text-gray-400 font-medium">{u.name}</span>
                  <p className="text-[10px] text-primary mt-1 animate-pulse">Connecting...</p>
                </div>
              ))}
            </div>


            <div className="flex items-center gap-6">
              <button 
                onClick={() => setMicOn(!micOn)}
                className={`p-5 rounded-2xl border transition-all ${micOn ? 'bg-dark-800 border-dark-700 text-gray-400' : 'bg-red-500/20 border-red-500/50 text-red-400'}`}
              >
                {micOn ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
              </button>
              <button 
                onClick={endCall}
                className="p-6 rounded-3xl bg-red-500 hover:bg-red-600 text-white shadow-xl shadow-red-500/20 transition-all transform hover:scale-110 active:scale-95"
              >
                <PhoneOff className="w-8 h-8" />
              </button>

              <button 
                onClick={() => setVideoOn(!videoOn)}
                className={`p-5 rounded-2xl border transition-all ${videoOn ? 'bg-dark-800 border-dark-700 text-gray-400' : 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'}`}
              >
                {videoOn ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-dark-800 border-b border-dark-700 md:rounded-t-2xl p-4 flex justify-between items-center z-10 shadow-lg">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/dashboard')} className="p-2 hover:bg-dark-700 rounded-lg text-gray-400 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            {isDM ? (
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Chatting with <span className="text-pink-400">{targetUser?.displayName || targetIdentifier}</span>
              </h2>

            ) : (
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Room <span className="bg-dark-900 px-3 py-1 rounded-md text-primary tracking-widest">{actualRoomId}</span>
                <button onClick={copyRoomId} className="p-1 hover:text-white text-gray-500 transition-colors" title="Copy ID">
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </h2>
            )}
            <p className="text-xs text-gray-400">
              {usersInRoom.length} / {isDM ? 2 : (maxLimit || 10)} users online
            </p>



          </div>
        </div>
        
        {/* Call & User Avatars */}
        <div className="flex items-center gap-4">
          <button 
            onClick={startCall}
            className="p-2.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-white rounded-xl transition-all border border-emerald-500/20 shadow-lg shadow-emerald-500/5"
            title="Start Secure Call"
          >
            <Phone className="w-5 h-5" />
          </button>


          <div className="flex -space-x-3">
            {usersInRoom.map((u, i) => (
              <button 
                key={i} 
                onClick={() => setSelectedProfile(u.uid)}
                className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-purple-600 border-2 border-dark-800 flex items-center justify-center text-xs font-bold text-white shadow-sm overflow-hidden hover:scale-110 transition-transform" 
                title={u.name}
              >
                {u.photoURL ? (
                  <img src={u.photoURL} alt={u.name} className="w-full h-full object-cover" />
                ) : (
                  u.name.charAt(0).toUpperCase()
                )}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Profile Modal */}
      {selectedProfile && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-dark-800 border border-dark-700 p-6 rounded-3xl max-w-sm w-full relative animate-[slideIn_0.2s_ease-out]">
            <button onClick={() => setSelectedProfile(null)} className="absolute top-4 right-4 text-gray-500 hover:text-white">
              ✕
            </button>
            <ProfileView uid={selectedProfile} />
          </div>
        </div>
      )}

      {/* Chat Area */}
      <div className="flex-1 bg-dark-900 overflow-y-auto p-4 md:border-x border-dark-700 no-scrollbar relative">
        <div className="flex flex-col gap-4">
          {messages.map((msg, index) => {
            if (msg.system) {
              return (
                <div key={index} className="flex justify-center my-2">
                  <span className="text-xs text-gray-500 bg-dark-800 px-3 py-1 rounded-full">{msg.text}</span>
                </div>
              );
            }

            const isMe = msg.uid === user.uid;
            
            return (
              <div key={index} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} chat-bubble`}>
                {!isMe && <span className="text-xs text-gray-500 mb-1 ml-1">{msg.name}</span>}
                <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl ${isMe ? 'bg-primary text-white rounded-br-sm' : 'bg-dark-700 text-gray-100 rounded-bl-sm shadow-md'}`}>
                  {msg.file ? (
                    <div className="flex flex-col gap-2 p-1">
                      {msg.file.type.startsWith('image/') ? (
                        <div className="rounded-xl overflow-hidden border border-white/10">
                          <img src={msg.file.data} alt={msg.file.name} className="max-w-full h-auto" />
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 bg-dark-900/50 p-3 rounded-xl border border-white/5">
                          <div className="bg-primary/20 p-2 rounded-lg">
                            <FileText className="w-6 h-6 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{msg.file.name}</p>
                            <p className="text-[10px] text-gray-400">Secure Document</p>
                          </div>
                          <a 
                            href={msg.file.data} 
                            download={msg.file.name}
                            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                          >
                            <Download className="w-5 h-5" />
                          </a>
                        </div>
                      )}
                      <p className="text-xs opacity-70 mt-1 italic">{msg.text}</p>
                    </div>
                  ) : (
                    msg.text
                  )}
                </div>
                <span className="text-[10px] text-gray-600 mt-1 mx-1">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            );

          })}
          
          {isTyping && (
             <div className="flex items-start chat-bubble">
               <div className="bg-dark-700 px-4 py-3 rounded-2xl rounded-bl-sm flex gap-1 items-center">
                 <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
                 <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                 <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.4s'}}></div>
               </div>
             </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="bg-dark-800 p-4 border-t border-dark-700 md:rounded-b-2xl">
        <form onSubmit={handleSend} className="flex gap-3">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            className="hidden" 
          />
          <button 
            type="button"
            onClick={() => fileInputRef.current.click()}
            className="p-3 bg-dark-900 border border-dark-700 hover:border-primary text-gray-400 hover:text-primary rounded-xl transition-all"
            title="Upload File"
          >
            <Paperclip className="w-5 h-5" />
          </button>
          <input
            type="text"
            className="flex-1 bg-dark-900 border border-dark-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition-colors"
            placeholder="Type a message..."
            value={input}
            onChange={handleTyping}
            maxLength={500}
          />
          <button 
            type="submit" 
            disabled={!input.trim()}
            className="bg-primary hover:bg-primaryHover disabled:opacity-50 disabled:hover:bg-primary text-white p-3 px-5 rounded-xl font-semibold transition-all transform active:scale-95 flex items-center justify-center"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>

    </div>
  );
}
