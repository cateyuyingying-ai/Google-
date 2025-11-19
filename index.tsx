import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { GoogleGenAI } from "@google/genai";

// --- Game Data & Config ---

interface Quality {
  id: number;
  name: string;
  color: string; // Tailwind text color class or hex
  bg: string; // Tailwind bg
  border: string; // Tailwind border
  multiplier: number;
  effectClass?: string;
}

const QUALITIES: Quality[] = [
  { id: 1, name: "Broken", color: "text-gray-400", bg: "bg-gray-900", border: "border-gray-700", multiplier: 0.1 },
  { id: 2, name: "Common", color: "text-white", bg: "bg-slate-800", border: "border-slate-600", multiplier: 0.5 },
  { id: 3, name: "Uncommon", color: "text-green-400", bg: "bg-green-900/30", border: "border-green-700", multiplier: 1.2 },
  { id: 4, name: "Rare", color: "text-blue-400", bg: "bg-blue-900/30", border: "border-blue-600", multiplier: 3.0 },
  { id: 5, name: "Epic", color: "text-purple-300", bg: "bg-purple-900/40", border: "border-purple-500", multiplier: 8.0, effectClass: "effect-epic" },
  { id: 6, name: "Legendary", color: "text-yellow-300", bg: "bg-yellow-900/40", border: "border-yellow-500", multiplier: 25.0, effectClass: "effect-legendary" },
  { id: 7, name: "Mythic", color: "text-red-500", bg: "bg-red-900/50", border: "border-red-500", multiplier: 100.0, effectClass: "effect-mythic" },
];

interface ContainerType {
  id: number;
  name: string;
  price: number;
  exposure: string; // Display text
  exposureLevel: number; // 1-10, affects volatility
  baseTimeSec: number;
}

const CONTAINER_NAMES = [
  "Cardboard Box", "Trash Bag", "Old Backpack", "Rusty Locker", "Office Drawer",
  "Wooden Crate", "Luggage Case", "Filing Cabinet", "Car Trunk", "Toolbox",
  "Iron Safe", "Gun Case", "Server Rack", "Antique Chest", "Smuggler's Cache",
  "Bank Vault", "Cryo Pod", "Royal Sarcophagus", "Time Capsule", "Alien Artifact"
];

// Generate 20 containers with increasing stats
const CONTAINERS: ContainerType[] = CONTAINER_NAMES.map((name, index) => {
  const tier = index + 1;
  // Exponential-ish price growth
  const price = Math.floor(10 * Math.pow(1.35, index));
  // Time grows with price, capped at ~15 seconds for gameplay flow
  const baseTimeSec = 1 + (index * 0.6); 
  
  return {
    id: index,
    name,
    price,
    exposure: tier > 15 ? "EXTREME" : tier > 10 ? "High" : tier > 5 ? "Medium" : "Low",
    exposureLevel: Math.ceil(tier / 2),
    baseTimeSec
  };
});

interface Item {
  id: string;
  name: string;
  quality: Quality;
  value: number;
}

const ITEM_NAMES = [
  "Scrap Metal", "Old Shoe", "Broken Watch", "Copper Wire", "Battery",
  "Silver Spoon", "Gold Tooth", "Smartphone", "Laptop", "Jade Ring",
  "Diamond Earring", "Ancient Coin", "Tactical Gear", "Gold Bar", "Prototype Chip",
  "Alien Relic", "Quantum Core", "Dragon Scale", "Soul Gem", "Void Essence"
];

// --- Helper Functions ---

const getRandomItemName = () => ITEM_NAMES[Math.floor(Math.random() * ITEM_NAMES.length)];

const generateLoot = (container: ContainerType): Item[] => {
  const count = Math.floor(Math.random() * 3) + 1; // 1 to 3 items
  const items: Item[] = [];

  for (let i = 0; i < count; i++) {
    // Base luck roll (0-1)
    // Higher container price/exposure slightly shifts the curve towards better loot
    const luckRoll = Math.random() * 100 + (container.exposureLevel * 2);
    
    let qualityIndex = 0;
    if (luckRoll > 99.5) qualityIndex = 6; // Mythic
    else if (luckRoll > 95) qualityIndex = 5; // Legendary
    else if (luckRoll > 85) qualityIndex = 4; // Epic
    else if (luckRoll > 70) qualityIndex = 3; // Rare
    else if (luckRoll > 50) qualityIndex = 2; // Uncommon
    else if (luckRoll > 25) qualityIndex = 1; // Common
    else qualityIndex = 0; // Broken

    const quality = QUALITIES[qualityIndex];
    
    // Value calculation: Base container price * Quality Multiplier * Variance
    const variance = 0.8 + (Math.random() * 0.4); // +/- 20% variance
    // We divide by average item count (2) so player profits on average if they get decent rolls
    const baseValue = (container.price / 1.5) * quality.multiplier * variance;
    
    items.push({
      id: Math.random().toString(36).substr(2, 9),
      name: getRandomItemName(),
      quality,
      value: Math.max(1, Math.floor(baseValue))
    });
  }
  return items;
};

// --- Components ---

interface ContainerCardProps { 
  container: ContainerType;
  canAfford: boolean; 
  onSearch: (c: ContainerType) => void;
  disabled: boolean;
}

const ContainerCard: React.FC<ContainerCardProps> = ({ 
  container, 
  canAfford, 
  onSearch, 
  disabled 
}) => {
  return (
    <button
      onClick={() => onSearch(container)}
      disabled={disabled || !canAfford}
      className={`
        relative flex flex-col p-4 rounded-xl border-2 transition-all duration-200 group
        ${disabled 
          ? 'opacity-50 cursor-not-allowed border-slate-800 bg-slate-900' 
          : canAfford 
            ? 'bg-slate-800 border-slate-700 hover:border-yellow-500 hover:shadow-lg hover:shadow-yellow-500/20 hover:-translate-y-1 cursor-pointer' 
            : 'bg-slate-900 border-red-900/50 opacity-70 cursor-not-allowed'
        }
      `}
    >
      <div className="flex justify-between items-start w-full mb-2">
        <h3 className={`font-bold text-lg text-left leading-tight ${canAfford ? 'text-slate-200 group-hover:text-white' : 'text-slate-500'}`}>
          {container.name}
        </h3>
        <span className="text-xs font-mono text-slate-500 bg-slate-950 px-1.5 py-0.5 rounded">
           Lvl {container.id + 1}
        </span>
      </div>
      
      <div className="space-y-1 mt-auto w-full">
        <div className="flex justify-between items-center text-sm">
          <span className="text-slate-400">Price</span>
          <span className={`font-mono font-bold ${canAfford ? 'text-yellow-400' : 'text-red-500'}`}>
            ${container.price.toLocaleString()}
          </span>
        </div>
        
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400">Time</span>
          <span className="text-slate-300">{container.baseTimeSec.toFixed(1)}s</span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400">Exposure</span>
          <span className={`font-bold ${
            container.exposure === 'EXTREME' ? 'text-red-500' :
            container.exposure === 'High' ? 'text-orange-400' :
            container.exposure === 'Medium' ? 'text-yellow-400' : 'text-blue-300'
          }`}>
            {container.exposure}
          </span>
        </div>
      </div>
    </button>
  );
};

interface LootItemProps {
  item: Item;
}

const LootItem: React.FC<LootItemProps> = ({ item }) => {
  return (
    <div className={`
      relative flex items-center gap-4 p-3 rounded-lg border shadow-sm overflow-hidden
      ${item.quality.bg} ${item.quality.border} ${item.quality.effectClass || ''}
    `}>
      {/* Shiny effect overlay for high tiers */}
      {item.quality.id >= 6 && (
         <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent w-1/2 skew-x-12 translate-x-[-200%] animate-[shine-gold_2s_infinite]" />
      )}

      <div className={`
        w-12 h-12 rounded-full flex items-center justify-center text-xl shadow-inner
        ${item.quality.id >= 5 ? 'bg-black/40' : 'bg-black/20'}
      `}>
        {/* Simple icon based on first letter */}
        {item.name[0]}
      </div>
      
      <div className="flex-1 z-10">
        <div className={`font-bold text-lg ${item.quality.color} drop-shadow-md`}>
          {item.name}
        </div>
        <div className="text-xs uppercase tracking-wider opacity-80 font-semibold">
          {item.quality.name}
        </div>
      </div>
      
      <div className="text-right z-10">
        <div className="text-xs text-slate-300 mb-0.5">Value</div>
        <div className="font-mono text-xl font-bold text-white drop-shadow-md">
          ${item.value.toLocaleString()}
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const [money, setMoney] = useState(500);
  const [isSearching, setIsSearching] = useState(false);
  const [activeContainer, setActiveContainer] = useState<ContainerType | null>(null);
  const [progress, setProgress] = useState(0);
  const [loot, setLoot] = useState<Item[] | null>(null);

  // Search Loop
  useEffect(() => {
    if (!isSearching || !activeContainer) return;

    const startTime = Date.now();
    const durationMs = activeContainer.baseTimeSec * 1000;
    
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      
      setProgress(pct);

      if (elapsed >= durationMs) {
        clearInterval(interval);
        finishSearch(activeContainer);
      }
    }, 50); // 20fps update

    return () => clearInterval(interval);
  }, [isSearching, activeContainer]);

  const startSearch = (container: ContainerType) => {
    if (money < container.price) return;
    
    setMoney(prev => prev - container.price);
    setActiveContainer(container);
    setProgress(0);
    setIsSearching(true);
    setLoot(null);
  };

  const finishSearch = (container: ContainerType) => {
    setIsSearching(false);
    const items = generateLoot(container);
    setLoot(items);
  };

  const sellLoot = () => {
    if (!loot) return;
    const totalValue = loot.reduce((acc, item) => acc + item.value, 0);
    setMoney(prev => prev + totalValue);
    setLoot(null);
    setActiveContainer(null);
    setProgress(0);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-yellow-500/30">
      
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-30 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <h1 className="text-2xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-yellow-400 to-orange-500">
            Google摸金
          </h1>
          <div className="flex items-center gap-3 bg-slate-950 px-4 py-2 rounded-full border border-slate-700 shadow-inner">
            <span className="text-xs text-slate-400 uppercase tracking-widest">Balance</span>
            <span className="text-xl font-mono font-bold text-green-400">
              ${money.toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-24 pb-12 px-4 max-w-6xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-400">Available Targets</h2>
          <div className="text-xs text-slate-500">Risk increases with reward</div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {CONTAINERS.map(container => (
            <ContainerCard
              key={container.id}
              container={container}
              canAfford={money >= container.price}
              disabled={isSearching || !!loot}
              onSearch={startSearch}
            />
          ))}
        </div>
      </main>

      {/* Searching Modal Overlay */}
      {isSearching && activeContainer && (
        <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 rounded-2xl border border-slate-700 p-8 shadow-2xl flex flex-col items-center">
            <div className="mb-6 text-center">
              <h3 className="text-xl text-slate-300 mb-1">Searching...</h3>
              <div className="text-2xl font-bold text-white">{activeContainer.name}</div>
            </div>
            
            <div className="w-full h-4 bg-slate-950 rounded-full overflow-hidden border border-slate-800 relative">
              <div 
                className="h-full bg-gradient-to-r from-yellow-600 to-yellow-400 progress-bar-striped animate-[scanline_1s_linear_infinite]"
                style={{ width: `${progress}%`, transition: 'width 0.1s linear' }}
              />
            </div>
            
            <div className="mt-4 font-mono text-yellow-500">{Math.round(progress)}%</div>
          </div>
        </div>
      )}

      {/* Loot Result Modal Overlay */}
      {loot && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="p-6 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-white">Search Complete</h2>
              <div className="text-sm text-slate-400">
                Found {loot.length} item{loot.length > 1 ? 's' : ''}
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {loot.map((item) => (
                <LootItem key={item.id} item={item} />
              ))}
            </div>

            <div className="p-6 bg-slate-950 border-t border-slate-800">
              <button
                onClick={sellLoot}
                className="w-full py-4 bg-yellow-600 hover:bg-yellow-500 text-black font-bold text-xl uppercase tracking-wider rounded-xl transition-all hover:shadow-[0_0_20px_rgba(234,179,8,0.4)] active:scale-[0.98] flex justify-between px-8"
              >
                <span>Sell All</span>
                <span>+${loot.reduce((a, b) => a + b.value, 0).toLocaleString()}</span>
              </button>
            </div>
            
          </div>
        </div>
      )}
    </div>
  );
};

const root = createRoot(document.getElementById("root")!);
root.render(<App />);