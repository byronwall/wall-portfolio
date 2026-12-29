/** Who made each sample picture, and the page it came from. The rest were painted by code (tools/samples.ts). */
export type Credit = { title: string; by?: string; from: string; url: string };
/** One line for the foot of a saved picture. No sample name means someone brought their own. */
export const creditLine = (sample?: string) => { if (!sample) return "Image supplied by user"; const c = CREDITS[sample]; return c ? `Image: ${[c.title, c.by, c.from].filter(Boolean).join(", ")}` : "Image made for this tool"; };
const wiki = (f: string) => `https://commons.wikimedia.org/wiki/File:${f}`;
const met = (id: number) => `https://www.metmuseum.org/art/collection/search/${id}`;
export const CREDITS: Record<string, Credit> = {
  herakles: { title: "Marble head of Herakles", from: "The Metropolitan Museum of Art", url: met(252932) },
  epikouros: { title: "Marble head of Epikouros", from: "The Metropolitan Museum of Art", url: met(248475) },
  youth: { title: "Marble head of a youth", from: "The Metropolitan Museum of Art", url: met(248895) },
  plum: { title: "Plum Park in Kameido", by: "Utagawa Hiroshige, 1857", from: "Rijksmuseum", url: wiki("De_pruimenboomgaard_te_Kameido-Rijksmuseum_RP-P-1956-743.jpeg") },
  dance: { title: "Dance at Le Moulin de la Galette", by: "Pierre-Auguste Renoir, 1876", from: "Musée d’Orsay", url: wiki("Pierre-Auguste_Renoir,_Le_Moulin_de_la_Galette.jpg") },
  cliffs: { title: "Cosmic Cliffs", by: "NASA, ESA, CSA, STScI", from: "Webb telescope", url: wiki("NASA%E2%80%99s_Webb_Reveals_Cosmic_Cliffs,_Glittering_Landscape_of_Star_Birth.jpg") },
  robe: { title: "Alim Khan, Emir of Bukhara", by: "Sergei Prokudin-Gorskii, 1911", from: "Library of Congress", url: wiki("Prokudin-Gorskii-19.jpg") },
  poster: { title: "La Loïe Fuller", by: "Jules Chéret, 1893", from: "Gallica", url: wiki("Folies_Berg%C3%A8re._La_Lo%C3%AFe_Fuller_affiche,_Jules_Ch%C3%A9ret.jpg") },
  tunnel: { title: "Golden light tunnel", from: "rawpixel", url: "https://www.rawpixel.com/image/3286546/free-photo-image-spotlight-light-cc0" },
  fans: { title: "Silk quilt with fans, about 1850", from: "Missouri History Museum", url: wiki("Silk_Applique_Quilt_With_Fan_Motif.jpg") },
  lunch: { title: "Railroad workers at lunch", by: "Jack Delano, 1943", from: "Library of Congress", url: wiki("Roundhouse_wipers.jpg") },
  neon: { title: "Under the neon sign", by: "Gabriel Tovar", from: "Unsplash", url: "https://unsplash.com/photos/man-in-red-crew-neck-t-shirt-beside-woman-in-blue-crew-neck-t-shirt-AktX1Ya1hIQ" },
  violet: { title: "Violet light", by: "Daniel Adeoye", from: "Unsplash", url: "https://unsplash.com/photos/a-man-and-a-woman-pose-for-a-picture-ffZUpFRJtaY" },
  doors: { title: "Blue and pink doors", by: "Mei-Ling Mirow", from: "Unsplash", url: "https://unsplash.com/photos/man-in-yellow-polo-shirt-sitting-beside-woman-in-yellow-shirt-vCrpjB6C7iQ" },
  orange: { title: "Orange wall", by: "Gama. Films", from: "Unsplash", url: "https://unsplash.com/photos/man-in-black-crew-neck-shirt-beside-woman-in-yellow-crew-neck-t-shirt-KsnzKvbbV0k" },
  mural: { title: "Painted brick street", by: "Michael DeMoya", from: "Unsplash", url: "https://unsplash.com/photos/man-in-white-crew-neck-t-shirt-standing-beside-woman-in-white-t-shirt-nrleaaHWOUw" },
  market: { title: "Spices, pigments and yarn", by: "Berni Wittmann", from: "Unsplash", url: "https://unsplash.com/photos/a-bunch-of-bags-filled-with-different-colored-items-GaffdtJ2aFM" },
  river: { title: "Old courses of the Mississippi", by: "Harold Fisk, 1944", from: "US Army Corps of Engineers", url: wiki("Ancient_Courses_Mississippi_River_Meander_Belt,_Plate_22_Sheet_02.jpg") },
  flowers: { title: "Vase of Flowers", by: "Odilon Redon, 1916", from: "Cleveland Museum of Art", url: "https://www.clevelandart.org/art/1958.46" },
  spring: { title: "Grand Prismatic Spring", from: "National Park Service", url: wiki("Grand_Prismatic_Spring_(aerial)_(9951906d-3887-48a1-a230-096a47152b23).jpg") },
  tokyo: { title: "Neon Tokyo", by: "Burst", from: "StockSnap", url: "https://stocksnap.io/photo/neon-tokyo-VWWBOFQBGZ" },
  birds: { title: "Hummingbirds", by: "Ernst Haeckel, 1904", from: "Kunstformen der Natur", url: wiki("Haeckel_Trochilidae.jpg") },
  panels: { title: "Futuristic Modern", by: "Build Tier List", from: "StockSnap", url: "https://stocksnap.io/photo/futuristic-modern-3AW1VXWVFT" },
};
