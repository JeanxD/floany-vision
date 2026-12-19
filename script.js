/**
 * FLOANY VISIÓN Y SALUD — SISTEMA COMERCIAL FRONTEND v3.3
 * Con favoritos, pedidos, recetas, perfil de usuario, configurador de cristales,
 * rastreo en vivo (múltiples pedidos), sincronización de estados, constancia y JWT.
 */

;(function () {
    'use strict';

    const IS_LOCAL = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const CFG = {
        API:         IS_LOCAL ? 'http://127.0.0.1:8000' : 'https://floany-vision-1.onrender.com',
        WAPP:        '51912796290',
        KEY_CART:    'floany_cart_v2',
        KEY_USER:    'floany_user',
        KEY_TOKEN:   'floany_token',
        KEY_DARK:    'floany_dark',
        KEY_FAVS:    'floany_favs',
        KEY_ORDERS:  'floany_orders',
        KEY_RECETAS: 'floany_recetas',
    };

    const STATE = {
        productos:          [],
        filtro:             'Todos',
        busqueda:           '',
        cart:               [],
        user:               null,
        detProduct:         null,
        _totalConDescuento: null,
        _descuentoAplicado:  0,
    };

    window._pedidosRastreados = {};
    window._pedidosUsuarioCache = {};

    // ── JWT / AUTH HELPERS (EXPuestos en window) ──
    function syncTokenStorage(token) {
        if (token) {
            localStorage.setItem(CFG.KEY_TOKEN, token);
        } else {
            localStorage.removeItem(CFG.KEY_TOKEN);
        }
    }

    function getAuthHeaders(extra = {}) {
        const token = localStorage.getItem(CFG.KEY_TOKEN) || STATE.user?.token || '';
        return {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...extra,
        };
    }

    async function cargarStats() {
        const resp = await fetch(`${CFG.API}/dashboard/stats`, {
            method: 'GET',
            headers: getAuthHeaders(),
            signal: AbortSignal.timeout(10000),
        });
        if (resp.status === 401 || resp.status === 403) {
            console.warn('Sesión expirada o sin token JWT.');
            return null;
        }
        if (!resp.ok) {
            throw new Error(`Error al consultar /dashboard/stats (${resp.status})`);
        }
        const stats = await resp.json();
        console.log('Dashboard stats:', stats);
        return stats;
    }

    window.getAuthHeaders = getAuthHeaders;
    window.cargarStats = cargarStats;

    const HERO_DATA = [
        { badge:'Nueva Colección 2026', titulo:'Acetato Premium de Diseñador', desc:'Monturas de alta gama ultra-livianas con ergonomía avanzada.', img:'https://images.unsplash.com/photo-1614252369475-531eba835eb1?auto=format&fit=crop&w=700&q=80', cta:'Ver Catálogo', hash:'#catalogo' },
        { badge:'Laboratorio Certificado', titulo:'Lentes de Medida de Precisión', desc:'Cristales con filtro Blue Defense y antirreflejo hidrofóbico.', img:'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?auto=format&fit=crop&w=700&q=80', cta:'Agendar Examen', hash:'#receta' },
        { badge:'Protección UV400', titulo:'Gafas de Sol Polarizadas', desc:'Lunas polarizadas que bloquean el 100% de los rayos UV.', img:'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=700&q=80', cta:'Explorar Colección', hash:'#catalogo' },
    ];

    const MOCK = [
        { id:1, nombre:'Aviador Black Edition', tipo:'Gafas de Sol', precio:159, stock:5, descripcion:'Montura aviador polarizada UV400.', imagen:'https://images.unsplash.com/photo-1625591342274-013866180be8?auto=format&fit=crop&w=500&q=80' },
        { id:2, nombre:'Acetato Flex Square', tipo:'Lentes de Medida', precio:189, stock:8, descripcion:'Marcos cuadrados de acetato flexible.', imagen:'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?auto=format&fit=crop&w=500&q=80' },
        { id:3, nombre:'Urban Cateye Rose', tipo:'Gafas de Sol', precio:145, stock:2, descripcion:'Cat-eye rosa con protección solar.', imagen:'https://images.unsplash.com/photo-1583394293214-0b7db83b7b98?auto=format&fit=crop&w=500&q=80' },
        { id:4, nombre:'Titanium Round Slim', tipo:'Lentes de Medida', precio:220, stock:4, descripcion:'Montura circular ultraligera de titanio.', imagen:'https://images.unsplash.com/photo-1586984504866-d25e72bb66c7?auto=format&fit=crop&w=500&q=80' },
        { id:5, nombre:'Sport Wrap Pro', tipo:'Gafas de Sol', precio:175, stock:6, descripcion:'Marco envolvente para actividades al aire libre.', imagen:'https://images.unsplash.com/photo-1508463703616-9929f2aa5acd?auto=format&fit=crop&w=500&q=80' },
        { id:6, nombre:'Classic Havana Gold', tipo:'Lentes de Medida', precio:198, stock:0, descripcion:'Diseño havana con patillas doradas.', imagen:'https://images.unsplash.com/photo-1591076482161-42ce6da69f67?auto=format&fit=crop&w=500&q=80' },
    ];

    // ── HERO ──
    function buildHero() {
        const wrap = document.getElementById('heroSlides');
        if (!wrap) return;
        wrap.innerHTML = HERO_DATA.map(s => `
            <div class="swiper-slide"><div class="hero-slide">
                <div class="row align-items-center g-4 w-100 position-relative" style="z-index:1;">
                    <div class="col-md-6 anim-up">
                        <span class="hero-badge"><i class="bi bi-star-fill me-1" style="font-size:.7rem;"></i>${s.badge}</span>
                        <h1 class="hero-title">${s.titulo}</h1>
                        <p class="hero-sub">${s.desc}</p>
                        <div class="d-flex gap-3 flex-wrap">
                            <a href="${s.hash}" class="btn-ocean">${s.cta} <i class="bi bi-arrow-right"></i></a>
                            <a href="https://wa.me/${CFG.WAPP}" target="_blank" class="btn-ghost" style="border-color:rgba(255,255,255,.4);color:#fff!important;"><i class="bi bi-whatsapp"></i> WhatsApp</a>
                        </div>
                    </div>
                    <div class="col-md-6 hero-img-wrap">
                        <img src="${s.img}" alt="${s.titulo}" onerror="this.src='https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=600&q=80'">
                    </div>
                </div>
            </div></div>`).join('');
        new Swiper('.heroSwiper', {
            loop: true,
            autoplay: { delay: 5500, disableOnInteraction: false },
            speed: 700,
            navigation: { nextEl: '.swiper-button-next', prevEl: '.swiper-button-prev' },
            pagination: { el: '.swiper-pagination', clickable: true },
        });
    }

    // ── TEMA ──
    function initTheme() {
        const btn = document.getElementById('themeBtn'), icon = document.getElementById('themeIcon');
        const apply = dark => {
            document.body.classList.toggle('dark', dark);
            if (icon) icon.className = dark ? 'bi bi-brightness-high-fill' : 'bi bi-moon-stars';
        };
        apply(localStorage.getItem(CFG.KEY_DARK) === 'true');
        btn?.addEventListener('click', () => {
            const d = !document.body.classList.contains('dark');
            localStorage.setItem(CFG.KEY_DARK, d);
            apply(d);
        });
    }

    // ── STORAGE HELPERS ──
    const getFavs     = () => { try { return JSON.parse(localStorage.getItem(CFG.KEY_FAVS) || '[]'); } catch { return []; } };
    const saveFavs    = f => localStorage.setItem(CFG.KEY_FAVS, JSON.stringify(f));
    const getOrders   = () => { try { return JSON.parse(localStorage.getItem(CFG.KEY_ORDERS) || '[]'); } catch { return []; } };
    const saveOrders  = o => localStorage.setItem(CFG.KEY_ORDERS, JSON.stringify(o));
    const getRecetas  = () => { try { return JSON.parse(localStorage.getItem(CFG.KEY_RECETAS) || '[]'); } catch { return []; } };
    const saveRecetas = r => localStorage.setItem(CFG.KEY_RECETAS, JSON.stringify(r));

    // ── FAVORITOS ──
    window.toggleFavorito = function (id) {
        if (!STATE.user) {
            toast('Inicia sesión para guardar favoritos ❤️');
            bootstrap.Modal.getOrCreateInstance(document.getElementById('authModal')).show();
            return;
        }
        let favs = getFavs();
        const idx = favs.findIndex(f => f.id === id);
        const p = STATE.productos.find(x => x.id === id);
        if (!p) return;
        if (idx >= 0) { favs.splice(idx, 1); toast('Eliminado de favoritos'); }
        else { favs.push({ id: p.id, nombre: p.nombre, precio: p.precio, imagen: p.imagen, tipo: p.tipo }); toast('❤️ Añadido a favoritos'); }
        saveFavs(favs);
        updateFavBtns();
        const statEl = document.getElementById('userStatFavs');
        if (statEl) statEl.textContent = getFavs().length;
    };

    function updateFavBtns() {
        const favs = getFavs();
        document.querySelectorAll('[data-fav-id]').forEach(btn => {
            const id = parseInt(btn.dataset.favId, 10);
            const isFav = favs.some(f => f.id === id);
            btn.innerHTML = `<i class="bi bi-heart${isFav ? '-fill' : ''}" style="color:${isFav ? '#e53e3e' : 'var(--c-muted)'}"></i>`;
            btn.title = isFav ? 'Quitar de favoritos' : 'Añadir a favoritos';
        });
    }

    // ── PRODUCTOS ──
    async function fetchProductos() {
        try {
            const res = await fetch(`${CFG.API}/productos`, { signal: AbortSignal.timeout(5000) });
            if (!res.ok) throw new Error();
            const data = await res.json();
            STATE.productos = Array.isArray(data) && data.length ? data : MOCK;
        } catch {
            STATE.productos = MOCK;
        }
        renderProductos();
    }

    function renderProductos() {
        const grid = document.getElementById('productGrid');
        const empty = document.getElementById('emptyState');
        if (!grid) return;
        const q = STATE.busqueda.toLowerCase();
        const lista = STATE.productos.filter(p => {
            const filtOk = STATE.filtro === 'Todos' || p.tipo === STATE.filtro;
            const buscOk = !q || p.nombre.toLowerCase().includes(q) || (p.descripcion || '').toLowerCase().includes(q);
            return filtOk && buscOk;
        });
        if (!lista.length) { grid.innerHTML = ''; empty?.classList.remove('d-none'); return; }
        empty?.classList.add('d-none');
        const favs = getFavs();
        grid.innerHTML = lista.map(p => {
            const ag = p.stock === 0;
            const isFav = favs.some(f => f.id === p.id);
            const img = p.imagen || 'https://images.unsplash.com/photo-1591076482161-42ce6da69f67?auto=format&fit=crop&w=500&q=80';
            return `<div class="col-lg-4 col-md-6"><div class="prod-card">
                <div class="prod-img-zone" onclick="verDetalle(${p.id})">
                    <img src="${img}" onerror="this.src='https://images.unsplash.com/photo-1591076482161-42ce6da69f67?auto=format&fit=crop&w=500&q=80'" alt="${p.nombre}" loading="lazy">
                    <span class="prod-badge-cat">${p.tipo}</span>
                    <span class="prod-badge-stock ${ag ? 'bg-danger' : 'bg-success'} text-white">${ag ? 'Agotado' : 'Stock: ' + p.stock}</span>
                    <button class="fav-card-btn" data-fav-id="${p.id}" onclick="event.stopPropagation();toggleFavorito(${p.id})" title="${isFav ? 'Quitar' : 'Guardar'}">
                        <i class="bi bi-heart${isFav ? '-fill' : ''}" style="color:${isFav ? '#e53e3e' : ''}"></i>
                    </button>
                </div>
                <div class="prod-body">
                    <div class="prod-name" onclick="verDetalle(${p.id})">${p.nombre}</div>
                    <div class="prod-desc">${p.descripcion || 'Montura de alta calidad.'}</div>
                    <div><div class="prod-price-label">Precio</div><div class="prod-price">S/ ${Number(p.precio).toFixed(2)}</div></div>
                </div>
                <div class="prod-footer">
                    <button class="btn-add" onclick="agregarAlCarrito(${p.id})" ${ag ? 'disabled' : ''}>
                        <i class="bi bi-bag-plus"></i> ${ag ? 'Agotado' : 'Añadir'}
                    </button>
                    <button class="btn-detail" onclick="verDetalle(${p.id})"><i class="bi bi-eye"></i></button>
                </div>
            </div></div>`;
        }).join('');
    }

    document.getElementById('filterGroup')?.addEventListener('click', e => {
        const btn = e.target.closest('.filter-pill');
        if (!btn) return;
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        STATE.filtro = btn.dataset.filter;
        renderProductos();
    });
    document.getElementById('searchInput')?.addEventListener('input', e => { STATE.busqueda = e.target.value; renderProductos(); });
    window.aplicarFiltro = function (tipo) {
        STATE.filtro = tipo;
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b.dataset.filter === tipo));
        renderProductos();
        document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    };
    window.filtrarRostro = function (tipo, el) {
        document.querySelectorAll('.face-card').forEach(c => c.classList.remove('active'));
        el.classList.add('active');
        const q = tipo === 'Redondo' ? 'square' : tipo === 'Cuadrado' ? 'round' : '';
        const inp = document.getElementById('searchInput');
        if (inp) { inp.value = q; STATE.busqueda = q; }
        renderProductos();
        document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    };

    // ── CARRITO & CUPONES ──
    const CUPONES = {
        'FLOANY10':   { descuento: 10,  tipo: 'porcentaje', desc: '10% de descuento' },
        'FLOANY20':   { descuento: 20,  tipo: 'porcentaje', desc: '20% de descuento' },
        'BIENVENIDO': { descuento: 15,  tipo: 'porcentaje', desc: '15% bienvenida' },
        'SJLEYE':     { descuento: 30,  tipo: 'fijo',       desc: 'S/ 30 de descuento' },
        'VISION5':    { descuento: 5,   tipo: 'fijo',       desc: 'S/ 5 de descuento' },
        'GRATIS':     { descuento: 100, tipo: 'porcentaje', desc: '100% descuento especial' },
    };
    let cuponActivo = null;

    function loadCart() { try { STATE.cart = JSON.parse(localStorage.getItem(CFG.KEY_CART) || '[]'); } catch { STATE.cart = []; } updateCartBadge(); }
    function saveCart() { localStorage.setItem(CFG.KEY_CART, JSON.stringify(STATE.cart)); updateCartBadge(); }
    function updateCartBadge() {
        const t = STATE.cart.reduce((a, b) => a + (b.qty || 1), 0);
        const b = document.getElementById('cartBadge');
        if (b) { b.textContent = t; b.style.display = t === 0 ? 'none' : ''; }
    }

    window.agregarAlCarrito = function (id, config = null) {
        const p = STATE.productos.find(x => x.id === id);
        if (!p || p.stock === 0) return;

        const luna = config?.luna || 'Solo montura';
        const extra = Number(config?.extra || 0);
        const medida = config?.medida || '';
        const precioUnitario = Number(p.precio) + extra;
        const itemKey = `${p.id}::${luna}::${medida}`;

        const ex = STATE.cart.find(x => (x.itemKey || `${x.id}::Solo montura::`) === itemKey);
        if (ex) {
            ex.qty = (ex.qty || 1) + 1;
        } else {
            STATE.cart.push({
                id: p.id,
                itemKey,
                nombre: luna !== 'Solo montura' ? `${p.nombre} (${luna})` : p.nombre,
                precio: precioUnitario,
                qty: 1,
                imagen: p.imagen,
                luna,
                medida,
            });
        }
        saveCart();
        toast(`${p.nombre} añadido ✓`);
        document.getElementById('cartBadge')?.animate([{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }], { duration: 300 });
    };
    window.eliminarItem = function (idOrKey) {
        STATE.cart = STATE.cart.filter(x => (x.itemKey || String(x.id)) !== String(idOrKey) && String(x.id) !== String(idOrKey));
        saveCart();
        renderCart();
    };
    window.vaciarCarrito = function () { if (!confirm('¿Vaciar pedido?')) return; STATE.cart = []; saveCart(); renderCart(); };

    window.aplicarCupon = function () {
        const input = document.getElementById('couponInput');
        const codigo = (input?.value || '').trim().toUpperCase();
        if (!codigo) { toast('Ingresa un código de cupón'); return; }
        const cupon = CUPONES[codigo];
        if (!cupon) {
            toast('❌ Cupón inválido o expirado');
            input?.classList.add('border-danger');
            setTimeout(() => input?.classList.remove('border-danger'), 1500);
            return;
        }
        cuponActivo = { codigo, ...cupon };
        document.getElementById('couponAppliedName').textContent = codigo;
        document.getElementById('couponAppliedDesc').textContent = cupon.desc;
        document.getElementById('couponAppliedBar').style.display = 'flex';
        document.getElementById('couponWrap').style.display = 'none';
        toast(`✅ Cupón ${codigo} aplicado — ${cupon.desc}`);
        renderCart();
    };

    window.quitarCupon = function () {
        cuponActivo = null;
        document.getElementById('couponAppliedBar').style.display = 'none';
        document.getElementById('couponWrap').style.display = 'flex';
        const input = document.getElementById('couponInput');
        if (input) input.value = '';
        toast('Cupón removido');
        renderCart();
    };

    function renderCart() {
        const c = document.getElementById('cartItems');
        if (!c) return;
        if (!STATE.cart.length) {
            c.innerHTML = `<div class="text-center py-4 text-muted"><i class="bi bi-bag-x" style="font-size:2.5rem;"></i><p class="mt-2 small">Tu carrito está vacío</p></div>`;
            document.getElementById('cartTotal').textContent = 'S/ 0.00';
            const discLine = document.getElementById('discountLine');
            if (discLine) discLine.style.display = 'none';
            return;
        }
        let subtotal = 0;
        c.innerHTML = STATE.cart.map(it => {
            const s = it.precio * it.qty;
            subtotal += s;
            const keyArg = encodeURIComponent(it.itemKey || it.id);
            return `
            <div class="cart-item">
                <div class="cart-qty-badge">${it.qty}</div>
                <div style="flex:1;min-width:0;">
                    <div class="cart-item-name text-truncate">${it.nombre}</div>
                    ${it.medida ? `<div style="font-size:.72rem;color:var(--c-ocean);">${it.medida}</div>` : ''}
                    <div style="font-size:.76rem;color:var(--c-muted);">S/ ${it.precio.toFixed(2)} c/u</div>
                </div>
                <div class="cart-item-price">S/ ${s.toFixed(2)}</div>
                <button type="button" class="cart-remove" onclick="eliminarItem(decodeURIComponent('${keyArg}'))"><i class="bi bi-x-circle-fill"></i></button>
            </div>`;
        }).join('');

        let descuento = 0;
        let totalFinal = subtotal;
        if (cuponActivo) {
            descuento = cuponActivo.tipo === 'porcentaje'
                ? (subtotal * cuponActivo.descuento) / 100
                : Math.min(cuponActivo.descuento, subtotal);
            totalFinal = Math.max(0, subtotal - descuento);
        }

        let discLine = document.getElementById('discountLine');
        if (!discLine) {
            discLine = document.createElement('div');
            discLine.id = 'discountLine';
            discLine.className = 'discount-line';
            document.getElementById('cartTotal')?.parentElement?.insertAdjacentElement('beforebegin', discLine);
        }
        if (cuponActivo && descuento > 0) {
            discLine.style.display = 'flex';
            discLine.innerHTML = `<span><i class="bi bi-tag-fill me-1"></i>Descuento (${cuponActivo.codigo})</span><span>-S/ ${descuento.toFixed(2)}</span>`;
        } else {
            discLine.style.display = 'none';
        }

        document.getElementById('cartTotal').textContent = `S/ ${totalFinal.toFixed(2)}`;
        STATE._totalConDescuento = totalFinal;
        STATE._descuentoAplicado = descuento;
    }
    document.getElementById('cartModal')?.addEventListener('show.bs.modal', renderCart);

    // ── CONSTANCIA / COMPROBANTE DEL PEDIDO ──
    function _mapearPedidoConstancia(pedido = {}) {
        const entrega = pedido.modalidad_entrega || pedido.entrega || '—';
        const direccionRaw = String(pedido.direccion || pedido.direccion_exacta || '').trim();
        const distritoRaw = String(pedido.distrito || 'San Juan de Lurigancho').trim();
        const direccionFinal = direccionRaw
            ? `${direccionRaw}, ${distritoRaw}`
            : (entrega.toLowerCase().includes('recojo') ? `Recojo en tienda (${distritoRaw})` : distritoRaw);

        const telefonoFinal = String(
            pedido.telefono || pedido.whatsapp || pedido.celular || 'No registrado'
        ).trim();

        return {
            id: pedido.id ?? pedido.numero ?? '—',
            cliente: pedido.cliente_nombre || pedido.cliente || pedido.nombre || 'Cliente',
            telefono: telefonoFinal || 'No registrado',
            entrega,
            pago: pedido.metodo_pago || pedido.pago || '—',
            direccionCompleta: direccionFinal,
            items: Array.isArray(pedido.items) ? pedido.items : [],
            resumen_items: pedido.resumen_items || '',
            total: Number(pedido.total || 0),
        };
    }

    window.copiarCodigoPedido = function (id) {
        const limpio = String(id ?? '').replace(/^#/, '').trim();
        if (!limpio || limpio === '—') return;
        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(limpio).then(() => toast(`Pedido #${limpio} copiado ✓`)).catch(() => {});
        } else {
            toast(`Código de pedido: #${limpio}`);
        }
    };

    function mostrarComprobantePedido(pedido) {
        const body = document.getElementById('receiptBody');
        if (!body) return;

        const p = _mapearPedidoConstancia(pedido);
        const fechaHoy = new Date().toLocaleDateString('es-PE', {
            day: '2-digit', month: 'short', year: 'numeric'
        });

        const itemsHtml = p.items.length
            ? p.items.map(it => `
                <div class="rec-row">
                    <div>
                        <div class="rec-item-name">${it.qty || 1}× ${it.nombre}</div>
                        ${it.medida ? `<div class="rec-item-meta">Medida: ${it.medida}</div>` : ''}
                    </div>
                    <strong class="rec-item-price">S/ ${Number(it.subtotal ?? ((it.precio || 0) * (it.qty || 1))).toFixed(2)}</strong>
                </div>
            `).join('')
            : `<div class="rec-muted">${p.resumen_items || 'Detalle registrado en el pedido'}</div>`;

        body.innerHTML = `
            <div id="receiptPrintArea" class="rec-ticket">
                <div class="rec-header">
                    <div class="rec-brand">Floany Visión y Salud</div>
                    <div class="rec-sub">Laboratorio Óptico · Av. Las Flores de Primavera 1060, SJL</div>
                    <div class="rec-sub">WhatsApp: +51 912 796 290 · Fecha: ${fechaHoy}</div>
                    <div class="rec-code-bar">
                        <span class="rec-badge">Pedido #${p.id}</span>
                        <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2 rec-no-print" style="font-size:.75rem;" onclick="copiarCodigoPedido('${p.id}')" title="Copiar número de pedido">
                            <i class="bi bi-copy me-1"></i>Copiar #
                        </button>
                    </div>
                </div>

                <div class="rec-box">
                    <div class="rec-meta-line"><span><strong>Cliente:</strong> ${p.cliente}</span></div>
                    <div class="rec-meta-line"><span><strong>WhatsApp:</strong> ${p.telefono}</span></div>
                    <div class="rec-meta-line"><span><strong>Modalidad:</strong> ${p.entrega}</span><span><strong>Pago:</strong> ${p.pago}</span></div>
                    <div class="rec-meta-line"><span><strong>Dirección:</strong> ${p.direccionCompleta}</span></div>
                </div>

                <div class="rec-items">${itemsHtml}</div>

                <div class="rec-total">
                    <span>Total a pagar</span>
                    <strong class="rec-total-val">S/ ${p.total.toFixed(2)}</strong>
                </div>

                <div class="rec-footer-note">
                    Conserva tu número de pedido para rastrearlo en cualquier momento en Floany Visión.
                </div>
            </div>
        `;

        const el = document.getElementById('receiptModal');
        if (el && window.bootstrap) {
            bootstrap.Modal.getOrCreateInstance(el).show();
        }
    }

    window.imprimirComprobante = function () {
        const area = document.getElementById('receiptPrintArea');
        if (!area) return;
        const win = window.open('', '_blank', 'width=520,height=680');
        if (!win) {
            toast('Habilita las ventanas emergentes para imprimir la constancia.');
            return;
        }
        win.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <title>Constancia Floany Visión</title>
                <style>
                    * { box-sizing: border-box; }
                    body { font-family: 'Segoe UI', Arial, sans-serif; padding: 28px; color: #0f172a; background: #fff; margin: 0; }
                    .rec-ticket { max-width: 440px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 14px; padding: 22px; }
                    .rec-header { text-align: center; padding-bottom: 14px; border-bottom: 1px dashed #cbd5e1; margin-bottom: 14px; }
                    .rec-brand { font-size: 20px; font-weight: 700; color: #0369a1; margin-bottom: 4px; }
                    .rec-sub { font-size: 12px; color: #475569; line-height: 1.45; }
                    .rec-code-bar { margin-top: 10px; }
                    .rec-badge { display: inline-block; background: #e0f2fe; color: #0369a1; font-weight: 700; font-size: 13px; padding: 4px 12px; border-radius: 999px; }
                    .rec-no-print { display: none !important; }
                    .rec-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; margin-bottom: 14px; font-size: 13px; }
                    .rec-meta-line { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 5px; }
                    .rec-meta-line:last-child { margin-bottom: 0; }
                    .rec-items { margin-bottom: 14px; }
                    .rec-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
                    .rec-item-name { font-weight: 600; color: #0f172a; }
                    .rec-item-meta { font-size: 11.5px; color: #0369a1; margin-top: 2px; }
                    .rec-item-price { white-space: nowrap; color: #0f172a; }
                    .rec-muted { font-size: 13px; color: #475569; }
                    .rec-total { display: flex; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 2px solid #0f172a; font-size: 16px; font-weight: 700; }
                    .rec-total-val { color: #0369a1; font-size: 18px; }
                    .rec-footer-note { margin-top: 14px; text-align: center; font-size: 11.5px; color: #64748b; }
                    @media print { body { padding: 0; } .rec-ticket { border: none; max-width: 100%; padding: 0; } }
                </style>
            </head>
            <body>
                ${area.innerHTML}
                <script>
                    window.onload = function () {
                        setTimeout(function () { window.print(); window.close(); }, 150);
                    };
                <\/script>
            </body>
            </html>
        `);
        win.document.close();
    };

    // ── CHECKOUT (PERSISTE EN /pedidos ANTES DE ABRIR WHATSAPP) ──
    document.getElementById('checkoutForm')?.addEventListener('submit', async e => {
        e.preventDefault();
        if (!STATE.cart.length) { toast('El carrito está vacío'); return; }

        const submitBtn = e.target.querySelector('button[type="submit"]');
        const btnOriginalHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Guardando pedido...';
        }

        const fd = new FormData(e.target);
        const lineasMsg = [];
        const resumenPlano = [];
        let subtotal = 0;
        const arr = [];

        STATE.cart.forEach(it => {
            const s = it.precio * it.qty;
            subtotal += s;
            const medTxt = it.medida ? ` [${it.medida}]` : '';
            lineasMsg.push(`• ${it.qty} x ${it.nombre}${medTxt} — S/ ${s.toFixed(2)}`);
            resumenPlano.push(`${it.qty}x ${it.nombre}${medTxt} (S/ ${s.toFixed(2)})`);
            arr.push({ nombre: it.nombre, qty: it.qty, precio: it.precio, subtotal: s, medida: it.medida || '' });
        });

        let totalFinal = typeof STATE._totalConDescuento === 'number' ? STATE._totalConDescuento : subtotal;
        if (cuponActivo && typeof STATE._totalConDescuento !== 'number') {
            const desc = cuponActivo.tipo === 'porcentaje'
                ? (subtotal * cuponActivo.descuento) / 100
                : Math.min(cuponActivo.descuento, subtotal);
            totalFinal = Math.max(0, subtotal - desc);
        }
        const totalParaBackend = totalFinal > 0 ? Number(totalFinal.toFixed(2)) : Number(subtotal.toFixed(2));

        const payloadPedido = {
            cliente_nombre:    String(fd.get('nombre') || '').trim(),
            telefono:          String(fd.get('telefono') || '').trim(),
            distrito:          String(fd.get('distrito') || '').trim(),
            direccion:         String(fd.get('direccion') || '').trim(),
            modalidad_entrega: String(fd.get('entrega') || '').trim(),
            metodo_pago:       String(fd.get('pago') || '').trim(),
            resumen_items:     resumenPlano.join(' | ') + (cuponActivo ? ` | Cupón: ${cuponActivo.codigo}` : ''),
            total:             totalParaBackend,
        };

        try {
            const res = await fetch(`${CFG.API}/pedidos`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payloadPedido),
                signal: AbortSignal.timeout(10000),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msgErr = Array.isArray(data.detail)
                    ? data.detail.map(d => d.msg).join(', ')
                    : (data.detail || 'No se pudo registrar el pedido en el servidor.');
                throw new Error(msgErr);
            }

            const pedidoId = data.id || Date.now();
            const orders = getOrders();
            orders.unshift({
                id: pedidoId,
                fecha: new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }),
                hora: new Date().toLocaleTimeString('es-PE', { hour12: false }),
                items: arr,
                total: totalFinal,
                cliente: payloadPedido.cliente_nombre,
                telefono: payloadPedido.telefono,
                distrito: payloadPedido.distrito,
                direccion: payloadPedido.direccion,
                entrega: payloadPedido.modalidad_entrega,
                pago: payloadPedido.metodo_pago,
                estado: data.estado || 'Pendiente',
            });
            saveOrders(orders);

            const statEl = document.getElementById('userStatOrders');
            if (statEl) statEl.textContent = orders.length;

            mostrarComprobantePedido({
                id: pedidoId,
                cliente: payloadPedido.cliente_nombre,
                telefono: payloadPedido.telefono,
                distrito: payloadPedido.distrito,
                direccion: payloadPedido.direccion,
                entrega: payloadPedido.modalidad_entrega,
                pago: payloadPedido.metodo_pago,
                items: arr,
                resumen_items: payloadPedido.resumen_items,
                total: totalFinal,
            });

            const msgTexto = [
                `*Nuevo Pedido #${pedidoId} — Floany Visión*`,
                ``,
                ...lineasMsg,
                ...(cuponActivo ? [`Cupón: *${cuponActivo.codigo}* (${cuponActivo.desc})`] : []),
                `*Total:* S/ ${totalFinal.toFixed(2)}`,
                ``,
                `*Cliente:*`,
                `Nombre: ${payloadPedido.cliente_nombre}`,
                `WhatsApp: ${payloadPedido.telefono}`,
                `Distrito: ${payloadPedido.distrito}`,
                `Dirección: ${payloadPedido.direccion}`,
                `Entrega: ${payloadPedido.modalidad_entrega}`,
                `Pago: ${payloadPedido.metodo_pago}`,
            ].join('\n');

            window.open(`https://wa.me/${CFG.WAPP}?text=${encodeURIComponent(msgTexto)}`, '_blank');

            STATE.cart = [];
            saveCart();
            if (cuponActivo) {
                cuponActivo = null;
                document.getElementById('couponAppliedBar').style.display = 'none';
                document.getElementById('couponWrap').style.display = 'flex';
                const inp = document.getElementById('couponInput');
                if (inp) inp.value = '';
            }
            e.target.reset();
            bootstrap.Modal.getInstance(document.getElementById('cartModal'))?.hide();
            toast(`¡Pedido #${pedidoId} guardado y enviado a WhatsApp! 🚀`);
        } catch (err) {
            toast(`❌ ${err.message}`);
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = btnOriginalHtml;
            }
        }
    });

    // ── RASTREO DE PEDIDO EN VIVO (MÚLTIPLES PEDIDOS + CONSTANCIA) ──
    function initTracking() {
        const form = document.getElementById('trackForm');
        if (!form) return;

        form.addEventListener('submit', async e => {
            e.preventDefault();
            const raw = document.getElementById('trackQuery')?.value.trim() || '';
            const q = raw.replace(/^#/, '').trim();
            const box = document.getElementById('trackResult');
            if (!box) return;

            if (!q) {
                box.innerHTML = `<div class="alert alert-warning small mb-0">Ingresa un número de pedido o tu WhatsApp de 9 dígitos.</div>`;
                return;
            }

            box.innerHTML = `<div class="text-center py-3 text-muted small"><span class="spinner-border spinner-border-sm me-2"></span>Consultando pedido...</div>`;

            const qDigits = q.replace(/\D/g, '');
            const coincidePedido = p => {
                if (!p) return false;
                const idMatch = String(p.id ?? p.numero ?? '').trim() === q;
                const telRaw = String(p.telefono ?? p.whatsapp ?? p.celular ?? '').replace(/\D/g, '');
                const telMatch = qDigits.length >= 6 && telRaw.includes(qDigits);
                return idMatch || telMatch;
            };

            let lista = [];
            try {
                const headers = (localStorage.getItem(CFG.KEY_TOKEN) || STATE.user?.token) ? getAuthHeaders() : {};
                const res = await fetch(`${CFG.API}/pedidos`, { headers, signal: AbortSignal.timeout(8000) });
                if (res.ok) {
                    const payload = await res.json();
                    lista = Array.isArray(payload) ? payload : (payload.data || payload.pedidos || []);
                }
            } catch {
                // Si el backend está dormido o requiere auth sin sesión, usamos respaldo local
            }

            const locales = getOrders();
            const combinados = [...lista];
            locales.forEach(loc => {
                if (!combinados.some(r => String(r.id) === String(loc.id))) {
                    combinados.push(loc);
                }
            });

            const encontrados = combinados
                .filter(coincidePedido)
                .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));

            if (!encontrados.length) {
                box.innerHTML = `<div class="alert alert-warning small mb-0">No encontramos pedidos con <strong>${q}</strong>. Revisa tu número de pedido o WhatsApp.</div>`;
                return;
            }

            window._pedidosRastreados = {};
            box.innerHTML = encontrados.map(encontrado => {
                const pid = String(encontrado.id ?? encontrado.numero ?? '—');
                const estado = encontrado.estado || 'Pendiente';
                const badgeMap = {
                    'Pendiente': 'bg-warning text-dark',
                    'En proceso': 'bg-info text-dark',
                    'Entregado': 'bg-success text-white',
                    'Cancelado': 'bg-danger text-white',
                };
                const badgeClass = badgeMap[estado] || 'bg-secondary text-white';
                const totalNum = Number(encontrado.total || 0);

                window._pedidosRastreados[pid] = {
                    id: pid,
                    cliente: encontrado.cliente_nombre || encontrado.cliente || encontrado.nombre || '—',
                    telefono: encontrado.telefono || encontrado.whatsapp || q,
                    distrito: encontrado.distrito || '—',
                    direccion: encontrado.direccion || '—',
                    entrega: encontrado.modalidad_entrega || encontrado.entrega || '—',
                    pago: encontrado.metodo_pago || encontrado.pago || '—',
                    items: Array.isArray(encontrado.items) ? encontrado.items : [],
                    resumen_items: encontrado.resumen_items || '',
                    total: totalNum,
                };

                return `
                    <div class="p-3 rounded-3 border mb-2" style="background:var(--c-mist);">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <strong>Pedido #${pid}</strong>
                            <span class="badge ${badgeClass}">${estado}</span>
                        </div>
                        <div class="small text-muted mb-2">
                            <div><strong>Cliente:</strong> ${encontrado.cliente_nombre || encontrado.cliente || encontrado.nombre || '—'}</div>
                            <div><strong>Entrega:</strong> ${encontrado.modalidad_entrega || encontrado.entrega || '—'} · <strong>Pago:</strong> ${encontrado.metodo_pago || encontrado.pago || '—'}</div>
                            <div><strong>Distrito:</strong> ${encontrado.distrito || '—'}</div>
                            ${encontrado.resumen_items ? `<div class="mt-1"><strong>Detalle:</strong> ${encontrado.resumen_items}</div>` : ''}
                        </div>
                        <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                            <button type="button" class="btn btn-sm btn-outline-primary" onclick="mostrarComprobantePedido(window._pedidosRastreados['${pid}'])">
                                <i class="bi bi-receipt me-1"></i>Ver Constancia
                            </button>
                            <div>
                                <span class="small text-muted me-1">Total</span>
                                <strong style="color:var(--c-ocean);font-size:1.1rem;">S/ ${totalNum.toFixed(2)}</strong>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        });
    }

    // ── CONFIGURADOR DE CRISTALES Y MODAL DETALLE ──
    function setupLensConfig(producto) {
        const wrap = document.getElementById('lensConfigWrap');
        const sel = document.getElementById('detLunaSelect');
        const chk = document.getElementById('detTieneMedida');
        const fields = document.getElementById('detMedidaFields');
        const priceEl = document.getElementById('detPrice');
        if (!wrap || !sel) return;

        const esSol = (producto.tipo || '').toLowerCase().includes('sol');
        wrap.classList.toggle('d-none', esSol);
        sel.value = 'Solo montura';
        if (chk) chk.checked = false;
        if (fields) fields.classList.add('d-none');
        ['detMedidaOD', 'detMedidaOI', 'detMedidaDIP'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });

        sel.onchange = () => {
            const extra = Number(sel.selectedOptions[0]?.dataset.extra || 0);
            if (priceEl) priceEl.textContent = `S/ ${(Number(producto.precio) + extra).toFixed(2)}`;
        };
        if (chk) {
            chk.onchange = () => fields?.classList.toggle('d-none', !chk.checked);
        }
    }

    function initDetalleModal() {
        document.querySelector('#detModal .btn-close')?.addEventListener('click', e => {
            e.preventDefault();
            const modalEl = document.getElementById('detModal');
            if (modalEl && window.bootstrap) {
                const inst = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
                inst.hide();
            }
        });
    }

    window.verDetalle = function (id) {
        const p = STATE.productos.find(x => x.id === id);
        if (!p) return;
        STATE.detProduct = p;
        document.getElementById('detImg').src = p.imagen || '';
        document.getElementById('detName').textContent = p.nombre;
        document.getElementById('detPrice').textContent = `S/ ${Number(p.precio).toFixed(2)}`;
        document.getElementById('detDesc').textContent = p.descripcion || '';
        document.getElementById('detCatBadge').textContent = p.tipo;
        document.getElementById('detSkuBadge').textContent = `SKU: FLO-${String(p.id).padStart(4, '0')}`;
        document.getElementById('detMat').textContent = p.tipo.includes('Sol') ? 'Policarbonato UV400' : 'Acetato Flex / TR90';
        setupLensConfig(p);
        const sb = document.getElementById('detStockBadge');
        if (p.stock === 0) { sb.className = 'badge bg-danger'; sb.textContent = 'Agotado'; }
        else { sb.className = 'badge bg-success'; sb.innerHTML = `<i class="bi bi-check-circle me-1"></i>En Stock (${p.stock})`; }
        const ab = document.getElementById('detAddBtn');
        ab.disabled = p.stock === 0;
        ab.innerHTML = p.stock === 0 ? '<i class="bi bi-x-circle"></i> Sin Stock' : '<i class="bi bi-bag-plus"></i> Añadir al Pedido';
        const fb = document.getElementById('detFavBtn');
        if (fb) {
            const setFavBtn = () => {
                const f = getFavs().some(x => x.id === id);
                fb.innerHTML = `<i class="bi bi-heart${f ? '-fill' : ''}" style="color:${f ? '#e53e3e' : ''}"></i> ${f ? 'En Favoritos' : 'Guardar'}`;
            };
            setFavBtn();
            fb.onclick = () => { toggleFavorito(p.id); setFavBtn(); updateFavBtns(); };
        }
        bootstrap.Modal.getOrCreateInstance(document.getElementById('detModal')).show();
    };
    document.getElementById('detAddBtn')?.addEventListener('click', () => {
        if (!STATE.detProduct) return;
        const sel = document.getElementById('detLunaSelect');
        const chk = document.getElementById('detTieneMedida');
        const luna = sel?.value || 'Solo montura';
        const extra = Number(sel?.selectedOptions[0]?.dataset.extra || 0);
        let medida = '';
        if (chk?.checked) {
            const od = document.getElementById('detMedidaOD')?.value.trim();
            const oi = document.getElementById('detMedidaOI')?.value.trim();
            const dip = document.getElementById('detMedidaDIP')?.value.trim();
            medida = [od ? `OD:${od}` : '', oi ? `OI:${oi}` : '', dip ? `DIP:${dip}` : ''].filter(Boolean).join(' | ');
        }
        agregarAlCarrito(STATE.detProduct.id, { luna, extra, medida });
        bootstrap.Modal.getInstance(document.getElementById('detModal'))?.hide();
    });
    document.getElementById('detWappBtn')?.addEventListener('click', () => {
        if (!STATE.detProduct) return;
        window.open(`https://wa.me/${CFG.WAPP}?text=${encodeURIComponent(`Hola Floany, deseo info del modelo *${STATE.detProduct.nombre}*`)}`, '_blank');
    });

    // ── AUTH ──
    function initAuth() {
        const saved = localStorage.getItem(CFG.KEY_USER);
        if (saved) {
            STATE.user = JSON.parse(saved);
            if (STATE.user?.token) syncTokenStorage(STATE.user.token);
            window.__userLoggedIn = true;
            updateAuthBtn();
        }
        document.getElementById('toRegister')?.addEventListener('click', e => {
            e.preventDefault();
            document.getElementById('loginForm').style.display = 'none';
            document.getElementById('registerForm').style.display = '';
            document.getElementById('authModalTitle').textContent = 'Crear Cuenta';
        });
        document.getElementById('toLogin')?.addEventListener('click', e => {
            e.preventDefault();
            document.getElementById('registerForm').style.display = 'none';
            document.getElementById('loginForm').style.display = '';
            document.getElementById('authModalTitle').textContent = 'Iniciar Sesión';
        });
        document.getElementById('loginForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const err = document.getElementById('loginError'); err.classList.add('d-none');
            try {
                const res = await fetch(`${CFG.API}/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ correo: document.getElementById('loginEmail').value, password: document.getElementById('loginPass').value }),
                    signal: AbortSignal.timeout(60000),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.detail || 'Credenciales incorrectas');
                STATE.user = { nombre: data.nombre, token: data.token, correo: document.getElementById('loginEmail').value };
                localStorage.setItem(CFG.KEY_USER, JSON.stringify(STATE.user));
                syncTokenStorage(data.token);
                window.__userLoggedIn = true; updateAuthBtn();
                bootstrap.Modal.getInstance(document.getElementById('authModal'))?.hide();
                toast(`¡Bienvenido, ${STATE.user.nombre}! 👋`); updateFavBtns();
            } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); }
        });
        document.getElementById('registerForm')?.addEventListener('submit', async e => {
            e.preventDefault();
            const err = document.getElementById('regError'); err.classList.add('d-none');
            try {
                const res = await fetch(`${CFG.API}/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nombre: document.getElementById('regName').value, correo: document.getElementById('regEmail').value, password: document.getElementById('regPass').value }),
                    signal: AbortSignal.timeout(60000),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.detail || 'Error al registrar');
                toast('¡Cuenta creada! Inicia sesión 🎉'); document.getElementById('toLogin').click();
            } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); }
        });
    }

    function updateAuthBtn() {
        const btn = document.getElementById('authBtn'), txt = document.getElementById('authBtnTxt');
        if (!STATE.user) { if (txt) txt.textContent = 'Ingresar'; return; }
        if (txt) txt.textContent = STATE.user.nombre.split(' ')[0];
        if (btn) { btn.removeAttribute('data-bs-toggle'); btn.removeAttribute('data-bs-target'); btn.onclick = () => window.abrirModalUsuario(); }
    }

    // ── MODAL USUARIO ──
    window.abrirModalUsuario = function () {
        if (!STATE.user) { bootstrap.Modal.getOrCreateInstance(document.getElementById('authModal')).show(); return; }
        const n = STATE.user.nombre || 'Usuario';
        const av = document.getElementById('userAvatarBig');
        if (STATE.user?.foto && av) {
            av.innerHTML = `<img src="${STATE.user.foto}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;" alt="foto">`;
            av.style.background = 'transparent';
            av.style.padding = '0';
        } else if (av) {
            av.textContent = n.charAt(0).toUpperCase();
        }
        document.getElementById('userNameBig').textContent = n;
        document.getElementById('userEmailBig').textContent = STATE.user.correo || '';
        document.getElementById('editNombreUser').value = n;
        document.getElementById('editCorreoUser').value = STATE.user.correo || '';
        document.getElementById('userStatFavs').textContent = getFavs().length;
        document.getElementById('userStatOrders').textContent = getOrders().length;
        document.getElementById('userStatRecs').textContent = getRecetas().length;
        switchUserTab('favoritos', document.querySelector('.user-tab'));
        document.getElementById('userModal').classList.add('open');
    };
    window.cerrarModalUsuario = function () { document.getElementById('userModal').classList.remove('open'); };

    window.switchUserTab = function (tab, el) {
        document.querySelectorAll('.user-tab-content').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.user-tab').forEach(t => t.classList.remove('active'));
        document.getElementById('tab-' + tab)?.classList.add('active');
        if (el) el.classList.add('active');
        if (tab === 'favoritos') renderUserFavs();
        if (tab === 'pedidos')   renderUserOrders();
        if (tab === 'recetas')   renderUserRecetas();
    };

    function renderUserFavs() {
        const favs = getFavs(), c = document.getElementById('favList');
        if (!c) return;
        if (!favs.length) { c.innerHTML = '<div class="user-empty"><i class="bi bi-heart"></i><p>No tienes favoritos aún</p><small>Haz clic en el ♡ de cualquier producto</small></div>'; return; }
        c.innerHTML = favs.map(f => `<div class="fav-item"><img class="fav-img" src="${f.imagen || ''}" onerror="this.src='https://images.unsplash.com/photo-1591076482161-42ce6da69f67?w=100&q=60'" alt="${f.nombre}"><div style="flex:1;min-width:0;"><div class="fav-name">${f.nombre}</div><div style="font-size:.75rem;color:var(--c-muted);">${f.tipo}</div><div class="fav-price">S/ ${Number(f.precio).toFixed(2)}</div></div><div class="d-flex flex-column gap-1 align-items-center"><button class="fav-action-btn" onclick="agregarAlCarrito(${f.id});cerrarModalUsuario();" title="Al carrito"><i class="bi bi-bag-plus"></i></button><button class="fav-remove" onclick="toggleFavorito(${f.id});renderUserFavs();" title="Quitar"><i class="bi bi-x-circle-fill"></i></button></div></div>`).join('');
    }

    async function renderUserOrders() {
        let orders = getOrders();
        const c = document.getElementById('pedidosList');
        if (!c) return;
        if (!orders.length) {
            c.innerHTML = '<div class="user-empty"><i class="bi bi-bag"></i><p>No tienes pedidos aún</p><small>Tus compras aparecerán aquí automáticamente</small></div>';
            return;
        }

        try {
            const headers = (localStorage.getItem(CFG.KEY_TOKEN) || STATE.user?.token) ? getAuthHeaders() : {};
            const res = await fetch(`${CFG.API}/pedidos`, { headers, signal: AbortSignal.timeout(6000) });
            if (res.ok) {
                const payload = await res.json();
                const remotos = Array.isArray(payload) ? payload : (payload.data || payload.pedidos || []);
                let huboCambio = false;
                orders = orders.map(local => {
                    const match = remotos.find(r => String(r.id) === String(local.id));
                    if (match && match.estado && match.estado !== local.estado) {
                        huboCambio = true;
                        return { ...local, estado: match.estado };
                    }
                    return local;
                });
                if (huboCambio) saveOrders(orders);
            }
        } catch {
            // Mantenemos copia local si no hay conexión o no hay sesión JWT
        }

        window._pedidosUsuarioCache = {};
        c.innerHTML = orders.map(o => {
            window._pedidosUsuarioCache[o.id] = o;
            return `
            <div class="order-card">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <div>
                        <div style="font-weight:600;font-size:.88rem;">Pedido #${o.id} · ${o.fecha}</div>
                        <div style="font-size:.75rem;color:var(--c-muted);">${o.entrega} · ${o.pago}</div>
                    </div>
                    <span class="order-badge">${o.estado || 'Pendiente'}</span>
                </div>
                <div class="order-items">
                    ${(o.items || []).map(it => `<div class="order-item-row"><span>${it.qty}x ${it.nombre}</span><span>S/ ${Number(it.subtotal).toFixed(2)}</span></div>`).join('')}
                </div>
                <div class="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                    <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" style="font-size:.75rem;" onclick="abrirConstanciaDesdeHistorial('${o.id}')">
                        <i class="bi bi-receipt me-1"></i>Constancia
                    </button>
                    <div class="order-total m-0 p-0 border-0">Total: <strong style="color:var(--c-ocean);">S/ ${Number(o.total).toFixed(2)}</strong></div>
                </div>
            </div>`;
        }).join('');
    }

    window.abrirConstanciaDesdeHistorial = function (id) {
        const o = window._pedidosUsuarioCache[id];
        if (!o) return;
        cerrarModalUsuario();
        mostrarComprobantePedido({
            id: o.id,
            cliente: o.cliente || STATE.user?.nombre || 'Cliente',
            telefono: o.telefono || '—',
            distrito: o.distrito || 'San Juan de Lurigancho',
            direccion: o.direccion || '—',
            entrega: o.entrega,
            pago: o.pago,
            items: o.items || [],
            total: o.total,
        });
    };

    function renderUserRecetas() {
        const recs = getRecetas(), c = document.getElementById('recetasList');
        if (!c) return;
        if (!recs.length) { c.innerHTML = '<div class="user-empty"><i class="bi bi-file-earmark-medical"></i><p>No has subido recetas aún</p><small>Ve a la sección de receta para subir tu prescripción</small></div>'; return; }
        c.innerHTML = recs.map(r => `<div class="receta-card"><i class="bi bi-file-earmark-check-fill" style="color:var(--c-ocean);font-size:1.4rem;"></i><div style="flex:1;"><div style="font-weight:600;font-size:.88rem;">${r.nombre}</div><div style="font-size:.75rem;color:var(--c-muted);">${r.fecha}</div></div><span style="font-size:.72rem;background:#d1ecf1;color:#0c5460;padding:.2rem .7rem;border-radius:50px;font-weight:600;">Cargada</span></div>`).join('');
    }

    window.guardarDatosUsuario = function () {
        const n = document.getElementById('editNombreUser').value.trim();
        if (!n) { toast('Ingresa tu nombre'); return; }
        STATE.user.nombre = n;
        localStorage.setItem(CFG.KEY_USER, JSON.stringify(STATE.user));
        document.getElementById('authBtnTxt').textContent = n.split(' ')[0];
        document.getElementById('userNameBig').textContent = n;
        document.getElementById('userAvatarBig').textContent = n.charAt(0).toUpperCase();
        toast('Datos actualizados ✓');
    };

    window.cerrarSesionUsuario = function () {
        if (!confirm('¿Cerrar sesión?')) return;
        STATE.user = null; window.__userLoggedIn = false;
        localStorage.removeItem(CFG.KEY_USER);
        syncTokenStorage(null);
        const txt = document.getElementById('authBtnTxt'), btn = document.getElementById('authBtn');
        if (txt) txt.textContent = 'Ingresar';
        if (btn) { btn.setAttribute('data-bs-toggle', 'modal'); btn.setAttribute('data-bs-target', '#authModal'); btn.onclick = null; }
        cerrarModalUsuario(); toast('Sesión cerrada'); updateFavBtns();
    };

    document.getElementById('userModal')?.addEventListener('click', function (e) { if (e.target === this) cerrarModalUsuario(); });

    // ── DROPZONE ──
    function initUpload() {
        const zone = document.getElementById('uploadZone'), input = document.getElementById('recetaFile');
        const label = document.getElementById('uploadLabel'), prog = document.getElementById('uploadProgress'), badge = document.getElementById('uploadBadge');
        zone?.addEventListener('click', () => input.click());
        zone?.addEventListener('dragover', e => { e.preventDefault(); zone.style.borderColor = 'var(--c-ocean)'; });
        zone?.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
        zone?.addEventListener('drop', e => { e.preventDefault(); zone.style.borderColor = ''; if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); });
        input?.addEventListener('change', e => { if (e.target.files[0]) handleFile(e.target.files[0]); });
        function handleFile(file) {
            if (label) label.textContent = file.name;
            if (prog) prog.style.display = 'block';
            if (badge) badge.classList.add('d-none');
            setTimeout(() => {
                if (prog) prog.style.display = 'none';
                if (badge) badge.classList.remove('d-none');
                const recs = getRecetas();
                recs.unshift({ nombre: file.name, fecha: new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }) });
                saveRecetas(recs);
                const se = document.getElementById('userStatRecs'); if (se) se.textContent = recs.length;
                toast('Receta cargada ✓');
            }, 1400);
        }
    }

    // ── CHATBOT MEJORADO ──
    function initBot() {
        const toggle = document.getElementById('botToggle');
        const panel  = document.getElementById('botPanel');
        const close  = document.getElementById('botClose');
        const icon   = document.getElementById('botIcon');
        const msgs   = document.getElementById('botMsgs');

        toggle?.addEventListener('click', () => {
            const o = panel.classList.toggle('open');
            if (icon) icon.className = o ? 'bi bi-x-lg' : 'bi bi-chat-dots-fill';
        });

        close?.addEventListener('click', () => {
            panel.classList.remove('open');
            if (icon) icon.className = 'bi bi-chat-dots-fill';
        });

        function appendBotMessage(html) {
            if (!msgs) return;
            msgs.innerHTML += `<div class="bbl bbl-bot">${html}</div>`;
            msgs.scrollTop = msgs.scrollHeight;
        }

        function appendUserMessage(text) {
            if (!msgs) return;
            msgs.innerHTML += `<div class="bbl bbl-user">${text}</div>`;
            msgs.scrollTop = msgs.scrollHeight;
        }

        window.botAccion = function (op) {
            const MAP = {
                catalogo: {
                    user: '🕶️ Ver catálogo',
                    bot: 'Te llevo al catálogo. Puedes filtrar por Gafas de Sol o Lentes de Medida.',
                    fn: () => document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' }),
                },
                receta: {
                    user: '📄 Cotizar receta',
                    bot: 'Sube tu receta en la sección de abajo o envíala directo por WhatsApp:',
                    extra: `<a href="https://wa.me/${CFG.WAPP}?text=${encodeURIComponent('Hola Floany Visión, quiero cotizar una receta médica.')}" target="_blank" class="bot-opt mt-1 d-inline-flex align-items-center gap-1" style="background:var(--c-whatsapp);color:#fff;border:none;"><i class="bi bi-whatsapp"></i> Enviar receta por WhatsApp</a>`,
                    fn: () => document.getElementById('receta')?.scrollIntoView({ behavior: 'smooth' }),
                },
                rastrear: {
                    user: '📦 Rastrear mi pedido',
                    bot: 'Te abro la ventana para consultar tu pedido por número o WhatsApp.',
                    fn: () => {
                        const el = document.getElementById('trackModal');
                        if (el && window.bootstrap) bootstrap.Modal.getOrCreateInstance(el).show();
                    },
                },
                examen: {
                    user: '📅 Agendar examen',
                    bot: 'Atendemos en Av. Las Flores de Primavera 1060, SJL (Lun – Sáb, 9:00 am – 8:00 pm):',
                    extra: `<a href="https://wa.me/${CFG.WAPP}?text=${encodeURIComponent('Hola Floany Visión, deseo agendar una consulta/examen visual en SJL.')}" target="_blank" class="bot-opt mt-1 d-inline-flex align-items-center gap-1" style="background:var(--c-whatsapp);color:#fff;border:none;"><i class="bi bi-whatsapp"></i> Coordinar cita</a>`,
                },
                asesor: {
                    user: '💬 Especialista',
                    bot: 'Te conecto con un especialista de Floany Visión:',
                    extra: `<a href="https://wa.me/${CFG.WAPP}?text=${encodeURIComponent('Hola Floany Visión, necesito asesoría con un especialista.')}" target="_blank" class="bot-opt mt-1 d-inline-flex align-items-center gap-1" style="background:var(--c-ink);color:#fff;border:none;"><i class="bi bi-person-fill"></i> Chatear ahora</a>`,
                },
            };

            const item = MAP[op];
            if (!item) return;

            appendUserMessage(item.user);
            setTimeout(() => {
                appendBotMessage(`${item.bot}${item.extra ? '<br>' + item.extra : ''}`);
                item.fn?.();
            }, 350);
        };
    }

    // ── RELOJ ──
    function initClock() {
        function tick() {
            const n = new Date();
            const c = document.getElementById('liveClock');
            const d = document.getElementById('liveDate');
            if (c) c.textContent = n.toLocaleTimeString('es-PE', { hour12: false });
            if (d) d.textContent = n.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        }
        tick(); setInterval(tick, 1000);
    }

    // ── TOAST ──
    let toastT;
    function toast(msg) {
        const el = document.getElementById('toastMsg'), txt = document.getElementById('toastTxt');
        if (!el || !txt) return;
        txt.textContent = msg;
        el.classList.add('show');
        clearTimeout(toastT);
        toastT = setTimeout(() => el.classList.remove('show'), 2800);
    }

    // ── OBSERVER ──
    function initObserver() {
        if (!window.IntersectionObserver) return;
        const obs = new IntersectionObserver(entries => entries.forEach(e => {
            if (e.isIntersecting) { e.target.style.animation = 'fadeUp .5s ease both'; obs.unobserve(e.target); }
        }), { threshold: 0.1 });
        document.querySelectorAll('.prod-card,.testi-card,.face-card,.cat-banner').forEach(el => obs.observe(el));
    }

    // ── CUENTA REGRESIVA ──
    function initCountdown() {
        const target = new Date();
        target.setDate(target.getDate() + 7);
        target.setHours(23, 59, 59, 0);
        const cdInt = setInterval(tick, 1000);
        function tick() {
            const diff = target - new Date();
            if (diff <= 0) { clearInterval(cdInt); return; }
            const pad = n => String(n).padStart(2, '0');
            const el = id => document.getElementById(id);
            if (el('cdDays'))  el('cdDays').textContent  = pad(Math.floor(diff / 86400000));
            if (el('cdHours')) el('cdHours').textContent = pad(Math.floor((diff % 86400000) / 3600000));
            if (el('cdMins'))  el('cdMins').textContent  = pad(Math.floor((diff % 3600000) / 60000));
            if (el('cdSecs'))  el('cdSecs').textContent  = pad(Math.floor((diff % 60000) / 1000));
        }
        tick();
    }

    // ── CONTADOR ANIMADO ──
    function initCounters() {
        const counters = document.querySelectorAll('.stat-number[data-target]');
        if (!counters.length) return;
        const obs = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                const el = entry.target, target = parseInt(el.dataset.target, 10), suffix = el.dataset.suffix || '';
                const step = 30, inc = target / (2000 / step);
                let current = 0;
                obs.unobserve(el);
                const timer = setInterval(() => {
                    current += inc;
                    if (current >= target) { el.textContent = target + suffix; clearInterval(timer); }
                    else { el.textContent = Math.floor(current) + suffix; }
                }, step);
            });
        }, { threshold: 0.3 });
        counters.forEach(c => obs.observe(c));
    }

    // ── FAQ ──
    window.toggleFaq = function (btn) {
        const item = btn.closest('.faq-item');
        const isOpen = item.classList.contains('open');
        document.querySelectorAll('.faq-item.open').forEach(i => i.classList.remove('open'));
        if (!isOpen) item.classList.add('open');
    };

    // ── QUIZ ──
    const quizAnswers = {};
    const quizTotal = 3;
    window.quizSelect = function (step, val) {
        quizAnswers[step] = val;
        document.querySelectorAll(`#quizStep${step} .quiz-opt`).forEach(b => b.classList.remove('selected'));
        document.querySelector(`#quizStep${step} [data-val="${val}"]`)?.classList.add('selected');
        setTimeout(() => { if (step < quizTotal) quizGoTo(step + 1); else showQuizResult(); }, 400);
    };
    function quizGoTo(step) {
        document.querySelectorAll('.quiz-step').forEach(s => s.classList.remove('active'));
        document.getElementById(`quizStep${step}`)?.classList.add('active');
        document.getElementById('quizProgress').style.width = (((step - 1) / quizTotal) * 100) + '%';
        document.getElementById('quizStepLabel').textContent = `Pregunta ${step} de ${quizTotal}`;
    }
    function showQuizResult() {
        document.querySelectorAll('.quiz-step').forEach(s => s.classList.remove('active'));
        document.getElementById('quizProgress').style.width = '100%';
        document.getElementById('quizStepLabel').textContent = '¡Resultado listo!';
        const uso = quizAnswers[1], estilo = quizAnswers[2], budget = quizAnswers[3];
        let title, desc, img, badge, filtro;
        if (uso === 'sol' || uso === 'estilo') {
            if (estilo === 'sport') { title = 'Sport Wrap Pro'; desc = 'Marco envolvente de policarbonato ultra-resistente. Ideal para actividades al aire libre con máxima protección UV400.'; img = 'https://images.unsplash.com/photo-1508463703616-9929f2aa5acd?auto=format&fit=crop&w=400&q=80'; badge = '🏃 Perfecto para ti'; filtro = 'Gafas de Sol'; }
            else if (estilo === 'clasico') { title = 'Aviador Black Edition'; desc = 'Clásico atemporal con lunas polarizadas. Elegante para cualquier ocasión con protección UV400 certificada.'; img = 'https://images.unsplash.com/photo-1625591342274-013866180be8?auto=format&fit=crop&w=400&q=80'; badge = '🎩 Clásico elegante'; filtro = 'Gafas de Sol'; }
            else { title = 'Urban Cateye Rose'; desc = 'Diseño retro cat-eye moderno con estilo propio. El complemento perfecto para tu look cotidiano.'; img = 'https://images.unsplash.com/photo-1583394293214-0b7db83b7b98?auto=format&fit=crop&w=400&q=80'; badge = '✨ Tu estilo, tu montura'; filtro = 'Gafas de Sol'; }
        } else if (uso === 'trabajo' || uso === 'medida') {
            if (budget === 'alto' || estilo === 'clasico') { title = 'Titanium Round Slim'; desc = 'Montura ultraligera de titanio puro. Sin presión en la nariz, ideal para largas jornadas frente al computador.'; img = 'https://images.unsplash.com/photo-1586984504866-d25e72bb66c7?auto=format&fit=crop&w=400&q=80'; badge = '💎 Alta gama'; filtro = 'Lentes de Medida'; }
            else { title = 'Acetato Flex Square'; desc = 'Marcos cuadrados de acetato flexible con filtro Blue Defense integrado. Ideal para proteger tu visión digital.'; img = 'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?auto=format&fit=crop&w=400&q=80'; badge = '💻 Para tu trabajo'; filtro = 'Lentes de Medida'; }
        } else {
            title = 'Classic Havana Gold'; desc = 'Diseño clásico havana con patillas doradas. Un ícono de la moda óptica que nunca pasa de moda.'; img = 'https://images.unsplash.com/photo-1591076482161-42ce6da69f67?auto=format&fit=crop&w=400&q=80'; badge = '👑 Top recomendado'; filtro = 'Lentes de Medida'; }
        document.getElementById('quizResultBadge').textContent = badge;
        document.getElementById('quizResultTitle').textContent = title;
        document.getElementById('quizResultDesc').textContent = desc;
        document.getElementById('quizResultImg').src = img;
        document.getElementById('quizResultImg').alt = title;
        window._quizFiltro = filtro;
        document.getElementById('quizResult').classList.add('show');
    }
    window.aplicarFiltroQuiz = function () {
        STATE.filtro = window._quizFiltro || 'Todos'; STATE.busqueda = '';
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b.dataset.filter === STATE.filtro));
        const inp = document.getElementById('searchInput'); if (inp) inp.value = '';
        renderProductos(); document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    };
    window.resetQuiz = function () {
        Object.keys(quizAnswers).forEach(k => delete quizAnswers[k]);
        document.getElementById('quizResult').classList.remove('show');
        document.querySelectorAll('.quiz-opt').forEach(b => b.classList.remove('selected'));
        quizGoTo(1);
        document.getElementById('quizProgress').style.width = '0%';
        document.getElementById('quizStepLabel').textContent = 'Pregunta 1 de 3';
    };

    // ── BOTÓN VOLVER ARRIBA & REVEAL ──
    function initBackToTop() {
        const btn = document.getElementById('backToTop');
        if (!btn) return;
        window.addEventListener('scroll', () => btn.classList.toggle('visible', window.scrollY > 400));
    }
    function initReveal() {
        if (!window.IntersectionObserver) return;
        const obs = new IntersectionObserver(entries => entries.forEach(e => {
            if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
        }), { threshold: 0.08 });
        document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
    }

    // ── GOOGLE LOGIN ──
    const GOOGLE_CLIENT_ID = '943009217020-e288botjtslisa8r0m30r46vfj5d6ucc.apps.googleusercontent.com';
    function initGoogleAuth() {
        if (!window.google) { setTimeout(initGoogleAuth, 500); return; }
        window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: handleGoogleResponse, auto_select: false, cancel_on_tap_outside: true });
    }
    window.loginConGoogle = function () {
        if (!window.google) { toast('Error al cargar Google. Recarga la página.'); return; }
        window.google.accounts.id.prompt(notification => {
            if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                const client = window.google.accounts.oauth2.initTokenClient({
                    client_id: GOOGLE_CLIENT_ID, scope: 'email profile',
                    callback: response => { if (response.access_token) fetchGoogleUserInfo(response.access_token); },
                });
                client.requestAccessToken();
            }
        });
    };
    async function handleGoogleResponse(response) {
        try {
            const payload = JSON.parse(atob(response.credential.split('.')[1]));
            await procesarUsuarioGoogle(payload.name, payload.email, payload.picture);
        } catch { toast('Error al iniciar sesión con Google'); }
    }
    async function fetchGoogleUserInfo(accessToken) {
        try {
            const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { Authorization: `Bearer ${accessToken}` } });
            const user = await res.json();
            await procesarUsuarioGoogle(user.name, user.email, user.picture);
        } catch { toast('Error al obtener datos de Google'); }
    }
    async function procesarUsuarioGoogle(nombre, correo, foto) {
        try {
            const loginRes = await fetch(`${CFG.API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ correo, password: `google_${correo}_oauth` }), signal: AbortSignal.timeout(10000) });
            if (loginRes.ok) { const data = await loginRes.json(); guardarSesionGoogle(data.nombre, correo, foto, data.token); return; }
            const regRes = await fetch(`${CFG.API}/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre, correo, password: `google_${correo}_oauth` }), signal: AbortSignal.timeout(10000) });
            if (regRes.ok) {
                const loginRes2 = await fetch(`${CFG.API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ correo, password: `google_${correo}_oauth` }), signal: AbortSignal.timeout(10000) });
                const data2 = await loginRes2.json();
                guardarSesionGoogle(data2.nombre, correo, foto, data2.token);
            }
        } catch { guardarSesionGoogle(nombre, correo, foto, null); }
    }
    function guardarSesionGoogle(nombre, correo, foto, token) {
        STATE.user = { nombre, correo, foto, token, loginMethod: 'google' };
        localStorage.setItem(CFG.KEY_USER, JSON.stringify(STATE.user));
        syncTokenStorage(token);
        const authBtn = document.getElementById('authBtn');
        if (authBtn && foto && !authBtn.querySelector('img')) {
            const imgNav = document.createElement('img');
            imgNav.src = foto;
            imgNav.style.cssText = 'width:28px;height:28px;border-radius:50%;object-fit:cover;margin-right:6px;';
            authBtn.prepend(imgNav);
        }
        window.__userLoggedIn = true;
        updateAuthBtn();
        bootstrap.Modal.getInstance(document.getElementById('authModal'))?.hide();
        toast(`¡Bienvenido, ${nombre}! 👋`);
        updateFavBtns();
    }

    // ── SISTEMA DE RESEÑAS (CONECTADO A API + RESPALDO LOCAL) ──
    const KEY_REVIEWS = 'floany_reviews';
    const DEFAULT_REVIEWS = [
        { id: 1, nombre: 'Carlos Mendoza', producto: 'Floany Visión', rating: 5, texto: 'Excelente atención en San Juan de Lurigancho. Subí mi receta médica, me cotizaron súper rápido por WhatsApp y el producto superó mis expectativas.', fecha: '2026-05-15', verificado: true },
        { id: 2, nombre: 'Ana Lucía Solano', producto: 'Aviador Black Edition', rating: 5, texto: 'Mis gafas de sol polarizadas quedaron increíbles. La web es muy profesional y el proceso de pedido es súper fácil.', fecha: '2026-05-18', verificado: true },
        { id: 3, nombre: 'Jorge Torres', producto: 'Acetato Flex Square', rating: 4, texto: 'Muy buena opción de pago contraentrega. La montura llegó el mismo día. Muy recomendado.', fecha: '2026-05-20', verificado: true },
        { id: 4, nombre: 'María Quispe', producto: 'Titanium Round Slim', rating: 5, texto: 'Los lentes de titanio son increíblemente ligeros. No siento ningún peso. Vale cada sol.', fecha: '2026-05-22', verificado: false },
        { id: 5, nombre: 'Luis Herrera', producto: 'Floany Visión', rating: 4, texto: 'Buena atención y productos de calidad. El chatbot me ayudó a encontrar el modelo ideal para mi rostro.', fecha: '2026-05-24', verificado: false },
    ];
    const RATING_LABELS = { 1: 'Malo 😞', 2: 'Regular 😐', 3: 'Bueno 🙂', 4: 'Muy bueno 😊', 5: 'Excelente ⭐' };
    let reviewsShown = 3;
    let CACHE_REVIEWS = [];

    function _normalizarResena(r = {}) {
        return {
            id: r.id ?? Date.now() + Math.random(),
            nombre: r.nombre || r.autor_nombre || 'Cliente',
            producto: r.producto || 'Floany Visión',
            rating: Number(r.rating ?? r.calificacion ?? 5),
            texto: r.texto || r.comentario || '',
            fecha: r.fecha || r.creado_en || new Date().toISOString().split('T')[0],
            verificado: Boolean(r.verificado ?? r.aprobada ?? false),
        };
    }

    function getReviewsLocal() {
        try {
            const s = localStorage.getItem(KEY_REVIEWS);
            return s ? JSON.parse(s) : DEFAULT_REVIEWS;
        } catch {
            return DEFAULT_REVIEWS;
        }
    }

    function saveReviewsLocal(r) {
        try {
            localStorage.setItem(KEY_REVIEWS, JSON.stringify(r));
        } catch {}
    }

    async function fetchReviewsRemotas() {
        try {
            const res = await fetch(`${CFG.API}/resenas`, { signal: AbortSignal.timeout(7000) });
            if (!res.ok) throw new Error();
            const payload = await res.json();
            const arr = Array.isArray(payload) ? payload : (payload.data || payload.resenas || []);
            if (Array.isArray(arr) && arr.length) {
                CACHE_REVIEWS = arr.map(_normalizarResena);
                saveReviewsLocal(CACHE_REVIEWS);
                return CACHE_REVIEWS;
            }
            if (Array.isArray(arr) && arr.length === 0) {
                CACHE_REVIEWS = [];
                saveReviewsLocal([]);
                return [];
            }
        } catch {
            // Si el backend no tiene /resenas aún o está dormido, usamos respaldo local
        }
        CACHE_REVIEWS = getReviewsLocal().map(_normalizarResena);
        return CACHE_REVIEWS;
    }

    function formatDate(d) {
        const dt = new Date(d);
        if (Number.isNaN(dt.getTime())) return String(d || '');
        return dt.toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
    }

    function starsHTML(rating, size = '.9rem') {
        return Array.from({ length: 5 }, (_, i) => `<i class="bi bi-star${i < rating ? '-fill' : ''}" style="color:${i < rating ? 'var(--c-gold)' : '#ddd'};font-size:${size};"></i>`).join('');
    }

    function renderReviews(reviews = CACHE_REVIEWS) {
        const grid = document.getElementById('reviewsGrid');
        const empty = document.getElementById('reviewsEmpty');
        const loadMore = document.getElementById('loadMoreWrap');
        if (!grid) return;

        updateRatingStats(reviews);

        if (!reviews.length) {
            grid.innerHTML = '';
            if (empty) empty.style.display = 'block';
            if (loadMore) loadMore.style.display = 'none';
            return;
        }

        if (empty) empty.style.display = 'none';
        grid.innerHTML = reviews.slice(0, reviewsShown).map(r => `
            <div class="col-md-6 col-lg-4"><div class="review-card">
                <div class="d-flex align-items-center gap-2 mb-2">
                    <div class="review-avatar">${String(r.nombre || 'C').charAt(0).toUpperCase()}</div>
                    <div>
                        <div class="review-author">${r.nombre}${r.verificado ? '<i class="bi bi-patch-check-fill text-primary ms-1" style="font-size:.8rem;" title="Compra verificada"></i>' : ''}</div>
                        <div class="review-date">${formatDate(r.fecha)}</div>
                    </div>
                </div>
                <div class="d-flex gap-1 mb-2">${starsHTML(r.rating)}</div>
                <p class="review-text">"${r.texto}"</p>
                ${r.producto && r.producto !== 'Floany Visión' ? `<span class="review-product-tag"><i class="bi bi-eyeglasses me-1"></i>${r.producto}</span>` : ''}
            </div></div>`).join('');

        if (loadMore) loadMore.style.display = reviews.length > reviewsShown ? 'block' : 'none';
    }

    function updateRatingStats(reviews) {
        if (!reviews.length) {
            if (document.getElementById('ratingAvg')) document.getElementById('ratingAvg').textContent = '0.0';
            if (document.getElementById('ratingCount')) document.getElementById('ratingCount').textContent = 'Basado en 0 reseñas';
            for (let s = 1; s <= 5; s++) {
                if (document.getElementById(`bar${s}`)) document.getElementById(`bar${s}`).style.width = '0%';
                if (document.getElementById(`pct${s}`)) document.getElementById(`pct${s}`).textContent = '0%';
            }
            return;
        }
        const avg = (reviews.reduce((a, r) => a + Number(r.rating || 0), 0) / reviews.length).toFixed(1);
        if (document.getElementById('ratingAvg')) document.getElementById('ratingAvg').textContent = avg;
        if (document.getElementById('ratingCount')) document.getElementById('ratingCount').textContent = `Basado en ${reviews.length} reseña${reviews.length !== 1 ? 's' : ''}`;
        if (document.getElementById('ratingStarsBig')) document.getElementById('ratingStarsBig').innerHTML = starsHTML(Math.round(parseFloat(avg)), '1.2rem');
        for (let s = 1; s <= 5; s++) {
            const pct = Math.round((reviews.filter(r => Number(r.rating) === s).length / reviews.length) * 100);
            if (document.getElementById(`bar${s}`)) document.getElementById(`bar${s}`).style.width = pct + '%';
            if (document.getElementById(`pct${s}`)) document.getElementById(`pct${s}`).textContent = pct + '%';
        }
    }

    window.mostrarMasResenas = function () {
        reviewsShown += 3;
        renderReviews();
    };

    window.abrirModalResena = function () {
        const select = document.getElementById('reviewProducto');
        if (select && STATE.productos.length) {
            select.innerHTML = '<option value="">Reseña general de Floany Visión</option>' + STATE.productos.map(p => `<option value="${p.nombre}">${p.nombre}</option>`).join('');
        }
        const nombreInput = document.getElementById('reviewNombre');
        if (nombreInput && STATE.user) nombreInput.value = STATE.user.nombre || '';
        document.getElementById('reviewModal')?.classList.add('open');
    };

    window.cerrarModalResena = function () {
        document.getElementById('reviewModal')?.classList.remove('open');
        const txt = document.getElementById('reviewTexto');
        if (txt) txt.value = '';
        const err = document.getElementById('reviewError');
        if (err) err.style.display = 'none';
        const cnt = document.getElementById('charCount');
        if (cnt) cnt.textContent = '0';
        document.querySelectorAll('#starRating input').forEach(i => { i.checked = false; });
        const lbl = document.getElementById('ratingLabel');
        if (lbl) lbl.textContent = '';
    };

    window.enviarResena = async function () {
        const nombre = document.getElementById('reviewNombre')?.value.trim() || '';
        const texto = document.getElementById('reviewTexto')?.value.trim() || '';
        const rating = parseInt(document.querySelector('#starRating input:checked')?.value || 0, 10);
        const producto = document.getElementById('reviewProducto')?.value || 'Floany Visión';
        const errEl = document.getElementById('reviewError');

        if (!nombre) {
            if (errEl) { errEl.textContent = 'Por favor ingresa tu nombre.'; errEl.style.display = 'block'; }
            return;
        }
        if (!rating) {
            if (errEl) { errEl.textContent = 'Por favor selecciona una calificación.'; errEl.style.display = 'block'; }
            return;
        }
        if (!texto || texto.length < 10) {
            if (errEl) { errEl.textContent = 'El comentario debe tener al menos 10 caracteres.'; errEl.style.display = 'block'; }
            return;
        }
        if (errEl) errEl.style.display = 'none';

        const payload = {
            nombre,
            producto,
            rating,
            texto,
            verificado: Boolean(STATE.user),
        };

        try {
            const res = await fetch(`${CFG.API}/resenas`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(8000),
            });
            if (res.ok) {
                const creada = await res.json().catch(() => null);
                const item = _normalizarResena(creada || { ...payload, fecha: new Date().toISOString().split('T')[0] });
                CACHE_REVIEWS.unshift(item);
                saveReviewsLocal(CACHE_REVIEWS);
                reviewsShown = Math.max(reviewsShown, 3);
                renderReviews();
                cerrarModalResena();
                toast('¡Gracias por tu reseña! Ya quedó publicada ⭐');
                return;
            }
        } catch {
            // Si aún no tienes /resenas en FastAPI, guardamos localmente y avisamos
        }

        const localItem = _normalizarResena({ ...payload, id: Date.now(), fecha: new Date().toISOString().split('T')[0] });
        CACHE_REVIEWS.unshift(localItem);
        saveReviewsLocal(CACHE_REVIEWS);
        reviewsShown = Math.max(reviewsShown, 3);
        renderReviews();
        cerrarModalResena();
        toast('Reseña guardada en este equipo (conecta /resenas en tu API para compartirla en otras PCs)');
    };

    document.getElementById('reviewTexto')?.addEventListener('input', function () {
        const cnt = document.getElementById('charCount');
        if (cnt) cnt.textContent = this.value.length;
    });
    document.querySelectorAll('#starRating input').forEach(input => {
        input.addEventListener('change', function () {
            const lbl = document.getElementById('ratingLabel');
            if (lbl) lbl.textContent = RATING_LABELS[this.value] || '';
        });
    });
    document.getElementById('reviewModal')?.addEventListener('click', function (e) {
        if (e.target === this) cerrarModalResena();
    });

    async function initReviews() {
        if (!localStorage.getItem(KEY_REVIEWS)) saveReviewsLocal(DEFAULT_REVIEWS);
        CACHE_REVIEWS = getReviewsLocal().map(_normalizarResena);
        renderReviews();
        await fetchReviewsRemotas();
        renderReviews();
    }

    // ── INIT ──
    function init() {
        buildHero(); initTheme(); initAuth(); initBot(); initUpload(); initClock();
        initDetalleModal(); loadCart(); fetchProductos(); initObserver(); initCountdown();
        initCounters(); initBackToTop(); initReveal(); initGoogleAuth(); initReviews(); initTracking();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();