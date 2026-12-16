export function img(key) {
  return key ? `${import.meta.env.BASE_URL}assets/products/${key}.webp` : '';
}

// Optimised pack models in public/assets/products/bags (source files: public/assets/products/3d bags)
export const PRODUCT_MODELS = {
  k50: 'k50',
  k60: 'k60-white',
  k80: 'k80-white',
  k90: 'k90-white',
  'kamdhenu-x': 'kamdhenu-x-white',
  infinity: 'infinia',
  'bondure-aac': 'bondure-aac',
  'bondure-plaster': 'bondure-plaster',
  'bondure-screed': 'bondure-screed',
};

export const modelUrl = (key) => `${import.meta.env.BASE_URL}assets/products/bags/${key}.glb`;
