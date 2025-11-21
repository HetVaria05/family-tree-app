import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, Plus, Network, Box, Image as ImageIcon, 
  Mic, MapPin, Phone, User, X, 
  LogOut, Music, WifiOff, Pencil, Save, Trash2, Share2, Calendar
} from 'lucide-react';

// --- Utilities ---
const generateId = () => Math.random().toString(36).substr(2, 9);

const RELATIONSHIPS = [
  'Father', 'Mother', 'Son', 'Daughter', 
  'Brother', 'Sister', 'Husband', 'Wife', 
  'Grandfather', 'Grandmother', 'Uncle', 'Aunt', 'Cousin'
];

// Uses the Cloud URL if it exists (when deployed), otherwise uses Localhost (for testing)
const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// --- Helper: Letter Avatar Component ---
const Avatar = ({ name, photo, gender, className = "w-16 h-16 text-2xl" }) => {
    if (photo && photo.startsWith('data:image')) {
        return <img src={photo} alt={name} className={`${className} object-cover rounded-full bg-stone-200`} />;
    }
    const bgColor = gender === 'female' ? 'bg-pink-500' : 'bg-blue-500';
    return (
        <div className={`${className} ${bgColor} rounded-full flex items-center justify-center text-white font-bold shadow-sm uppercase`}>
            {name ? name.charAt(0) : '?'}
        </div>
    );
};

// --- 3D Visualization Component ---
const View3D = ({ members, connections }) => {
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setRotation(r => (r + 0.5) % 360);
    }, 50);
    return () => clearInterval(interval);
  }, []);

  const nodes = useMemo(() => {
    return members.map((member, i) => {
      const phi = Math.acos(-1 + (2 * i) / members.length);
      const theta = Math.sqrt(members.length * Math.PI) * phi;
      const r = 150;
      const x = r * Math.cos(theta) * Math.sin(phi);
      const y = r * Math.sin(theta) * Math.sin(phi);
      const z = r * Math.cos(phi);
      return { ...member, x, y, z };
    });
  }, [members]);

  const project = (x, y, z) => {
    const rad = rotation * (Math.PI / 180);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rotX = x * cos - z * sin;
    const rotZ = x * sin + z * cos;
    const scale = 400 / (400 - rotZ); 
    return {
      x: rotX * scale + 300,
      y: y * scale + 200,
      scale: scale,
      zIndex: rotZ
    };
  };

  return (
    <div className="w-full h-[500px] bg-slate-900 rounded-xl overflow-hidden relative shadow-2xl border border-slate-700">
      <div className="absolute top-4 left-4 text-white z-10">
        <h3 className="font-bold flex items-center gap-2"><Box size={18}/> 3D Constellation View</h3>
      </div>
      <svg className="w-full h-full" viewBox="0 0 600 400">
        {connections.map((conn, idx) => {
          const fromNode = nodes.find(n => n.id === conn.from);
          const toNode = nodes.find(n => n.id === conn.to);
          if (!fromNode || !toNode) return null;
          const p1 = project(fromNode.x, fromNode.y, fromNode.z);
          const p2 = project(toNode.x, toNode.y, toNode.z);
          if (p1.scale < 0 || p2.scale < 0) return null;
          return <line key={idx} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="rgba(100, 200, 255, 0.3)" strokeWidth={1 * p1.scale} />;
        })}
        {nodes.map(n => ({ ...n, proj: project(n.x, n.y, n.z) }))
          .sort((a, b) => a.proj.zIndex - b.proj.zIndex)
          .map((node) => {
             if (node.proj.scale < 0) return null;
             return (
                <g key={node.id} transform={`translate(${node.proj.x}, ${node.proj.y})`}>
                  <circle r={12 * node.proj.scale} fill={node.gender === 'female' ? '#ec4899' : '#3b82f6'} opacity={0.9} />
                  <text y={4 * node.proj.scale} textAnchor="middle" fill="white" fontSize={10 * node.proj.scale} fontWeight="bold" className="pointer-events-none select-none font-sans uppercase">{node.name ? node.name.charAt(0) : '?'}</text>
                </g>
             );
          })}
      </svg>
    </div>
  );
};

// --- 2D Graph Component (Tree Structure) ---
const View2D = ({ members, connections }) => {
  const { nodePositions, totalWidth, totalHeight } = useMemo(() => {
    const nodePositions = {};
    const levelMap = {};
    const levelCounts = {};

    // 1. Initialize everyone at Level 0 (Top)
    members.forEach(m => levelMap[m.id] = 0);
    
    // 2. Push younger generations DOWN (Increase Level)
    for(let k=0; k<members.length; k++) { 
        connections.forEach(conn => {
            if(['Father', 'Mother', 'Grandfather', 'Grandmother'].includes(conn.label)) {
                if(levelMap[conn.to] <= levelMap[conn.from]) {
                    levelMap[conn.to] = levelMap[conn.from] + 1;
                }
            }
            if(['Son', 'Daughter', 'Grandson', 'Granddaughter'].includes(conn.label)) {
                if(levelMap[conn.from] <= levelMap[conn.to]) {
                    levelMap[conn.from] = levelMap[conn.to] + 1;
                }
            }
            if(['Husband', 'Wife', 'Brother', 'Sister'].includes(conn.label)) {
                 const maxLevel = Math.max(levelMap[conn.from], levelMap[conn.to]);
                 levelMap[conn.from] = maxLevel;
                 levelMap[conn.to] = maxLevel;
            }
        });
    }

    // 3. Assign X/Y coordinates
    const X_SPACING = 250;
    const Y_SPACING = 200;
    const PADDING = 100;

    members.forEach((m) => {
       const level = levelMap[m.id] || 0;
       if (!levelCounts[level]) levelCounts[level] = 0;
       
       const x = (levelCounts[level] * X_SPACING) + PADDING; 
       const y = (level * Y_SPACING) + PADDING;
       nodePositions[m.id] = { x, y, level };
       levelCounts[level]++;
    });
    
    // 4. Center the pyramid
    const counts = Object.values(levelCounts);
    const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
    const maxRowWidth = maxCount * X_SPACING;

    Object.keys(levelCounts).forEach(level => {
        const rowWidth = levelCounts[level] * X_SPACING;
        const offset = (maxRowWidth - rowWidth) / 2;
        members.forEach(m => {
            if (levelMap[m.id] == level) nodePositions[m.id].x += offset;
        });
    });

    const levels = Object.keys(levelCounts).map(Number);
    const maxLevel = levels.length > 0 ? Math.max(...levels) : 0;
    
    const totalWidth = Math.max(800, maxRowWidth + (PADDING * 2));
    const totalHeight = Math.max(600, (maxLevel + 1) * Y_SPACING + (PADDING * 2));

    return { nodePositions, totalWidth, totalHeight };
  }, [members, connections]);

  return (
    <div className="w-full h-[600px] bg-stone-50 overflow-auto rounded-xl border border-stone-200 relative shadow-inner">
        <div style={{ minWidth: totalWidth, minHeight: totalHeight }} className="relative">
            <svg className="absolute top-0 left-0 w-full h-full pointer-events-none z-0">
                <defs><marker id="arrowhead" markerWidth="10" markerHeight="7" refX="28" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#9ca3af" /></marker></defs>
                {connections.map((conn, i) => {
                     const start = nodePositions[conn.from];
                     const end = nodePositions[conn.to];
                     if (!start || !end) return null;

                     let path = '';
                     let labelX = 0;
                     let labelY = 0;

                     // Orthogonal routing for Parent-Child
                     if (['Father', 'Mother', 'Grandfather', 'Grandmother'].includes(conn.label) || ['Son', 'Daughter', 'Grandson'].includes(conn.label)) {
                        const isFromParent = start.level < end.level;
                        const top = isFromParent ? start : end;
                        const bot = isFromParent ? end : start;
                        
                        const midY = (top.y + bot.y) / 2;
                        
                        path = `M ${top.x} ${top.y + 40} L ${top.x} ${midY} L ${bot.x} ${midY} L ${bot.x} ${bot.y - 40}`;
                        
                        labelX = (top.x + bot.x) / 2;
                        labelY = midY - 5;
                     }
                     // Horizontal for Spouses/Siblings
                     else {
                        path = `M ${start.x + 40} ${start.y} L ${end.x - 40} ${end.y}`;
                        labelX = (start.x + end.x) / 2;
                        labelY = start.y - 8;
                     }

                     return (
                         <g key={i}>
                             <path d={path} stroke="#9ca3af" strokeWidth="2" fill="none" markerEnd="url(#arrowhead)" />
                             <rect x={labelX - 30} y={labelY - 8} width="60" height="16" rx="4" fill="white" stroke="#e5e7eb" />
                             <text x={labelX} y={labelY + 4} textAnchor="middle" fontSize="9" fill="#6b7280" className="font-sans font-bold uppercase">{conn.label}</text>
                         </g>
                     );
                })}
            </svg>
            
            {members.map((member) => {
                const pos = nodePositions[member.id];
                if(!pos) return null;
                return (
                    <div key={member.id} className="absolute w-40 flex flex-col items-center z-10 transform -translate-x-1/2 -translate-y-1/2 cursor-pointer group" style={{ left: pos.x, top: pos.y }}>
                        <div className={`w-16 h-16 rounded-full border-4 ${member.gender === 'female' ? 'border-pink-300' : 'border-blue-300'} shadow-lg relative z-20 bg-white overflow-hidden`}>
                            <Avatar name={member.name} photo={member.photo} gender={member.gender} className="w-full h-full text-xl" />
                        </div>
                        <div className="bg-white border border-stone-200 px-3 py-2 rounded-lg shadow-sm -mt-2 pt-3 text-center w-full z-10">
                            <div className="text-stone-800 font-bold text-sm truncate">{member.name}</div>
                            <div className="text-[10px] text-stone-500 uppercase font-semibold tracking-wide">{member.role}</div>
                        </div>
                    </div>
                );
            })}
        </div>
    </div>
  );
};

// --- Main Application ---

export default function FamilyTreeApp() {
  const [view, setView] = useState('landing');
  const [members, setMembers] = useState([]);
  const [connections, setConnections] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [activeTab, setActiveTab] = useState('details');
  const [loading, setLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [user, setUser] = useState(null);

  // Edit Mode State
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({});
  const [editRelationships, setEditRelationships] = useState([]); 
  
  // Form State
  const [tempRel, setTempRel] = useState({ id: '', type: '' });
  const [formData, setFormData] = useState({
    name: '', role: '', gender: 'male', age: '', contact: '', address: '', photo: null, audio: null,
    relationships: [] 
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/tree`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setMembers(data.members);
      setConnections(data.connections);
      setIsOffline(false);
    } catch (error) {
      console.warn("Backend unavailable, using local storage.");
      setIsOffline(true);
      const savedMembers = localStorage.getItem('ancestry_members');
      const savedConns = localStorage.getItem('ancestry_conns');
      if (savedMembers) setMembers(JSON.parse(savedMembers));
      if (savedConns) setConnections(JSON.parse(savedConns));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    setIsEditing(false);
    setEditData({});
    setEditRelationships([]);
    if(selectedMember) {
        const myConns = connections.filter(c => c.to === selectedMember.id).map(c => ({
            relatedTo: c.from,
            type: c.label
        }));
        setEditRelationships(myConns);
    }
  }, [selectedMember, connections]);

  const handleLogin = () => {
    setUser({ name: "Alex Thompson", email: "alex@example.com" });
    setView('home');
  };

  const handleFileRead = (e, field, isEdit = false) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
          if (isEdit) setEditData(prev => ({ ...prev, [field]: reader.result }));
          else setFormData(prev => ({ ...prev, [field]: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const addToRelList = (listSetter, currentList) => {
      if (!tempRel.id || !tempRel.type) return;
      if (currentList.length >= 10) { alert("Max 10 relationships."); return; }
      if(currentList.some(r => r.relatedTo === tempRel.id)) return;
      listSetter([...currentList, { relatedTo: tempRel.id, type: tempRel.type }]);
      setTempRel({ id: '', type: '' });
  };

  const removeFromRelList = (listSetter, currentList, index) => {
      listSetter(currentList.filter((_, i) => i !== index));
  };

  const addMember = async () => {
    const newId = generateId();
    const newMember = { id: newId, ...formData };
    delete newMember.relationships; 

    const newConns = formData.relationships.map(rel => ({
        from: rel.relatedTo, to: newId, label: rel.type
    }));

    if (isOffline) {
        const updatedMembers = [...members, newMember];
        const updatedConns = [...connections, ...newConns];
        setMembers(updatedMembers);
        setConnections(updatedConns);
        localStorage.setItem('ancestry_members', JSON.stringify(updatedMembers));
        localStorage.setItem('ancestry_conns', JSON.stringify(updatedConns));
        setModalOpen(false);
        setFormData({ name: '', role: '', gender: 'male', age: '', contact: '', address: '', photo: null, audio: null, relationships: [] });
        return;
    }

    try {
      const res = await fetch(`${API_URL}/member`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member: newMember, connections: newConns })
      });
      if (res.ok) {
        loadData();
        setModalOpen(false);
        setFormData({ name: '', role: '', gender: 'male', age: '', contact: '', address: '', photo: null, audio: null, relationships: [] });
      }
    } catch (err) {
      alert("Connection lost.");
      setIsOffline(true);
    }
  };

  const updateMember = async () => {
    const updatedMember = { ...selectedMember, ...editData };
    const newConns = editRelationships.map(rel => ({
        from: rel.relatedTo, to: selectedMember.id, label: rel.type
    }));

    if (isOffline) {
        const updatedMembers = members.map(m => m.id === selectedMember.id ? updatedMember : m);
        const updatedConnections = [
            ...connections.filter(c => c.to !== selectedMember.id),
            ...newConns
        ];
        setMembers(updatedMembers);
        setConnections(updatedConnections);
        localStorage.setItem('ancestry_members', JSON.stringify(updatedMembers));
        localStorage.setItem('ancestry_conns', JSON.stringify(updatedConnections));
        setSelectedMember(updatedMember);
        setIsEditing(false);
        return;
    }

    try {
        const res = await fetch(`${API_URL}/member/${selectedMember.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...editData, connections: newConns })
        });
        if (res.ok) {
            loadData();
            setSelectedMember(updatedMember);
            setIsEditing(false);
        }
    } catch (err) {
        alert("Connection error.");
    }
  };

  const deleteMember = async (id) => {
      if (isOffline) {
          const updatedMembers = members.filter(m => m.id !== id);
          const updatedConnections = connections.filter(c => c.from !== id && c.to !== id);
          setMembers(updatedMembers);
          setConnections(updatedConnections);
          localStorage.setItem('ancestry_members', JSON.stringify(updatedMembers));
          localStorage.setItem('ancestry_conns', JSON.stringify(updatedConnections));
          setSelectedMember(null);
          return;
      }
      try {
        const res = await fetch(`${API_URL}/member/${id}`, { method: 'DELETE' });
        if (res.ok) {
            loadData();
            setSelectedMember(null);
        }
      } catch (err) {
          setIsOffline(true);
      }
  };

  if (view === 'landing') {
    return (
      <div className="min-h-screen bg-stone-900 text-stone-100 font-sans relative overflow-hidden">
         <div className="absolute inset-0 bg-gradient-to-br from-stone-900 via-stone-900 to-stone-800"></div>
         <nav className="relative z-10 flex justify-between items-center px-8 py-6 max-w-7xl mx-auto">
             <div className="flex items-center gap-2 text-amber-500 font-bold text-2xl"><Network /> AncestryNexus</div>
         </nav>
         <main className="relative z-10 flex flex-col items-center justify-center mt-20 text-center px-4">
             <h1 className="text-5xl md:text-7xl font-black mb-6">Your History, Reimagined.</h1>
             <button onClick={handleLogin} className="px-8 py-4 bg-white text-stone-900 rounded-full font-bold text-lg hover:scale-105 transition">Sign in</button>
         </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-stone-50 text-stone-900 font-sans">
      <aside className="w-64 bg-white border-r border-stone-200 flex flex-col flex-shrink-0 z-30">
        <div className="p-6 border-b border-stone-100"><div className="flex items-center gap-2 text-amber-600 font-bold text-xl"><Network /> Ancestry</div></div>
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          <button onClick={() => setView('home')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${view === 'home' ? 'bg-amber-50 text-amber-700' : 'text-stone-600 hover:bg-stone-50'}`}><Users size={18} /> Members</button>
          <button onClick={() => setView('tree-2d')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${view === 'tree-2d' ? 'bg-amber-50 text-amber-700' : 'text-stone-600 hover:bg-stone-50'}`}><Share2 size={18} /> 2D Graph</button>
          <button onClick={() => setView('tree-3d')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${view === 'tree-3d' ? 'bg-amber-50 text-amber-700' : 'text-stone-600 hover:bg-stone-50'}`}><Box size={18} /> 3D View</button>
          <button onClick={() => setView('album')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${view === 'album' ? 'bg-amber-50 text-amber-700' : 'text-stone-600 hover:bg-stone-50'}`}><ImageIcon size={18} /> Album</button>
        </div>
        
        <div className="p-4 border-t border-stone-100">
            {user && (
              <div className="flex items-center gap-3 p-2 rounded-lg bg-stone-50 border border-stone-100">
                  <Avatar name={user.name} gender="male" className="w-8 h-8 text-xs" />
                  <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate">{user.name}</p>
                      <p className="text-[10px] text-stone-500 truncate">{user.email}</p>
                  </div>
                  <button onClick={() => setView('landing')} className="text-stone-400 hover:text-red-500"><LogOut size={16}/></button>
              </div>
            )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        <header className="h-16 bg-white border-b border-stone-200 flex items-center justify-between px-8 flex-shrink-0">
          <h2 className="text-xl font-bold text-stone-800 flex items-center gap-3">
            {view} {isOffline && <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full"><WifiOff size={12} className="inline"/> Offline</span>}
          </h2>
          <button onClick={() => setModalOpen(true)} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition"><Plus size={16} /> Add Member</button>
        </header>

        <div className="flex-1 overflow-auto p-8 bg-stone-50 relative">
          {view === 'home' && (
            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-6">
              {members.map(member => (
                <div key={member.id} onClick={() => setSelectedMember(member)} className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm hover:shadow-md transition cursor-pointer">
                   <div className="flex items-center gap-4">
                      <div className="flex-shrink-0">
                          <Avatar name={member.name} photo={member.photo} gender={member.gender} className="w-12 h-12 text-lg" />
                      </div>
                      <div>
                          <h3 className="font-bold text-stone-800">{member.name}</h3>
                          <p className="text-xs text-stone-500 uppercase font-semibold">{member.role}</p>
                          {member.age && <p className="text-xs text-stone-400">Age: {member.age}</p>}
                      </div>
                   </div>
                </div>
              ))}
            </div>
          )}
          {view === 'tree-2d' && <View2D members={members} connections={connections} />}
          {view === 'tree-3d' && <View3D members={members} connections={connections} />}
          {view === 'album' && (
              <div className="columns-3 gap-4 space-y-4">
                  {members.filter(m => m.photo && m.photo.startsWith('data:image')).map(member => (
                      <div key={member.id} className="break-inside-avoid bg-white p-2 rounded-lg shadow-sm border border-stone-200">
                          <img src={member.photo} alt={member.name} className="w-full rounded-md mb-2"/>
                          <p className="text-center font-bold text-sm text-stone-700 pb-2">{member.name}</p>
                      </div>
                  ))}
              </div>
          )}
        </div>
      </main>

      {/* Add Member Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 flex flex-col max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-lg mb-4">Add Family Member</h3>
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <input type="text" className="w-full border p-2 rounded" placeholder="Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                    <input type="number" className="w-full border p-2 rounded" placeholder="Age" value={formData.age} onChange={e => setFormData({...formData, age: e.target.value})} />
                </div>
                <input type="text" className="w-full border p-2 rounded" placeholder="Role" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} />
                <select className="w-full border p-2 rounded" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})}><option value="male">Male</option><option value="female">Female</option></select>
                
                {/* Relationship Builder */}
                <div className="bg-stone-50 p-3 rounded border border-stone-100">
                    <p className="text-xs font-bold text-stone-500 mb-2">RELATIONSHIPS ({formData.relationships.length}/10)</p>
                    {formData.relationships.map((rel, i) => (
                        <div key={i} className="flex justify-between text-sm mb-1 bg-white p-1 rounded border">
                            <span><span className="font-bold">{members.find(m=>m.id===rel.relatedTo)?.name}</span> is {rel.type}</span>
                            <button onClick={() => removeFromRelList(setFormData, formData.relationships, i)}><Trash2 size={14} className="text-red-500"/></button>
                        </div>
                    ))}
                    <div className="flex gap-2 mt-2">
                        <select className="border rounded text-sm flex-1" value={tempRel.id} onChange={e => setTempRel({...tempRel, id: e.target.value})}>
                            <option value="">Select Member...</option>
                            {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                        <select className="border rounded text-sm flex-1" value={tempRel.type} onChange={e => setTempRel({...tempRel, type: e.target.value})}>
                            <option value="">Type...</option>
                            {RELATIONSHIPS.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                        <button onClick={() => addToRelList((newList) => setFormData(prev => ({...prev, relationships: newList})), formData.relationships)} className="bg-stone-200 p-1 rounded hover:bg-stone-300"><Plus size={16}/></button>
                    </div>
                </div>

                <div className="border p-4 rounded text-center relative hover:bg-stone-50 transition">
                    <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => handleFileRead(e, 'photo')} />
                    <div className="flex flex-col items-center gap-1">
                         <ImageIcon className="text-stone-400"/>
                         <span className="text-sm text-stone-500">{formData.photo ? 'Photo Selected' : 'Upload Photo (Optional)'}</span>
                    </div>
                </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
                <button onClick={() => setModalOpen(false)} className="px-4 py-2 text-stone-500">Cancel</button>
                <button onClick={addMember} className="px-4 py-2 bg-amber-600 text-white rounded">Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar Detail / Edit Mode */}
      {selectedMember && (
          <div className="fixed inset-0 z-40 flex justify-end">
              <div className="absolute inset-0 bg-stone-900/20 backdrop-blur-sm" onClick={() => setSelectedMember(null)}></div>
              <div className="w-96 bg-white h-full relative z-50 shadow-2xl flex flex-col p-6 overflow-y-auto">
                  <div className="flex justify-between items-start mb-6">
                      <h2 className="text-2xl font-bold">{isEditing ? "Edit Member" : "Details"}</h2>
                      <div className="flex gap-2">
                         <button onClick={() => { setIsEditing(!isEditing); if(!isEditing) setEditData(selectedMember); }} className="p-2 bg-stone-100 rounded-full hover:bg-stone-200"><Pencil size={18}/></button>
                         <button onClick={() => setSelectedMember(null)} className="p-2 bg-stone-100 rounded-full hover:bg-stone-200"><X size={18}/></button>
                      </div>
                  </div>

                  {isEditing ? (
                      <div className="space-y-4">
                          <input className="w-full border p-2 rounded" value={editData.name || ''} onChange={e => setEditData({...editData, name: e.target.value})} placeholder="Name" />
                          <div className="flex gap-2">
                             <input className="w-full border p-2 rounded" value={editData.role || ''} onChange={e => setEditData({...editData, role: e.target.value})} placeholder="Role" />
                             <input className="w-24 border p-2 rounded" type="number" value={editData.age || ''} onChange={e => setEditData({...editData, age: e.target.value})} placeholder="Age" />
                          </div>
                          <input className="w-full border p-2 rounded" value={editData.contact || ''} onChange={e => setEditData({...editData, contact: e.target.value})} placeholder="Contact" />
                          <input className="w-full border p-2 rounded" value={editData.address || ''} onChange={e => setEditData({...editData, address: e.target.value})} placeholder="Address" />

                          {/* EDIT RELATIONSHIPS SECTION */}
                          <div className="bg-stone-50 p-3 rounded border border-stone-100">
                            <p className="text-xs font-bold text-stone-500 mb-2">RELATIONSHIPS (EDIT)</p>
                            {editRelationships.map((rel, i) => (
                                <div key={i} className="flex justify-between text-sm mb-1 bg-white p-1 rounded border">
                                    <span><span className="font-bold">{members.find(m=>m.id===rel.relatedTo)?.name}</span> is {rel.type}</span>
                                    <button onClick={() => removeFromRelList(setEditRelationships, editRelationships, i)}><Trash2 size={14} className="text-red-500"/></button>
                                </div>
                            ))}
                            <div className="flex gap-2 mt-2">
                                <select className="border rounded text-sm flex-1" value={tempRel.id} onChange={e => setTempRel({...tempRel, id: e.target.value})}>
                                    <option value="">Select Member...</option>
                                    {members.filter(m => m.id !== selectedMember.id).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                                </select>
                                <select className="border rounded text-sm flex-1" value={tempRel.type} onChange={e => setTempRel({...tempRel, type: e.target.value})}>
                                    <option value="">Type...</option>
                                    {RELATIONSHIPS.map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                                <button onClick={() => addToRelList(setEditRelationships, editRelationships)} className="bg-stone-200 p-1 rounded hover:bg-stone-300"><Plus size={16}/></button>
                            </div>
                          </div>
                          
                          <div className="flex gap-2 mt-2">
                              <div className="border p-3 rounded text-center relative hover:bg-stone-50 transition flex-1">
                                 <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => handleFileRead(e, 'photo', true)} />
                                 <span className="text-xs text-stone-500">Change Photo</span>
                              </div>
                              <div className="border p-3 rounded text-center relative hover:bg-stone-50 transition flex-1">
                                 <input type="file" accept="audio/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => handleFileRead(e, 'audio', true)} />
                                 <span className="text-xs text-stone-500">Change Audio</span>
                              </div>
                          </div>

                          <button onClick={updateMember} className="w-full bg-amber-600 text-white py-2 rounded font-bold">Save Changes</button>
                      </div>
                  ) : (
                      <div className="space-y-4">
                          <div className="h-48 w-full flex justify-center items-center bg-stone-100 rounded-lg overflow-hidden">
                              <Avatar name={selectedMember.name} photo={selectedMember.photo} gender={selectedMember.gender} className="w-32 h-32 text-4xl" />
                          </div>
                          
                          <div>
                              <h3 className="text-3xl font-bold text-stone-800">{selectedMember.name}</h3>
                              <p className="text-stone-500 font-medium">{selectedMember.role}</p>
                              {selectedMember.age && <p className="text-sm text-stone-400 mt-1 flex items-center gap-1"><Calendar size={14}/> Age: {selectedMember.age}</p>}
                          </div>
                          
                          <div className="flex flex-col gap-2 text-sm text-stone-600">
                             <div className="flex items-center gap-2"><Phone size={14}/> {selectedMember.contact || 'N/A'}</div>
                             <div className="flex items-center gap-2"><MapPin size={14}/> {selectedMember.address || 'N/A'}</div>
                          </div>

                          <div className="flex border-b border-stone-200 mt-4">
                              <button onClick={() => setActiveTab('details')} className={`flex-1 py-2 text-sm font-medium border-b-2 ${activeTab === 'details' ? 'border-amber-500 text-amber-600' : 'border-transparent'}`}>Details</button>
                              <button onClick={() => setActiveTab('audio')} className={`flex-1 py-2 text-sm font-medium border-b-2 ${activeTab === 'audio' ? 'border-amber-500 text-amber-600' : 'border-transparent'}`}>Audio</button>
                          </div>

                          {activeTab === 'details' ? (
                              <div className="space-y-2 pt-4">
                                  <h4 className="font-bold text-sm text-stone-400 uppercase">Connections</h4>
                                  {connections.filter(c => c.from === selectedMember.id || c.to === selectedMember.id).map((c, i) => {
                                      const isFrom = c.from === selectedMember.id;
                                      const other = members.find(m => m.id === (isFrom ? c.to : c.from));
                                      return <div key={i} className="bg-stone-50 p-2 rounded text-sm flex gap-2"><Network size={14}/> {isFrom ? c.label : `(Reverse) ${c.label}`} of <b>{other?.name}</b></div>
                                  })}
                                  <button onClick={() => deleteMember(selectedMember.id)} className="w-full border border-red-200 text-red-500 py-2 rounded mt-10 flex items-center justify-center gap-2"><Trash2 size={16}/> Delete Member</button>
                              </div>
                          ) : (
                              <div className="pt-4">
                                  {selectedMember.audio ? (
                                      <audio controls src={selectedMember.audio} className="w-full" />
                                  ) : (
                                      <p className="text-center text-stone-400 text-sm">No audio recorded.</p>
                                  )}
                              </div>
                          )}
                      </div>
                  )}
              </div>
          </div>
      )}
    </div>
  );
}