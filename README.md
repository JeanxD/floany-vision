# Floany Visión y Salud — Sistema Comercial

Sistema web comercial y API REST para la gestión de catálogo óptico, carrito de compras, pedidos por WhatsApp, reseñas de clientes y panel administrativo con autenticación JWT.

## Integrantes del Equipo
* **Jean José Chávez Barboza** — Backend (FastAPI / Supabase), despliegue en Render y configuración JWT
* **Mayumi Rossi Champi Huamán** — Documentación, trazabilidad de línea base y revisión de historias
* **Jimmy Pérez Espinoza** — Pruebas funcionales (QA), evidencias y gestión del tablero en GitHub Projects

## Infraestructura y Despliegue
* **Frontend:** GitHub Pages (`script.js` v3.3)
* **Backend API:** FastAPI (`app/main.py` v2.1.1) desplegado en Render — `https://floany-vision-1.onrender.com`
* **Documentación Interactiva (Swagger):** `https://floany-vision-1.onrender.com/docs`
* **Base de Datos:** SQLAlchemy (ORM) + Supabase REST API (`resenas_clientes` vía `httpx`)

## Endpoints Principales (`app/main.py` v2.1.1)

| Módulo | Endpoints | Autenticación |
| :--- | :--- | :--- |
| **Estado** | `GET /` | Pública |
| **Autenticación** | `POST /auth/register`, `POST /auth/login` | Pública |
| **Usuarios** | `GET /usuarios`, `DELETE /usuarios/{usuario_id}` | JWT (`Bearer`) |
| **Inventario** | `GET /productos`, `GET /productos/{id}` | Pública |
| **Inventario (CRUD)** | `POST /productos`, `PUT /productos/{id}`, `DELETE /productos/{id}` | JWT (`Bearer`) |
| **Ventas** | `POST /ventas` (Pública) / `GET /ventas` | JWT (`Bearer`) en `GET` |
| **Pedidos** | `POST /pedidos` (Pública) / `GET /pedidos`, `PATCH /pedidos/{id}/estado` | JWT (`Bearer`) en `GET/PATCH` |
| **Proveedores** | `GET/POST/PUT/DELETE /proveedores` | JWT (`Bearer`) |
| **Reseñas (Supabase)** | `GET /resenas`, `POST /resenas` | Pública |
| **Dashboard** | `GET /dashboard/stats` | JWT (`Bearer`) |

## Estado Actual del Sprint 3
* **Done:**
  * `floany-vision #6` — HU-08 Exportación de reportes operativos en PDF
  * `floany-vision #7` — HU-09 Asistente virtual (Chatbot) óptico
  * `floany-vision #15` — HU-11 Reseñas de clientes persistentes en Supabase (`GET/POST /resenas`)
* **In Progress:**
  * `floany-vision #8` — HU-10 Cupones de descuento e historial de recetas
* **Todo:**
  * `floany-vision #13` — Panel administrativo de Pedidos y Proveedores
  * `floany-vision #14` — Protección JWT en endpoints administrativos *(en cierre tras despliegue y prueba en Render)*

## Declaración de Línea Base
El proyecto parte de una **línea base existente (mayo–junio de 2026)** con catálogo, carrito, checkout por WhatsApp y dashboard inicial. Los incrementos del **Sprint 3 (diciembre de 2026)** incorporan persistencia de reseñas en Supabase (`GET/POST /resenas`), protección JWT en endpoints administrativos (`app/main.py` v2.1.1) y sincronización en `script.js` v3.3.

HECHO POR JIMMY PEREZ ESPINOZA
