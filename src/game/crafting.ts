import { BLOCK_DEFS, TOOL_DEFS } from './blocks';
import { BlockId, InventorySlot } from './types';

export interface CraftingIngredient {
  itemId: string;
  label: string;
  count: number;
}

export interface CraftingRecipe {
  id: string;
  outputItemId: string;
  outputLabel: string;
  outputCount: number;
  outputBlockId?: BlockId;
  outputToolId?: string;
  ingredients: CraftingIngredient[];
  category: 'building' | 'tools' | 'redstone' | 'utility';
}

export function blockItemId(blockId: BlockId): string {
  return `block:${BLOCK_DEFS[blockId].key}`;
}

export function createBlockSlot(blockId: BlockId, count = 1): InventorySlot {
  const def = BLOCK_DEFS[blockId];
  return {
    itemId: blockItemId(blockId),
    label: def.name,
    count,
    blockId,
  };
}

export function createToolSlot(toolId: string): InventorySlot {
  const tool = TOOL_DEFS[toolId];
  return {
    itemId: `tool:${tool.id}`,
    label: tool.label,
    count: 1,
    toolKind: tool.kind,
    toolTier: tool.tier,
  };
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'oak_planks',
    outputItemId: blockItemId(BlockId.OAK_PLANKS),
    outputLabel: 'Oak Planks',
    outputCount: 4,
    outputBlockId: BlockId.OAK_PLANKS,
    ingredients: [{ itemId: blockItemId(BlockId.OAK_LOG), label: 'Oak Timber', count: 1 }],
    category: 'building',
  },
  {
    id: 'pine_to_planks',
    outputItemId: blockItemId(BlockId.OAK_PLANKS),
    outputLabel: 'Oak Planks',
    outputCount: 4,
    outputBlockId: BlockId.OAK_PLANKS,
    ingredients: [{ itemId: blockItemId(BlockId.PINE_LOG), label: 'Pine Timber', count: 1 }],
    category: 'building',
  },
  {
    id: 'crafting_table',
    outputItemId: blockItemId(BlockId.CRAFTING_TABLE),
    outputLabel: 'Workbench',
    outputCount: 1,
    outputBlockId: BlockId.CRAFTING_TABLE,
    ingredients: [{ itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 4 }],
    category: 'utility',
  },
  {
    id: 'chest',
    outputItemId: blockItemId(BlockId.CHEST),
    outputLabel: 'Storage Chest',
    outputCount: 1,
    outputBlockId: BlockId.CHEST,
    ingredients: [{ itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 8 }],
    category: 'utility',
  },
  {
    id: 'oak_door',
    outputItemId: blockItemId(BlockId.OAK_DOOR),
    outputLabel: 'Timber Door',
    outputCount: 2,
    outputBlockId: BlockId.OAK_DOOR,
    ingredients: [{ itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 6 }],
    category: 'utility',
  },
  {
    id: 'torch',
    outputItemId: blockItemId(BlockId.TORCH),
    outputLabel: 'Lantern Torch',
    outputCount: 4,
    outputBlockId: BlockId.TORCH,
    ingredients: [
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 1 },
      { itemId: blockItemId(BlockId.COAL_ORE), label: 'Coal Ore', count: 1 },
    ],
    category: 'utility',
  },
  {
    id: 'glass',
    outputItemId: blockItemId(BlockId.GLASS),
    outputLabel: 'Window Glass',
    outputCount: 2,
    outputBlockId: BlockId.GLASS,
    ingredients: [{ itemId: blockItemId(BlockId.SAND), label: 'Sand', count: 2 }],
    category: 'building',
  },
  {
    id: 'brick',
    outputItemId: blockItemId(BlockId.BRICK),
    outputLabel: 'Clay Brick',
    outputCount: 4,
    outputBlockId: BlockId.BRICK,
    ingredients: [
      { itemId: blockItemId(BlockId.DIRT), label: 'Dirt', count: 2 },
      { itemId: blockItemId(BlockId.COBBLESTONE), label: 'Cobblestone', count: 2 },
    ],
    category: 'building',
  },
  {
    id: 'wood_pickaxe',
    outputItemId: 'tool:wood_pickaxe',
    outputLabel: 'Oak Pickaxe',
    outputCount: 1,
    outputToolId: 'wood_pickaxe',
    ingredients: [{ itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 5 }],
    category: 'tools',
  },
  {
    id: 'stone_pickaxe',
    outputItemId: 'tool:stone_pickaxe',
    outputLabel: 'Stone Pickaxe',
    outputCount: 1,
    outputToolId: 'stone_pickaxe',
    ingredients: [
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 2 },
      { itemId: blockItemId(BlockId.COBBLESTONE), label: 'Cobblestone', count: 3 },
    ],
    category: 'tools',
  },
  {
    id: 'iron_pickaxe',
    outputItemId: 'tool:iron_pickaxe',
    outputLabel: 'Iron Pickaxe',
    outputCount: 1,
    outputToolId: 'iron_pickaxe',
    ingredients: [
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 2 },
      { itemId: blockItemId(BlockId.IRON_ORE), label: 'Iron Ore', count: 3 },
    ],
    category: 'tools',
  },
  {
    id: 'diamond_pickaxe',
    outputItemId: 'tool:diamond_pickaxe',
    outputLabel: 'Diamond Pickaxe',
    outputCount: 1,
    outputToolId: 'diamond_pickaxe',
    ingredients: [
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 2 },
      { itemId: blockItemId(BlockId.DIAMOND_ORE), label: 'Diamond Ore', count: 3 },
    ],
    category: 'tools',
  },
  {
    id: 'stone_axe',
    outputItemId: 'tool:stone_axe',
    outputLabel: 'Stone Axe',
    outputCount: 1,
    outputToolId: 'stone_axe',
    ingredients: [
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 2 },
      { itemId: blockItemId(BlockId.COBBLESTONE), label: 'Cobblestone', count: 3 },
    ],
    category: 'tools',
  },
  {
    id: 'diamond_sword',
    outputItemId: 'tool:diamond_sword',
    outputLabel: 'Diamond Blade',
    outputCount: 1,
    outputToolId: 'diamond_sword',
    ingredients: [
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 1 },
      { itemId: blockItemId(BlockId.DIAMOND_ORE), label: 'Diamond Ore', count: 2 },
    ],
    category: 'tools',
  },
  {
    id: 'redstone_wire',
    outputItemId: blockItemId(BlockId.REDSTONE_WIRE),
    outputLabel: 'Pulse Wire',
    outputCount: 4,
    outputBlockId: BlockId.REDSTONE_WIRE,
    ingredients: [
      { itemId: blockItemId(BlockId.IRON_ORE), label: 'Iron Ore', count: 1 },
      { itemId: blockItemId(BlockId.COAL_ORE), label: 'Coal Ore', count: 1 },
    ],
    category: 'redstone',
  },
  {
    id: 'lever',
    outputItemId: blockItemId(BlockId.LEVER),
    outputLabel: 'Power Lever',
    outputCount: 2,
    outputBlockId: BlockId.LEVER,
    ingredients: [
      { itemId: blockItemId(BlockId.COBBLESTONE), label: 'Cobblestone', count: 1 },
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 1 },
    ],
    category: 'redstone',
  },
  {
    id: 'redstone_lamp',
    outputItemId: blockItemId(BlockId.REDSTONE_LAMP_OFF),
    outputLabel: 'Signal Lamp',
    outputCount: 2,
    outputBlockId: BlockId.REDSTONE_LAMP_OFF,
    ingredients: [
      { itemId: blockItemId(BlockId.GLASS), label: 'Window Glass', count: 2 },
      { itemId: blockItemId(BlockId.REDSTONE_WIRE), label: 'Pulse Wire', count: 2 },
    ],
    category: 'redstone',
  },
  {
    id: 'piston',
    outputItemId: blockItemId(BlockId.PISTON_BLOCK),
    outputLabel: 'Logic Piston',
    outputCount: 1,
    outputBlockId: BlockId.PISTON_BLOCK,
    ingredients: [
      { itemId: blockItemId(BlockId.COBBLESTONE), label: 'Cobblestone', count: 4 },
      { itemId: blockItemId(BlockId.OAK_PLANKS), label: 'Oak Planks', count: 2 },
      { itemId: blockItemId(BlockId.REDSTONE_WIRE), label: 'Pulse Wire', count: 1 },
    ],
    category: 'redstone',
  },
  {
    id: 'tnt',
    outputItemId: blockItemId(BlockId.TNT),
    outputLabel: 'Boom Charge',
    outputCount: 1,
    outputBlockId: BlockId.TNT,
    ingredients: [
      { itemId: blockItemId(BlockId.SAND), label: 'Sand', count: 4 },
      { itemId: blockItemId(BlockId.COAL_ORE), label: 'Coal Ore', count: 2 },
    ],
    category: 'redstone',
  },
];

export function countItemInInventory(inventory: InventorySlot[], itemId: string): number {
  let total = 0;
  for (const slot of inventory) {
    if (slot.itemId === itemId) total += slot.count;
  }
  return total;
}

export function canCraftRecipe(inventory: InventorySlot[], recipe: CraftingRecipe): boolean {
  return recipe.ingredients.every((ing) => countItemInInventory(inventory, ing.itemId) >= ing.count);
}

export function addItemToInventory(
  inventory: InventorySlot[],
  newSlot: InventorySlot,
  maxSlots = 36,
): InventorySlot[] {
  const next = inventory.map((s) => ({ ...s }));
  const isStackable = !newSlot.toolKind;

  if (isStackable) {
    let remaining = newSlot.count;
    for (const slot of next) {
      if (slot.itemId === newSlot.itemId && slot.count < 64) {
        const space = 64 - slot.count;
        const add = Math.min(space, remaining);
        slot.count += add;
        remaining -= add;
        if (remaining <= 0) break;
      }
    }
    while (remaining > 0 && next.length < maxSlots) {
      const add = Math.min(64, remaining);
      next.push({ ...newSlot, count: add });
      remaining -= add;
    }
    return next;
  }

  if (next.length < maxSlots) {
    next.push({ ...newSlot, count: 1 });
  }
  return next;
}

export function removeItemById(inventory: InventorySlot[], itemId: string, count: number): InventorySlot[] {
  let remaining = count;
  const next: InventorySlot[] = [];
  for (const slot of inventory) {
    if (slot.itemId === itemId && remaining > 0) {
      if (slot.count > remaining) {
        next.push({ ...slot, count: slot.count - remaining });
        remaining = 0;
      } else {
        remaining -= slot.count;
      }
    } else {
      next.push({ ...slot });
    }
  }
  return next;
}

export function consumeInventorySlot(inventory: InventorySlot[], slotIndex: number, count = 1): InventorySlot[] {
  const next = inventory.map((s) => ({ ...s }));
  const target = next[slotIndex];
  if (!target || target.toolKind) return next;
  target.count -= count;
  if (target.count <= 0) {
    next.splice(slotIndex, 1);
  }
  return next;
}

export function craftRecipe(inventory: InventorySlot[], recipe: CraftingRecipe): InventorySlot[] | null {
  if (!canCraftRecipe(inventory, recipe)) return null;
  let next = inventory.map((s) => ({ ...s }));
  for (const ing of recipe.ingredients) {
    next = removeItemById(next, ing.itemId, ing.count);
  }
  const outputSlot =
    recipe.outputBlockId !== undefined
      ? createBlockSlot(recipe.outputBlockId, recipe.outputCount)
      : createToolSlot(recipe.outputToolId!);
  return addItemToInventory(next, outputSlot);
}

export function createDefaultSurvivalInventory(): InventorySlot[] {
  return [
    createToolSlot('stone_pickaxe'),
    createToolSlot('wood_axe'),
    createBlockSlot(BlockId.OAK_PLANKS, 24),
    createBlockSlot(BlockId.COBBLESTONE, 16),
    createBlockSlot(BlockId.TORCH, 12),
    createBlockSlot(BlockId.GLASS, 8),
    createBlockSlot(BlockId.OAK_DOOR, 2),
    createBlockSlot(BlockId.REDSTONE_WIRE, 8),
    createBlockSlot(BlockId.LEVER, 2),
  ];
}

export function createDefaultCreativeInventory(): InventorySlot[] {
  return [
    createToolSlot('diamond_pickaxe'),
    createBlockSlot(BlockId.GRASS, 64),
    createBlockSlot(BlockId.STONE, 64),
    createBlockSlot(BlockId.OAK_PLANKS, 64),
    createBlockSlot(BlockId.GLASS, 64),
    createBlockSlot(BlockId.BRICK, 64),
    createBlockSlot(BlockId.GLOWSTONE, 64),
    createBlockSlot(BlockId.REDSTONE_WIRE, 64),
    createBlockSlot(BlockId.REDSTONE_LAMP_OFF, 64),
    createBlockSlot(BlockId.LEVER, 64),
    createBlockSlot(BlockId.OAK_DOOR, 64),
    createBlockSlot(BlockId.CHEST, 64),
    createBlockSlot(BlockId.PISTON_BLOCK, 64),
    createBlockSlot(BlockId.TNT, 64),
    createBlockSlot(BlockId.WATER, 64),
    createBlockSlot(BlockId.LAVA, 64),
  ];
}
