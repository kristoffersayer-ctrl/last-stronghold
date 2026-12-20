// ---------------------------------------------------------------------------
// PRICES: every scrap cost in the game lives in this one file.
//
// To change a price, change the number after the colon and save.
// Keep them whole numbers (12, not 12.5). Nothing else needs editing.
// ---------------------------------------------------------------------------

// Barty the Beaver's shop (the shop stop on the world map)
export const SHOP = {
  gun: 12, // a random gun
  ammo: 4, // one box of ammo for the gun in your hand
  fmj: 8, // one FMJ round (shoots through dirt and clay)
  dirt: 3, // fill your dirt pouch to 10
  armor: 15, // a random armour piece
  life: 30, // an extra life
  frag: 35, // one frag grenade (grenades are meant to be pricey)
  stun: 30, // one stun grenade
  gas: 45, // one mustard gas grenade
};

// Caged hostages, under "Trade"
export const HOSTAGE_TRADE = {
  gun: 12, // a random gun
  ammo: 4, // one box of ammo for the gun in your hand
  fmj: 8, // one FMJ round
  grenade: 40, // one grenade of a random kind
};

// Extended magazines (shop and hostages), by gun class
export const EXTENDED_MAG = {
  pistol: 15,
  rifle: 25,
  heavy: 40,
};

// Buying a hostage's freedom instead of doing their job.
// Cost = base + perLevel x the level number (Dungeon 1-1 is level 1).
export const RANSOM = {
  base: 30,
  perLevel: 10,
};
