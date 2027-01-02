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
  fmj: 20, // one FMJ round (a full magazine of double damage)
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
  fmj: 20, // one FMJ round
  grenade: 40, // one grenade of a random kind
};

// Extended magazines (shop and hostages), by gun class
export const EXTENDED_MAG = {
  pistol: 15,
  shotgun: 20,
  smg: 20,
  rifle: 25,
  heavy: 40,
};

// Buying a hostage's freedom instead of doing their job.
// Cost = base + perLevel x the level number (Dungeon 1-1 is level 1).
export const RANSOM = {
  base: 30,
  perLevel: 10,
};

// Gunsmithing at the workbench in each phase's sandbox (Engineering).
// Guns need a blueprint (rare, from chests and enemies; used up when you
// build). Guns and attachments are meant to be expensive.
export const GUNSMITH = {
  build: { revolver: 90, nine: 80, fortyfive: 100, pump: 130, double: 110, tommy: 240, mpk: 270, hunting: 180, arburst: 220, arauto: 300, rockets: 400, mg: 450 },
  hookshot: 150, // the hookshot (needs its blueprint too)
  ammo: { pistol: 8, shotgun: 10, smg: 12, rifle: 15, heavy: 30 }, // one magazine's worth of rounds for a gun
  frag: 40, // grenades from scrap
  stun: 35,
  gas: 50,
  scope: 120, // +20% damage with that gun
  grip: 100, // +15% fire rate and steadier aim with that gun
  // extended magazines cost the same as EXTENDED_MAG above
};

// Activities in the sandboxes (minigames, keepsakes). Paid once per run for
// each one; playing again is only for fun.
export const ACTIVITY = {
  win: 6, // first win of an activity
  all: 10, // on top, once all three in a phase are won (plus a Moonpetal)
  keepsake: 2, // each hidden keepsake found
};
