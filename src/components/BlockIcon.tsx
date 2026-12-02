import React, { useMemo } from 'react';
import { getBlockIconDataUrl } from '../engine/voxelTextures';
import { TOOL_DEFS } from '../game/blocks';
import { BlockId, InventorySlot } from '../game/types';

interface BlockIconProps {
  slot?: InventorySlot;
  blockId?: BlockId;
  theme?: string;
  size?: number;
}

export const BlockIcon: React.FC<BlockIconProps> = ({ slot, blockId, theme = 'classic', size = 28 }) => {
  const effectiveBlockId = slot?.blockId ?? blockId;
  const src = useMemo(() => {
    if (effectiveBlockId !== undefined && effectiveBlockId !== BlockId.AIR) {
      return getBlockIconDataUrl(effectiveBlockId, theme);
    }
    return '';
  }, [effectiveBlockId, theme]);

  if (slot?.toolKind) {
    const toolId = slot.itemId.replace('tool:', '');
    const tool = TOOL_DEFS[toolId];
    const color = tool?.color ?? '#cbd5e1';
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="10" y="9" width="4" height="12" fill="#8c6239" transform="rotate(45 12 12)" />
        {slot.toolKind === 'pickaxe' && (
          <path d="M5 6 C10 3, 16 4, 19 9 L16 11 C14 7, 10 6, 6 8 Z" fill={color} stroke="#0f172a" strokeWidth="1" />
        )}
        {slot.toolKind === 'axe' && (
          <path d="M11 4 L19 7 L16 13 L10 10 Z" fill={color} stroke="#0f172a" strokeWidth="1" />
        )}
        {slot.toolKind === 'sword' && (
          <path d="M18 4 L19 7 L11 15 L9 13 Z" fill={color} stroke="#0f172a" strokeWidth="1" />
        )}
      </svg>
    );
  }

  if (!src) return null;
  return (
    <img
      src={src}
      alt={slot?.label ?? 'Block'}
      width={size}
      height={size}
      className="image-rendering-pixelated select-none pointer-events-none"
      style={{ imageRendering: 'pixelated' }}
    />
  );
};
