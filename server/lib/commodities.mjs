// Principales matieres premieres cotees dans le monde (contrats a terme en continu, Yahoo Finance).
// [symbole, nom, categorie, emoji, unite]
export const COMMO_CATS = {
  energie: { label: "Énergie", emoji: "🛢️" },
  precieux: { label: "Métaux précieux", emoji: "🥇" },
  industriels: { label: "Métaux industriels", emoji: "🔩" },
  cereales: { label: "Céréales et oléagineux", emoji: "🌾" },
  tropicaux: { label: "Produits tropicaux", emoji: "☕" },
  elevage: { label: "Élevage", emoji: "🐄" },
};
export const COMMO_LIST = [
  ["CL=F", "Pétrole WTI", "energie", "🛢️", "$ / baril"],
  ["BZ=F", "Pétrole Brent", "energie", "🛢️", "$ / baril"],
  ["NG=F", "Gaz naturel (US)", "energie", "🔥", "$ / MMBtu"],
  ["HO=F", "Fioul domestique", "energie", "⛽", "$ / gallon"],
  ["RB=F", "Essence (RBOB)", "energie", "⛽", "$ / gallon"],
  ["GC=F", "Or · once", "precieux", "🥇", "$ / once (31,1 g)"],
  ["LINGOT-OR", "Or · lingot 1 kg", "precieux", "🧱", "€ / lingot de 1 kg"],
  ["LINGOTIN-OR", "Or · lingotin 100 g", "precieux", "🪙", "€ / lingotin de 100 g"],
  ["NAPOLEON-OR", "Or · pièce Napoléon 20 F", "precieux", "🪙", "€ / pièce (5,81 g d'or fin)"],
  ["SI=F", "Argent", "precieux", "🥈", "$ / once"],
  ["PL=F", "Platine", "precieux", "⚪", "$ / once"],
  ["PA=F", "Palladium", "precieux", "⚪", "$ / once"],
  ["HG=F", "Cuivre", "industriels", "🟠", "$ / livre"],
  ["ALI=F", "Aluminium", "industriels", "🔩", "$ / tonne"],
  ["ZW=F", "Blé", "cereales", "🌾", "cents / boisseau"],
  ["ZC=F", "Maïs", "cereales", "🌽", "cents / boisseau"],
  ["ZS=F", "Soja", "cereales", "🫘", "cents / boisseau"],
  ["ZM=F", "Tourteau de soja", "cereales", "🫘", "$ / tonne courte"],
  ["ZL=F", "Huile de soja", "cereales", "🫒", "cents / livre"],
  ["ZO=F", "Avoine", "cereales", "🌾", "cents / boisseau"],
  ["ZR=F", "Riz", "cereales", "🍚", "$ / quintal"],
  ["KC=F", "Café arabica", "tropicaux", "☕", "cents / livre"],
  ["CC=F", "Cacao", "tropicaux", "🍫", "$ / tonne"],
  ["SB=F", "Sucre", "tropicaux", "🍬", "cents / livre"],
  ["CT=F", "Coton", "tropicaux", "☁️", "cents / livre"],
  ["OJ=F", "Jus d'orange", "tropicaux", "🍊", "cents / livre"],
  ["LE=F", "Bovins vivants", "elevage", "🐄", "cents / livre"],
  ["GF=F", "Bovins d'engraissement", "elevage", "🐂", "cents / livre"],
  ["HE=F", "Porcs maigres", "elevage", "🐖", "cents / livre"],
];
// series calculees (pas cotees telles quelles chez Yahoo) : lingot d'or de 1 kg en euros = once en dollars x 32,1507 / (euro en dollars)
// 1 once troy = 31,1035 g ; Napoleon 20 F = 6,45 g a 900/1000, soit 5,806 g d'or fin
export const COMMO_SYNTH = {
  "LINGOT-OR": { from: "GC=F", fx: "EURUSD=X", mult: 1000 / 31.1034768, currency: "EUR" },
  "LINGOTIN-OR": { from: "GC=F", fx: "EURUSD=X", mult: 100 / 31.1034768, currency: "EUR" },
  "NAPOLEON-OR": { from: "GC=F", fx: "EURUSD=X", mult: 5.806 / 31.1034768, currency: "EUR" },
};
