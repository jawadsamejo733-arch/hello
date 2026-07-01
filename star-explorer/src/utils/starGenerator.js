const GALAXIES = ["Milky Way", "Andromeda", "Triangulum", "Sombrero", "Whirlpool", "Pinwheel", "Black Eye"];
const FAMILIES = ["Main Sequence", "Red Giant", "White Dwarf", "Neutron Star", "Supergiant", "Protostar"];

export function generateStars(count = 100) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    const galaxy = GALAXIES[Math.floor(Math.random() * GALAXIES.length)];
    const family = FAMILIES[Math.floor(Math.random() * FAMILIES.length)];
    const id = Math.floor(Math.random() * 1000000).toString(16).toUpperCase();

    stars.push({
      id: `${galaxy.substring(0, 3).toUpperCase()}-${family.substring(0, 3).toUpperCase()}-${id}`,
      name: `${galaxy} ${family} *${id}`,
      galaxy,
      family,
      magnitude: (Math.random() * 10).toFixed(2),
      distance: (Math.random() * 10000).toFixed(0) + " ly"
    });
  }
  return stars;
}
