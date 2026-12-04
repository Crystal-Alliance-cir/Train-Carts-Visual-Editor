// アイコン（Asset/image/icons/*.svg を読み込んでインライン表示）
function svg(name,size=22){const inner=iconCache[name]||iconCache.cart||'';return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`}
function setIcons(){document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon,18));$('brandIcon').innerHTML=svg('train',25)}
