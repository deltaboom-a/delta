import React, { useState } from 'react';
import { X, Hammer, Package, Archive } from 'lucide-react';
import { BLOCK_DEFS, getAllPlaceableBlocks, TOOL_DEFS } from '../game/blocks';
import {
  CRAFTING_RECIPES,
  addItemToInventory,
  canCraftRecipe,
  craftRecipe,
  createBlockSlot,
  createToolSlot,
} from '../game/crafting';
import { BlockId, GameMode, InventorySlot } from '../game/types';
import { BlockIcon } from './BlockIcon';

interface InventoryModalProps {
  mode: GameMode;
  inventory: InventorySlot[];
  selectedHotbar: number;
  chestSlots: InventorySlot[] | null;
  chestCoordLabel: string | null;
  theme: string;
  initialTab?: 'blocks' | 'crafting' | 'chest';
  onUpdateInventory: (next: InventorySlot[], selectIdx?: number) => void;
  onUpdateChest?: (nextChest: InventorySlot[], nextInv: InventorySlot[]) => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  mode,
  inventory,
  selectedHotbar,
  chestSlots,
  chestCoordLabel,
  theme,
  initialTab = 'blocks',
  onUpdateInventory,
  onUpdateChest,
  onClose,
}) => {
  const [tab, setTab] = useState<'blocks' | 'crafting' | 'chest'>(
    chestSlots ? 'chest' : initialTab,
  );
  const [category, setCategory] = useState<string>('all');

  const allBlocks = getAllPlaceableBlocks();
  const filteredBlocks =
    category === 'all' ? allBlocks : allBlocks.filter((b) => b.category === category);

  const handleEquipSlot = (idx: number) => {
    if (idx < 7) {
      onUpdateInventory(inventory, idx);
      onClose();
      return;
    }
    const next = [...inventory];
    const picked = next[idx];
    next[idx] = next[selectedHotbar];
    next[selectedHotbar] = picked;
    onUpdateInventory(next.filter(Boolean), selectedHotbar);
    onClose();
  };

  const handleCreativeTake = (blockId: BlockId) => {
    const next = addItemToInventory(inventory, createBlockSlot(blockId, 64));
    const idx = next.findIndex((s) => s.blockId === blockId);
    onUpdateInventory(next, idx >= 0 && idx < 7 ? idx : selectedHotbar);
  };

  const handleCreativeTakeTool = (toolId: string) => {
    const next = addItemToInventory(inventory, createToolSlot(toolId));
    onUpdateInventory(next, selectedHotbar);
  };

  const handleCraft = (recipeId: string) => {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    const next = craftRecipe(inventory, recipe);
    if (next) {
      onUpdateInventory(next);
    }
  };

  const handleTakeFromChest = (cIdx: number) => {
    if (!chestSlots || !onUpdateChest) return;
    const item = chestSlots[cIdx];
    if (!item) return;
    const nextChest = chestSlots.filter((_, i) => i !== cIdx);
    const nextInv = addItemToInventory(inventory, item);
    onUpdateChest(nextChest, nextInv);
  };

  const handleStoreInChest = (iIdx: number) => {
    if (!chestSlots || !onUpdateChest) return;
    const item = inventory[iIdx];
    if (!item) return;
    const nextInv = inventory.filter((_, i) => i !== iIdx);
    const nextChest = addItemToInventory(chestSlots, item, 18);
    onUpdateChest(nextChest, nextInv);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="voxel-panel w-full max-w-3xl max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/70">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-white">
              {tab === 'chest' ? `Storage Chest ${chestCoordLabel ?? ''}` : 'Inventory & Crafting'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inventory"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-800 bg-slate-900/60">
          <button
            type="button"
            onClick={() => setTab('blocks')}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'blocks' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Bag &amp; Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('crafting')}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'crafting' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
          >
            <Hammer className="w-4 h-4" />
            <span>Crafting Table</span>
          </button>
          {chestSlots && (
            <button
              type="button"
              onClick={() => setTab('chest')}
              className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'chest' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
              }`}
            >
              <Archive className="w-4 h-4" />
              <span>Chest Storage</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto voxel-scroll p-4 space-y-5">
          {tab === 'blocks' && (
            <>
              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2">
                  Your Backpack (tap slot to equip into active hotbar)
                </h3>
                <div className="grid grid-cols-5 sm:grid-cols-9 gap-2">
                  {inventory.map((slot, idx) => (
                    <button
                      key={`${slot.itemId}-${idx}`}
                      type="button"
                      onClick={() => handleEquipSlot(idx)}
                      className={`relative p-2 border-2 flex flex-col items-center justify-center gap-1 min-h-[60px] cursor-pointer ${
                        idx === selectedHotbar
                          ? 'border-amber-400 bg-slate-700/80'
                          : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                      }`}
                    >
                      <BlockIcon slot={slot} theme={theme} size={26} />
                      <span className="text-[10px] text-slate-200 truncate w-full text-center">
                        {slot.label}
                      </span>
                      {!slot.toolKind && (
                        <span className="absolute top-0.5 right-1 font-mono-num text-[10px] font-bold text-amber-300">
                          {slot.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'creative' && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-xs font-semibold text-amber-400">
                      Creative Block &amp; Tool Catalog
                    </h3>
                    <div className="flex flex-wrap gap-1">
                      {['all', 'building', 'nature', 'ores', 'redstone', 'utility'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCategory(c)}
                          className={`px-2.5 py-1 text-[11px] capitalize cursor-pointer ${
                            category === c
                              ? 'bg-amber-500 text-slate-950 font-bold'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {filteredBlocks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleCreativeTake(b.id)}
                        className="p-2 border border-slate-700 bg-slate-900 hover:border-amber-400 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <BlockIcon blockId={b.id} theme={theme} size={26} />
                        <span className="text-[10px] text-slate-200 truncate w-full text-center">
                          {b.name}
                        </span>
                      </button>
                    ))}
                    {category === 'all' &&
                      Object.values(TOOL_DEFS).map((tool) => (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => handleCreativeTakeTool(tool.id)}
                          className="p-2 border border-slate-700 bg-slate-900 hover:border-amber-400 flex flex-col items-center gap-1 cursor-pointer"
                        >
                          <BlockIcon slot={createToolSlot(tool.id)} theme={theme} size={26} />
                          <span className="text-[10px] text-slate-200 truncate w-full text-center">
                            {tool.label}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'crafting' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CRAFTING_RECIPES.map((recipe) => {
                const craftable = canCraftRecipe(inventory, recipe);
                return (
                  <div
                    key={recipe.id}
                    className="flex items-center justify-between gap-3 p-3 border border-slate-700/80 bg-slate-900/90"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                        <BlockIcon
                          blockId={recipe.outputBlockId}
                          slot={
                            recipe.outputToolId
                              ? createToolSlot(recipe.outputToolId)
                              : undefined
                          }
                          theme={theme}
                          size={26}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {recipe.outputLabel}{' '}
                          {recipe.outputCount > 1 && (
                            <span className="font-mono-num text-xs text-amber-400">
                              ×{recipe.outputCount}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {recipe.ingredients.map((i) => `${i.count}× ${i.label}`).join(' · ')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!craftable}
                      onClick={() => handleCraft(recipe.id)}
                      className={`px-3 py-2 text-xs font-bold shrink-0 cursor-pointer ${
                        craftable
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Craft
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'chest' && chestSlots && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-amber-400 mb-2">
                  Chest Contents (tap to move to your backpack)
                </h3>
                {chestSlots.length === 0 ? (
                  <div className="p-4 border border-slate-800 bg-slate-900/50 text-xs text-slate-400">
                    This storage chest is empty. Tap any item below to store it here.
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {chestSlots.map((slot, idx) => (
                      <button
                        key={`chest-${idx}`}
                        type="button"
                        onClick={() => handleTakeFromChest(idx)}
                        className="relative p-2 border border-amber-500/40 bg-slate-900 hover:bg-slate-800 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <BlockIcon slot={slot} theme={theme} size={26} />
                        <span className="text-[10px] text-slate-200 truncate w-full text-center">
                          {slot.label}
                        </span>
                        {!slot.toolKind && (
                          <span className="absolute top-0.5 right-1 font-mono-num text-[10px] text-amber-300">
                            {slot.count}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-300 mb-2">
                  Your Backpack (tap to store in chest)
                </h3>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {inventory.map((slot, idx) => (
                    <button
                      key={`inv-store-${idx}`}
                      type="button"
                      onClick={() => handleStoreInChest(idx)}
                      className="relative p-2 border border-slate-700 bg-slate-900 hover:border-amber-400 flex flex-col items-center gap-1 cursor-pointer"
                    >
                      <BlockIcon slot={slot} theme={theme} size={24} />
                      <span className="text-[10px] text-slate-200 truncate w-full text-center">
                        {slot.label}
                      </span>
                      {!slot.toolKind && (
                        <span className="absolute top-0.5 right-1 font-mono-num text-[10px] text-slate-300">
                          {slot.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer tip */}
        <div className="px-4 py-2.5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>{Object.keys(BLOCK_DEFS).length - 1} Voxel Types · Redstone Logic Supported</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
