import React, { useState } from 'react';
import { X, Check, Download } from 'lucide-react';
import { MARKETPLACE_PACKS, MarketplacePack } from '../game/engineTemplates';

interface MarketplaceModalProps {
  installedPacks: string[];
  activeTexturePack: string;
  onApplyPack: (pack: MarketplacePack) => void;
  onClose: () => void;
}

export const MarketplaceModal: React.FC<MarketplaceModalProps> = ({
  installedPacks,
  activeTexturePack,
  onApplyPack,
  onClose,
}) => {
  const [filter, setFilter] = useState<string>('all');
  const packs =
    filter === 'all' ? MARKETPLACE_PACKS : MARKETPLACE_PACKS.filter((p) => p.category === filter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="voxel-panel w-full max-w-3xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700/70">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              DELTA?!BOOM! Marketplace
            </h2>
            <p className="text-xs text-slate-400">
              Texture Themes, Redstone Kits, Structures &amp; Playable Mini-Game Packs
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Marketplace"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 py-2.5 border-b border-slate-800 bg-slate-900/60">
          {['all', 'textures', 'structures', 'redstone', 'minigames'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 text-xs capitalize font-semibold cursor-pointer ${
                filter === cat ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto voxel-scroll p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {packs.map((pack) => {
            const isInstalled = installedPacks.includes(pack.id);
            const isActiveTheme = pack.textureTheme && activeTexturePack === pack.id;
            return (
              <div
                key={pack.id}
                className="flex flex-col justify-between p-4 border border-slate-700/80 bg-slate-900/90 gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] uppercase tracking-wider text-slate-400">
                      {pack.category} · {pack.author}
                    </span>
                    <span className="text-xs font-semibold text-emerald-400">
                      {pack.priceLabel}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-white">{pack.title}</h3>
                  <p className="text-xs text-slate-300 mt-1">{pack.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyPack(pack)}
                  className={`voxel-btn flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold cursor-pointer ${
                    isActiveTheme
                      ? 'bg-emerald-700 text-white'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {isActiveTheme ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Active Texture Theme</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>
                        {pack.textureTheme
                          ? isInstalled
                            ? 'Apply Texture Pack'
                            : 'Install & Apply'
                          : pack.miniGameId
                            ? 'Launch Mini-Game'
                            : 'Spawn in Active World'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
