// Rough colours of the blocks the Hexenmoor is built from, for the pictures drawn without the game
// (tools/hexenmoor_preview.mjs, tools/hexenmoor_card.mjs).
const COLORS = {
  mud: [60, 56, 62], coarse_dirt: [96, 70, 48], grass_block: [58, 84, 52], moss_block: [78, 100, 44], podzol: [86, 62, 34],
  muddy_mangrove_roots: [68, 58, 50], mangrove_roots: [74, 58, 42], water: [14, 26, 30], black_concrete: [12, 14, 20],
  deepslate: [72, 72, 76], cobbled_deepslate: [78, 78, 82], deepslate_tiles: [56, 56, 60], deepslate_bricks: [70, 70, 74],
  blackstone: [42, 36, 42], polished_blackstone: [54, 48, 56], mossy_cobblestone: [96, 110, 90], crying_obsidian: [50, 20, 90],
  spruce_planks: [114, 84, 48], dark_oak_planks: [66, 43, 20], dark_oak_log: [58, 44, 28], dark_oak_wood: [52, 40, 26], spruce_log: [70, 48, 28], mangrove_log: [84, 66, 42],
  spruce_fence: [110, 80, 46], dark_oak_fence: [62, 40, 20], spruce_slab: [120, 90, 52], dark_oak_slab: [70, 46, 22],
  spruce_stairs: [112, 82, 46], dark_oak_stairs: [64, 42, 20], spruce_door: [100, 74, 44], spruce_trapdoor: [96, 70, 40], stripped_spruce_log: [124, 96, 58], stripped_dark_oak_log: [88, 62, 34],
  crimson_planks: [112, 52, 78], crimson_stairs: [112, 52, 78], crimson_slab: [112, 52, 78], crimson_trapdoor: [128, 62, 90], ladder: [120, 92, 52], magenta_terracotta: [150, 88, 108], blue_terracotta: [74, 60, 91],
  dark_oak_leaves: [40, 70, 30], mangrove_leaves: [56, 92, 40],
  lime_stained_glass: [150, 230, 70], purple_stained_glass: [170, 90, 240], orange_stained_glass: [250, 160, 50], magenta_stained_glass: [230, 90, 220], light_blue_stained_glass: [120, 200, 250],
  verdant_froglight: [200, 250, 150], pearlescent_froglight: [240, 200, 250], ochre_froglight: [250, 230, 150], shroomlight: [250, 170, 90], sea_lantern: [226, 250, 244],
  lantern: [255, 214, 120], soul_lantern: [110, 240, 240], candle: [255, 220, 150], purple_candle: [220, 160, 255], iron_chain: [70, 74, 86],
  purple_terracotta: [112, 66, 84], purple_concrete: [98, 30, 154], orange_concrete: [224, 98, 0], gold_block: [246, 208, 62],
  amethyst_block: [150, 100, 220], purpur_block: [170, 126, 170], amethyst_cluster: [190, 140, 250], waxed_copper_grate: [190, 110, 80], waxed_copper: [200, 110, 80],
  brewing_stand: [150, 140, 110], cauldron: [70, 70, 74], barrel: [130, 95, 55], bookshelf: [150, 110, 70], chiseled_bookshelf: [170, 130, 80],
  lectern: [160, 120, 70], enchanting_table: [120, 30, 40], chest: [160, 110, 40], cartography_table: [100, 80, 60], hay_block: [200, 170, 40],
  web: [220, 220, 226], spore_blossom: [230, 110, 170], hanging_roots: [150, 110, 90], purple_carpet: [130, 50, 180], moss_carpet: [90, 116, 50],
  campfire: [250, 150, 60], soul_campfire: [90, 230, 240], red_mushroom: [220, 40, 40], brown_mushroom: [150, 110, 80], waterlily: [40, 120, 50],
  red_mushroom_block: [190, 40, 36], brown_mushroom_block: [146, 108, 80], mushroom_stem: [206, 200, 190],
  pumpkin: [214, 122, 24], lit_pumpkin: [250, 170, 40], carved_pumpkin: [206, 116, 22],
};
export const GLOW = /froglight|lantern|shroomlight|candle|campfire|lit_pumpkin|stained_glass|crying_obsidian/;
export function colourOf(id, missing) {
  if (!COLORS[id]) missing?.add(id);
  return COLORS[id] ?? [255, 0, 255];
}
