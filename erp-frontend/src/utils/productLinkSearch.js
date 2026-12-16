import { findBestProductMatch } from './xmlProductMatcher.js';
import { filterAndRankProductos } from './productSearch.js';

const normalize = text => String(text || '').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/(\d)[.,]0+(?=\D|$)/g, '$1')
  .replace(/(\d)\s*[xX*]\s*(?=\d)/g, '$1 ')
  .replace(/[^a-z0-9/\s.]/g, ' ').replace(/\s+/g, ' ').trim();

export function buscarProductosParaVincular(productos, query) {
  if (!query.trim()) return [];
  const tokens = normalize(query).split(/\s+/).filter(t => t.length >= 2);
  const best = findBestProductMatch('', query, productos);
  const fallback = productos.map(producto => {
    const text = normalize(`${producto.nombreCorto || ''} ${producto.codigo || ''} ${producto.descripcion || ''} ${producto.marcaNombre || ''}`);
    return { producto, score: tokens.length ? tokens.filter(t => text.includes(t)).length / tokens.length : 0 };
  }).filter(item => item.score >= 0.5).sort((a, b) => b.score - a.score).map(item => item.producto);
  const candidates = [
    ...(best.product && best.score >= 45 ? [best.product] : []),
    ...filterAndRankProductos(productos, query), ...fallback,
  ];
  return [...new Map(candidates.map(producto => [producto.id, producto])).values()].slice(0, 8);
}
