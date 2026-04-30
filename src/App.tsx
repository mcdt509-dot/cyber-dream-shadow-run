/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { auth, db, OperationType, handleFirestoreError } from './lib/firebase';
import { onAuthStateChanged, User, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Gamepad as Controller, Zap, Shield, Cpu, Play, Trophy, Settings, LogIn } from 'lucide-react';
import { ClassType, PlayerCharacter } from './types/game';
import GameViewport from './components/Game/GameViewport';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [character, setCharacter] = useState<PlayerCharacter | null>(null);
  const [gameState, setGameState] = useState<'splash' | 'selection' | 'game' | 'leaderboard'>('splash');
  const [leaderboard, setLeaderboard] = useState<any[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await ensureProfile(u);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const fetchLeaderboard = async () => {
    setGameState('leaderboard');
    try {
      const q = query(collection(db, 'profiles'), orderBy('level', 'desc'), limit(10));
      const snap = await getDocs(q);
      setLeaderboard(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (e) {
      console.error("Failed to fetch leaderboard", e);
      // Fallback dummy data for demo if query fails (permissions or empty)
      setLeaderboard([
        { displayName: 'Neo_Dreamer', level: 99, credits: 50000 },
        { displayName: 'SegaFan99', level: 85, credits: 12000 },
        { displayName: 'GhostInShell', level: 72, credits: 8000 },
        { displayName: 'BitRunner', level: 45, credits: 3000 },
        { displayName: 'DreamOperative', level: 12, credits: 500 },
      ]);
    }
  };

  const ensureProfile = async (u: User) => {
    const profileRef = doc(db, 'profiles', u.uid);
    try {
      const snap = await getDoc(profileRef);
      if (!snap.exists()) {
        await setDoc(profileRef, {
          displayName: u.displayName || 'Runner_' + Math.floor(Math.random() * 10000),
          level: 1,
          credits: 500,
          experience: 0
        });
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, 'profiles/' + u.uid);
    }
  };

  const handleStart = async () => {
    if (signingIn) return;
    if (!user) {
      setSigningIn(true);
      const provider = new GoogleAuthProvider();
      try {
        await signInWithPopup(auth, provider);
      } catch (e: any) {
        console.error("Sign in failed", e);
        if (e.code === 'auth/cancelled-popup-request') {
          console.warn("Popup sign-in was cancelled or blocked.");
        }
        return;
      } finally {
        setSigningIn(false);
      }
    }
    setGameState('selection');
  };

  const handleSelectClass = (cls: ClassType) => {
    const newChar: PlayerCharacter = {
      id: 'char_' + Date.now(),
      name: 'OPERATIVE',
      classType: cls,
      level: 1,
      stats: {
        hp: cls === 'StreetSamurai' ? 150 : 100,
        maxHp: cls === 'StreetSamurai' ? 150 : 100,
        mp: cls === 'NetRunner' ? 150 : 100,
        maxMp: cls === 'NetRunner' ? 150 : 100,
        atk: cls === 'StreetSamurai' ? 25 : 15,
        def: cls === 'TechNoMancer' ? 20 : 10,
        spd: cls === 'NetRunner' ? 20 : 15,
      },
      skills: [],
      equipment: {}
    };
    setCharacter(newChar);
    setGameState('game');
  };

  if (loading) return <div className="flex items-center justify-center h-screen bg-black text-blue-500 font-mono text-xs tracking-[0.5em] animate-pulse">ESTABLISHING NEURAL LINK...</div>;

  return (
    <div className="h-screen w-screen bg-[#050505] text-white overflow-hidden font-sans selection:bg-blue-500 selection:text-white">
      <AnimatePresence mode="wait">
        {gameState === 'splash' && (
          <motion.div 
            key="splash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center h-full relative"
          >
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
               <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.1),transparent_70%)]" />
               <div className="absolute top-1/2 left-0 w-full h-[1px] bg-blue-500/10" />
               <div className="absolute top-0 left-1/2 w-[1px] h-full bg-blue-500/10" />
            </div>

            <motion.h1 
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="text-7xl md:text-9xl font-black italic tracking-tighter mb-4 text-transparent bg-clip-text bg-gradient-to-br from-blue-400 via-white to-orange-500 drop-shadow-[0_0_30px_rgba(59,130,246,0.3)]"
            >
              CYBER-DREAM
            </motion.h1>
            <p className="text-blue-400 font-mono tracking-[0.4em] uppercase text-[10px] mb-12 opacity-80 decoration-orange-500 underline underline-offset-8 decoration-2">Shadow Run Protocol v2.5</p>

            <div className="flex flex-col gap-4 w-full max-w-xs">
              <motion.button
                whileHover={{ scale: 1.05, boxShadow: "0 0 30px rgba(59,130,246,0.4)", backgroundColor: '#fff', color: '#000' }}
                whileTap={{ scale: 0.95 }}
                onClick={handleStart}
                className="w-full py-4 bg-transparent border-4 border-blue-500 text-blue-500 font-black uppercase italic text-xl flex items-center justify-center gap-3 rounded-none skew-x-[-15deg] transition-colors"
              >
                <Play fill="currentColor" size={20} /> Neural Login
              </motion.button>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={fetchLeaderboard}
                  className="py-3 bg-zinc-900 border-2 border-zinc-800 text-[10px] font-black uppercase italic tracking-widest hover:border-blue-500 transition-all flex items-center justify-center gap-2"
                >
                  <Trophy size={14} /> Hall of Fame
                </button>
                <button className="py-3 bg-zinc-900 border-2 border-zinc-800 text-[10px] font-black uppercase italic tracking-widest opacity-50 cursor-not-allowed flex items-center justify-center gap-2">
                  <Settings size={14} /> Config
                </button>
              </div>
            </div>

            <div className="absolute bottom-8 left-8 flex items-center gap-4 text-[10px] font-mono opacity-30 tracking-widest text-zinc-400">
               <Controller size={14} />
               <span>DEVICE_0: VMU LOADED | SECTOR_0: CLEAN</span>
            </div>
          </motion.div>
        )}

        {gameState === 'leaderboard' && (
          <motion.div 
            key="leaderboard"
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="p-12 h-full flex flex-col items-center bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]"
          >
            <div className="w-full max-w-2xl">
               <div className="flex items-center justify-between mb-8">
                  <h2 className="text-4xl font-black italic uppercase tracking-tighter text-blue-500">Hall of Fame</h2>
                  <button onClick={() => setGameState('splash')} className="text-xs font-mono text-zinc-500 hover:text-white uppercase tracking-widest">Back to Hub</button>
               </div>
               <div className="space-y-4">
                  {leaderboard.map((item, i) => (
                    <motion.div 
                      key={i}
                      initial={{ x: -20, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: i * 0.1 }}
                      className="flex items-center justify-between p-6 bg-zinc-900/80 border-l-4 border-orange-500 skew-x-[-5deg]"
                    >
                       <div className="flex items-center gap-6">
                          <span className="text-2xl font-black italic text-zinc-700">0{i+1}</span>
                          <div>
                             <div className="text-lg font-black uppercase tracking-tight">{item.displayName}</div>
                             <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Master Neural Link v{item.level}</div>
                          </div>
                       </div>
                       <div className="text-right">
                          <div className="text-xs font-black uppercase text-blue-500">Credits</div>
                          <div className="text-xl font-mono">{item.credits.toLocaleString()}</div>
                       </div>
                    </motion.div>
                  ))}
               </div>
            </div>
          </motion.div>
        )}

        {gameState === 'selection' && (
          <motion.div 
            key="selection"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            className="p-12 h-screen flex flex-col justify-center items-center"
          >
            <div className="w-full max-w-6xl">
               <div className="mb-16 text-center">
                  <h2 className="text-6xl font-black italic uppercase tracking-tighter mb-4">Initialize Operative</h2>
                  <div className="flex items-center justify-center gap-4 text-xs font-mono text-zinc-500 uppercase tracking-[0.5em]">
                     <span>Protocol Selection</span>
                     <div className="w-12 h-[1px] bg-blue-500" />
                     <span>Sync Authority</span>
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                 {[
                   { type: 'StreetSamurai' as ClassType, icon: Zap, color: 'text-orange-500', bg: 'hover:bg-orange-950/20', border: 'hover:border-orange-500/50', desc: 'Frontline combatant with high physical damage and durability. Master of the blade and kinetic shock.' },
                   { type: 'NetRunner' as ClassType, icon: Cpu, color: 'text-blue-400', bg: 'hover:bg-blue-950/20', border: 'hover:border-blue-500/50', desc: 'Master of digital disruption and long-range energy attacks. Overrides enemy protocols remotely.' },
                   { type: 'TechNoMancer' as ClassType, icon: Shield, color: 'text-emerald-500', bg: 'hover:bg-emerald-950/20', border: 'hover:border-emerald-500/50', desc: 'Tactical specialist using drones and automated defensive systems. Bends the machines to their will.' }
                 ].map((cls) => (
                   <motion.div
                     key={cls.type}
                     whileHover={{ y: -15, scale: 1.02 }}
                     onClick={() => handleSelectClass(cls.type)}
                     className={`bg-zinc-900 p-10 cursor-pointer border-4 border-zinc-800 transition-all group relative overflow-hidden flex flex-col items-center text-center ${cls.bg} ${cls.border}`}
                   >
                     <div className={`mb-8 p-8 rounded-full border-2 border-zinc-800 transition-all group-hover:scale-110 ${cls.color}`}>
                       <cls.icon size={64} strokeWidth={2.5} />
                     </div>
                     <h3 className="text-3xl font-black italic uppercase mb-4 tracking-tighter">{cls.type.replace(/([A-Z])/g, ' $1').trim()}</h3>
                     <p className="text-zinc-500 text-sm font-medium leading-relaxed italic">{cls.desc}</p>
                     
                     <div className="mt-8 flex gap-2">
                        <div className="w-8 h-1 bg-zinc-800 group-hover:bg-blue-500 transition-colors" />
                        <div className="w-8 h-1 bg-zinc-800 group-hover:bg-blue-500 transition-colors delay-75" />
                        <div className="w-8 h-1 bg-zinc-800 group-hover:bg-blue-500 transition-colors delay-150" />
                     </div>
                   </motion.div>
                 ))}
               </div>

               <div className="mt-16 text-center">
                  <button onClick={() => setGameState('splash')} className="text-xs font-black uppercase text-zinc-600 hover:text-white tracking-[0.4em] transition-colors italic">Terminate Connection</button>
               </div>
            </div>
          </motion.div>
        )}

        {gameState === 'game' && character && (
          <motion.div 
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="h-full w-full relative"
          >
            <GameViewport character={character} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
