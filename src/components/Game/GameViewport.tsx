import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Stage, Container, Sprite, Graphics, Text } from '@pixi/react';
import * as PIXI from 'pixi.js';
import { PlayerCharacter, DungeonCell, Point } from '../../types/game';
import { generateDungeon } from '../../game/dungeonGenerator';
import { motion, AnimatePresence } from 'motion/react';
import { Sword, Shield, Zap, Activity, Info, Save, Database, Cloud, Cpu } from 'lucide-react';
import { db, OperationType, handleFirestoreError } from '../../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';

interface Props {
  character: PlayerCharacter;
}

const TILE_SIZE = 64; // Increased for better detail
const VIEWPORT_WIDTH = 800;
const VIEWPORT_HEIGHT = 600;

export default function GameViewport({ character }: Props) {
  const [dungeon, setDungeon] = useState<DungeonCell[][]>([]);
  const [playerPosition, setPlayerPosition] = useState<Point>({ x: 0, y: 0 });
  const [camera, setCamera] = useState<Point>({ x: 0, y: 0 });
  const [combo, setCombo] = useState(0);
  const [logs, setLogs] = useState<string[]>(["SYSTEM: NEURAL LINK STABILIZED.", "OBJECTIVE: TERMINATE ROGUE PROTOCOLS."]);
  const [showStats, setShowStats] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [enemies, setEnemies] = useState<{ pos: Point, hp: number, type: 'virus' | 'firewall' }[]>([]);

  // Generate Dungeon and random enemies
  useEffect(() => {
    const newDungeon = generateDungeon(30, 30, Date.now().toString());
    setDungeon(newDungeon);

    const floorTiles: Point[] = [];
    newDungeon.forEach((row, y) => row.forEach((cell, x) => {
      if (cell.type === 'floor') floorTiles.push({ x, y });
    }));

    if (floorTiles.length > 0) {
      setPlayerPosition(floorTiles[0]);
      
      // Spawn some enemies
      const newEnemies = floorTiles.slice(10, 20).map(pos => ({
        pos,
        hp: 50,
        type: Math.random() > 0.5 ? 'virus' : 'firewall' as any
      }));
      setEnemies(newEnemies);
    }
  }, []);

  const handleSave = async () => {
    if (!character.id) return;
    setIsSaving(true);
    try {
      // In a real app we'd save to characters/{id}
      // For demo, we'll just simulate the cloud sync
      await new Promise(r => setTimeout(r, 1000));
      setLogs(prev => ["DATA LINK: SYNC COMPLETE. PROGRESS SECURED.", ...prev.slice(0, 4)]);
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, 'dummy');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle movement & Combat
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      let dx = 0, dy = 0;
      if (e.key === 'ArrowUp' || e.key === 'w') dy = -1;
      if (e.key === 'ArrowDown' || e.key === 's') dy = 1;
      if (e.key === 'ArrowLeft' || e.key === 'a') dx = -1;
      if (e.key === 'ArrowRight' || e.key === 'd') dx = 1;

      if (dx !== 0 || dy !== 0) {
        const nextX = playerPosition.x + dx;
        const nextY = playerPosition.y + dy;
        
        // Check collision with wall
        if (dungeon[nextY]?.[nextX]?.type !== 'floor') return;

        // Check collision with enemy
        const enemyIdx = enemies.findIndex(en => en.pos.x === nextX && en.pos.y === nextY);
        if (enemyIdx !== -1) {
          const enemy = enemies[enemyIdx];
          const damage = character.stats.atk + (combo * 5);
          const newHp = enemy.hp - damage;
          
          if (newHp <= 0) {
            setEnemies(prev => prev.filter((_, i) => i !== enemyIdx));
            setCombo(prev => prev + 1);
            setLogs(prev => [`TERMINATED: ${enemy.type.toUpperCase()} DELETED [+XP]`, ...prev.slice(0, 4)]);
          } else {
            setEnemies(prev => prev.map((en, i) => i === enemyIdx ? { ...en, hp: newHp } : en));
            setLogs(prev => [`STRIKE: ${damage.toFixed(0)} DAMAGE DEALT TO ${enemy.type.toUpperCase()}`, ...prev.slice(0, 4)]);
          }
          return; // Don't move into enemy, just attack
        }

        setPlayerPosition({ x: nextX, y: nextY });
        if (combo > 0) setCombo(prev => Math.max(0, prev - 0.05));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [playerPosition, dungeon, combo, enemies, character.stats.atk]);

  // Center camera on player
  useEffect(() => {
    setCamera({
      x: -playerPosition.x * TILE_SIZE + VIEWPORT_WIDTH / 2 - TILE_SIZE / 2,
      y: -playerPosition.y * TILE_SIZE + VIEWPORT_HEIGHT / 2 - TILE_SIZE / 2
    });
  }, [playerPosition]);

  const [dayTime, setDayTime] = useState(0); // 0 to 1 cycle

  // Day/Night and Weather cycle
  useEffect(() => {
    const interval = setInterval(() => {
      setDayTime(prev => (prev + 0.005) % 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Enemy Wander AI
  useEffect(() => {
    const wanderInterval = setInterval(() => {
      setEnemies(prev => prev.map(en => {
        if (Math.random() > 0.7) {
          const dx = Math.floor(Math.random() * 3) - 1;
          const dy = Math.floor(Math.random() * 3) - 1;
          const nx = en.pos.x + dx;
          const ny = en.pos.y + dy;
          if (dungeon[ny]?.[nx]?.type === 'floor') {
            return { ...en, pos: { x: nx, y: ny } };
          }
        }
        return en;
      }));
    }, 2000);
    return () => clearInterval(wanderInterval);
  }, [dungeon]);

  const drawWalls = (g: PIXI.Graphics) => {
    g.clear();
    dungeon.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell.type === 'wall') {
          g.beginFill(0x101018); // Solid black-ish
          g.drawRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          // Cyberpunk grid lines
          g.lineStyle(1, 0x3b82f6, 0.15);
          g.drawRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          g.endFill();
        } else {
          // Floor
          g.beginFill(0x050505);
          g.drawRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          g.lineStyle(0.5, 0x1e293b, 0.05);
          g.drawRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          g.endFill();
        }
      });
    });
  };

  const drawWeather = (g: PIXI.Graphics) => {
    g.clear();
    // Night overlay
    const nightIntensity = Math.abs(Math.sin(dayTime * Math.PI));
    g.beginFill(0x000033, nightIntensity * 0.4);
    g.drawRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    g.endFill();

    // Rain simulation (vertical lines)
    g.lineStyle(1, 0x66ccff, 0.3);
    for (let i = 0; i < 20; i++) {
      const rx = (Math.random() * VIEWPORT_WIDTH + Date.now() / 10) % VIEWPORT_WIDTH;
      const ry = (Math.random() * VIEWPORT_HEIGHT + Date.now() / 5) % VIEWPORT_HEIGHT;
      g.moveTo(rx, ry);
      g.lineTo(rx - 2, ry + 15);
    }
  };

  const drawEntities = (g: PIXI.Graphics) => {
    g.clear();
    // Draw Enemies
    enemies.forEach(en => {
      const color = en.type === 'virus' ? 0xff4444 : 0xffaa00;
      g.beginFill(color, 0.4);
      g.lineStyle(2, color, 1);
      g.drawPolygon([
        en.pos.x * TILE_SIZE + TILE_SIZE/2, en.pos.y * TILE_SIZE + 10,
        en.pos.x * TILE_SIZE + 10, en.pos.y * TILE_SIZE + TILE_SIZE - 10,
        en.pos.x * TILE_SIZE + TILE_SIZE - 10, en.pos.y * TILE_SIZE + TILE_SIZE - 10,
      ]);
      g.endFill();

      // HP bar for enemy
      g.lineStyle(0);
      g.beginFill(0x333333);
      g.drawRect(en.pos.x * TILE_SIZE + 10, en.pos.y * TILE_SIZE, TILE_SIZE - 20, 4);
      g.beginFill(color);
      g.drawRect(en.pos.x * TILE_SIZE + 10, en.pos.y * TILE_SIZE, (TILE_SIZE - 20) * (en.hp / 50), 4);
    });
  };

  const drawPlayer = (g: PIXI.Graphics) => {
    g.clear();
    const primary = 0xffffff;
    const secondary = character.classType === 'StreetSamurai' ? 0xffa500 : character.classType === 'NetRunner' ? 0x00d9ff : 0x00ffa2;
    
    // Core
    g.lineStyle(4, primary, 1);
    g.beginFill(secondary, 0.6);
    g.drawRoundedRect(4, 4, TILE_SIZE - 24, TILE_SIZE - 24, 8);
    g.endFill();

    // Pulse effect
    const pulse = Math.sin(Date.now() / 150) * 8;
    g.lineStyle(2, secondary, 0.3);
    g.drawCircle((TILE_SIZE - 24) / 2 + 4, (TILE_SIZE - 24) / 2 + 4, (TILE_SIZE / 2) + pulse);
  };

  return (
    <div className="flex h-full bg-[#030303] flex-col md:flex-row border-4 border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,1)]">
      <div className="flex-1 relative overflow-hidden bg-black">
        <Stage width={VIEWPORT_WIDTH} height={VIEWPORT_HEIGHT} options={{ backgroundColor: 0x000000, antialias: true }}>
          <Container x={camera.x} y={camera.y}>
            <Graphics draw={drawWalls as any} />
            <Graphics draw={drawEntities as any} />
            <Container x={playerPosition.x * TILE_SIZE + 8} y={playerPosition.y * TILE_SIZE + 8}>
               <Graphics draw={drawPlayer as any} />
            </Container>
          </Container>
          {/* Weather and time overlay (not translated by camera) */}
          <Graphics draw={drawWeather as any} />
        </Stage>

        {/* HUD Elements */}
        <div className="absolute inset-0 pointer-events-none p-6">
           <div className="flex justify-between items-start">
             <div className="space-y-4">
                <div className="flex items-center gap-3">
                   <div className="w-64 h-4 bg-zinc-900 border-2 border-zinc-700 skew-x-[-15deg] overflow-hidden">
                      <motion.div 
                        className="h-full bg-gradient-to-r from-red-600 to-orange-400"
                        animate={{ width: `${(character.stats.hp / character.stats.maxHp) * 100}%` }}
                      />
                   </div>
                </div>
                <div className="flex items-center gap-3">
                   <div className="w-48 h-3 bg-zinc-900 border-2 border-zinc-700 skew-x-[-15deg] overflow-hidden">
                      <motion.div 
                        className="h-full bg-gradient-to-r from-blue-600 to-cyan-400"
                        animate={{ width: `${(character.stats.mp / character.stats.maxMp) * 100}%` }}
                      />
                   </div>
                </div>
             </div>

             <div className="text-right">
                <div className="text-4xl font-black italic text-zinc-700 uppercase tracking-tighter mb-1 leading-none select-none">
                   Floor 01
                </div>
                <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Procedural Sector Gen-A</div>
             </div>
           </div>

           {/* Central Crosshair */}
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-10">
              <div className="w-16 h-16 border border-blue-500 rounded-full" />
              <div className="absolute top-1/2 left-0 w-full h-[1px] bg-blue-500" />
              <div className="absolute top-0 left-1/2 w-[1px] h-full bg-blue-500" />
           </div>

           {/* Logs Overlay */}
           <div className="absolute bottom-6 left-6 max-w-xs">
              {logs.map((log, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1 - i * 0.2, scale: 1 }}
                  className="bg-black/40 backdrop-blur-sm border-l-2 border-blue-500 px-3 py-1 mb-1 text-[10px] font-mono uppercase tracking-tighter"
                >
                  <span className="text-blue-400 mr-2">»</span>
                  {log}
                </motion.div>
              ))}
           </div>

           {/* Combo Display */}
           <AnimatePresence>
             {combo > 0 && (
               <motion.div 
                 initial={{ x: 50, opacity: 0 }}
                 animate={{ x: 0, opacity: 1 }}
                 exit={{ x: 50, opacity: 0 }}
                 className="absolute top-1/2 right-6 -translate-y-1/2 text-right"
               >
                 <div className="text-8xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-t from-blue-600 to-blue-200 drop-shadow-[0_0_20px_rgba(59,130,246,0.4)]">
                   x{combo.toFixed(1)}
                 </div>
                 <div className="mt-[-10px] pr-2">
                    <span className="bg-blue-600 text-white text-[10px] font-black italic uppercase px-3 py-1 skew-x-[-15deg] inline-block">Sync Overload</span>
                 </div>
               </motion.div>
             )}
           </AnimatePresence>
        </div>
      </div>

      {/* Control Panel */}
      <div className="w-full md:w-96 bg-zinc-950 p-8 flex flex-col gap-6 relative overflow-hidden">
        {/* Animated Background Mesh */}
        <div className="absolute inset-0 opacity-5 pointer-events-none">
           <svg width="100%" height="100%">
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                 <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1"/>
              </pattern>
              <rect width="100%" height="100%" fill="url(#grid)" />
           </svg>
        </div>

        <div className="relative">
           <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-12 bg-blue-600 flex items-center justify-center skew-x-[-10deg] shadow-[0_0_20px_rgba(37,99,235,0.4)]">
                 <Cpu className="text-white" />
              </div>
              <div>
                 <div className="text-xs font-black uppercase text-blue-500 tracking-widest mb-1 italic">Neuro-Link</div>
                 <div className="text-2xl font-black uppercase italic tracking-tighter leading-none">
                    {character.classType.replace(/([A-Z])/g, ' $1')}
                 </div>
              </div>
           </div>

           <div className="grid grid-cols-3 gap-2 mb-8">
              {[
                { label: 'STATUS', active: showStats, onClick: () => setShowStats(!showStats) },
                { label: 'SKILLS', active: false, disabled: true },
                { label: 'INVEN', active: false, disabled: true },
              ].map((btn) => (
                <button
                  key={btn.label}
                  onClick={btn.onClick}
                  disabled={btn.disabled}
                  className={`py-3 text-[10px] font-black italic tracking-widest border-2 transition-all ${
                    btn.active ? 'bg-blue-600 border-blue-400 text-white' : 
                    btn.disabled ? 'bg-zinc-900 border-zinc-800 text-zinc-700 cursor-not-allowed' : 
                    'bg-zinc-900 border-zinc-800 text-zinc-500 hover:border-zinc-500'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
           </div>

           <div className="space-y-4">
              <AnimatePresence>
                {showStats && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="space-y-2">
                     {[
                       { icon: Sword, label: 'Harmonic Oscillation', value: character.stats.atk, unit: 'atk' },
                       { icon: Shield, label: 'Kinetic Dissipation', value: character.stats.def, unit: 'def' },
                       { icon: Zap, label: 'Synaptic Response', value: character.stats.spd, unit: 'reflex' },
                     ].map((stat, i) => (
                       <div key={i} className="flex items-center justify-between bg-zinc-900/50 p-4 border-l-4 border-blue-500 group hover:bg-blue-900/10 transition-colors">
                          <div className="flex items-center gap-3">
                             <stat.icon size={16} className="text-blue-500" />
                             <div>
                                <div className="text-[9px] font-black text-zinc-600 uppercase tracking-widest leading-none mb-1">{stat.label}</div>
                                <div className="text-xs font-mono text-zinc-400 capitalize">{stat.unit}</div>
                             </div>
                          </div>
                          <div className="text-xl font-black italic font-mono text-white tracking-widest">{stat.value}</div>
                       </div>
                     ))}
                  </motion.div>
                )}
              </AnimatePresence>
           </div>
        </div>

        <div className="mt-auto relative z-10">
           <button 
             onClick={handleSave}
             disabled={isSaving}
             className="w-full py-5 bg-white text-zinc-950 font-black italic uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-blue-500 hover:text-white transition-all disabled:opacity-50 group skew-x-[-5deg]"
           >
              {isSaving ? (
                <>
                  <Database className="animate-spin text-blue-500" /> SYNCING...
                </>
              ) : (
                <>
                  <Cloud className="group-hover:animate-bounce" /> Sync Progress
                </>
              )}
           </button>
           <div className="mt-4 flex items-center gap-2 text-[10px] font-mono text-zinc-600 uppercase tracking-tighter">
              <Save size={12} />
              <span>Auto-save active | Latency: 22ms</span>
           </div>
        </div>
      </div>
    </div>
  );
}
