export function img(key) {
  return key ? `${import.meta.env.BASE_URL}assets/products/${key}.webp` : '';
}

export const PRODUCT_MODELS = {
  k50: 'k50', k60: 'k60_white', k80: 'k80_white', k90: 'k90_white', infinity: 'infinia',
};
