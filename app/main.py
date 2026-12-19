"""
FLOANY VISIÓN Y SALUD — API BACKEND v2.1.1
FastAPI + SQLAlchemy + JWT (Protección Admin) + Reseñas (Supabase)
"""

import os
from typing import List, Optional
from datetime import datetime, timedelta
import httpx
from fastapi import FastAPI, Depends, HTTPException, status, Query, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr, Field
from passlib.context import CryptContext
import jwt

from app import models, schemas, database

models.Base.metadata.create_all(bind=database.engine)

app = FastAPI(
    title="Floany Visión — API Comercial",
    description="Sistema de ventas, inventario, pedidos, reseñas y autenticación JWT para Floany Visión y Salud.",
    version="2.1.1",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "FloanyVision_JWT_Key_2026_Secure")
ALGORITHM = "HS256"

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_KEY") or os.getenv("SUPABASE_KEY", "")
TABLA_RESENAS = "resenas_clientes"

security = HTTPBearer()


# ─────────────────────────────────────────
# ESQUEMAS AUTH LOCALES Y RESEÑAS
# ─────────────────────────────────────────
class UserRegister(BaseModel):
    nombre: str
    correo: EmailStr
    password: str


class UserLogin(BaseModel):
    correo: EmailStr
    password: str


class ResenaCreate(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=120)
    producto: Optional[str] = Field(default="Floany Visión", max_length=150)
    rating: int = Field(..., ge=1, le=5)
    texto: str = Field(..., min_length=10, max_length=1000)
    verificado: bool = False


# ─────────────────────────────────────────
# HELPERS JWT Y SUPABASE
# ─────────────────────────────────────────
def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expirado. Por favor inicia sesión nuevamente.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido.",
        )


def get_current_user(credentials: HTTPAuthorizationCredentials = Security(security)) -> dict:
    """Valida el token Bearer JWT y retorna el payload del usuario autenticado."""
    return decode_token(credentials.credentials)


def _headers_supabase() -> dict:
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(
            status_code=500,
            detail="Falta configurar SUPABASE_URL o SUPABASE_SERVICE_KEY en el servidor.",
        )
    return {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }


# ─────────────────────────────────────────
# RUTA RAÍZ (Pública)
# ─────────────────────────────────────────
@app.get("/", tags=["Estado"])
def health_check():
    return {
        "status": "ok",
        "sistema": "Floany Visión API v2.1.1 (JWT activo)",
        "fecha": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }


# ─────────────────────────────────────────
# USUARIOS (Protegido con JWT)
# ─────────────────────────────────────────
@app.get("/usuarios", tags=["Usuarios"])
def listar_usuarios(
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Lista todos los usuarios registrados. Requiere JWT."""
    usuarios = db.query(models.Usuario).order_by(models.Usuario.id.desc()).all()
    return [
        {
            "id": u.id,
            "nombre": u.nombre,
            "correo": u.correo,
        }
        for u in usuarios
    ]


@app.delete("/usuarios/{usuario_id}", tags=["Usuarios"])
def eliminar_usuario(
    usuario_id: int,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Elimina un usuario del sistema. Requiere JWT."""
    u = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    db.delete(u)
    db.commit()
    return {"status": "ok", "message": f"Usuario '{u.nombre}' eliminado."}


# ─────────────────────────────────────────
# AUTENTICACIÓN (Pública)
# ─────────────────────────────────────────
@app.post("/auth/register", tags=["Autenticación"])
def registrar_usuario(user: UserRegister, db: Session = Depends(database.get_db)):
    """Registra un nuevo usuario en el sistema."""
    existe = db.query(models.Usuario).filter(models.Usuario.correo == user.correo).first()
    if existe:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El correo ya está registrado.",
        )

    nuevo = models.Usuario(
        nombre=user.nombre.strip(),
        correo=user.correo.lower(),
        password_hashed=pwd_context.hash(user.password),
    )
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return {"status": "ok", "message": f"Cuenta creada para {nuevo.nombre}."}


@app.post("/auth/login", tags=["Autenticación"])
def login_usuario(user: UserLogin, db: Session = Depends(database.get_db)):
    """Autentica al usuario y devuelve un token JWT."""
    db_user = db.query(models.Usuario).filter(models.Usuario.correo == user.correo.lower()).first()

    if not db_user or not pwd_context.verify(user.password, db_user.password_hashed):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo o contraseña incorrectos.",
        )

    payload = {
        "user_id": db_user.id,
        "nombre": db_user.nombre,
        "exp": datetime.utcnow() + timedelta(hours=24),
    }
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    return {"token": token, "nombre": db_user.nombre, "user_id": db_user.id}


# ─────────────────────────────────────────
# INVENTARIO — PRODUCTOS (Lectura pública, escritura JWT)
# ─────────────────────────────────────────
@app.get("/productos", response_model=List[schemas.Producto], tags=["Inventario"])
def listar_productos(
    tipo: Optional[str] = Query(None, description="Filtrar por tipo: 'Gafas de Sol' o 'Lentes de Medida'"),
    busqueda: Optional[str] = Query(None, description="Búsqueda por nombre o descripción"),
    db: Session = Depends(database.get_db),
):
    """Lista todos los productos, con filtros opcionales."""
    query = db.query(models.Producto)
    if tipo:
        query = query.filter(models.Producto.tipo == tipo)
    if busqueda:
        like = f"%{busqueda}%"
        query = query.filter(
            models.Producto.nombre.ilike(like) | models.Producto.descripcion.ilike(like)
        )
    return query.all()


@app.get("/productos/{producto_id}", response_model=schemas.Producto, tags=["Inventario"])
def obtener_producto(producto_id: int, db: Session = Depends(database.get_db)):
    """Obtiene un producto por su ID."""
    p = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    return p


@app.post("/productos", response_model=schemas.Producto, tags=["Inventario"])
def crear_producto(
    producto: schemas.ProductoBase,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Crea un nuevo producto en el catálogo. Requiere JWT."""
    nuevo = models.Producto(**producto.model_dump())
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return nuevo


@app.put("/productos/{producto_id}", response_model=schemas.Producto, tags=["Inventario"])
def actualizar_producto(
    producto_id: int,
    datos: schemas.ProductoBase,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Actualiza un producto existente. Requiere JWT."""
    p = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(p, campo, valor)
    db.commit()
    db.refresh(p)
    return p


@app.delete("/productos/{producto_id}", tags=["Inventario"])
def eliminar_producto(
    producto_id: int,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Elimina un producto del catálogo. Requiere JWT."""
    p = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    db.delete(p)
    db.commit()
    return {"status": "ok", "message": f"Producto '{p.nombre}' eliminado."}


# ─────────────────────────────────────────
# VENTAS (Registro público desde tienda, historial JWT)
# ─────────────────────────────────────────
@app.post("/ventas", response_model=schemas.Venta, tags=["Ventas"])
def realizar_venta(venta: schemas.VentaCreate, db: Session = Depends(database.get_db)):
    """
    Procesa una venta:
    1. Verifica que el producto exista y tenga stock suficiente.
    2. Calcula el total.
    3. Deduce el stock.
    4. Registra la venta en historial.
    """
    p = db.query(models.Producto).filter(models.Producto.id == venta.producto_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Producto no existe en catálogo.")
    if p.stock < venta.cantidad:
        raise HTTPException(
            status_code=400,
            detail=f"Stock insuficiente. Disponible: {p.stock} unidad(es).",
        )

    total = round(p.precio * venta.cantidad, 2)
    p.stock -= venta.cantidad

    nueva_venta = models.Venta(
        producto_id=venta.producto_id,
        cliente=venta.cliente,
        cantidad=venta.cantidad,
        total_pagado=total,
        fecha=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    )
    db.add(nueva_venta)
    db.commit()
    db.refresh(nueva_venta)
    return nueva_venta


@app.get("/ventas", response_model=List[schemas.Venta], tags=["Ventas"])
def listar_ventas(
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Lista el historial completo de ventas. Requiere JWT."""
    return db.query(models.Venta).order_by(models.Venta.id.desc()).all()


# ─────────────────────────────────────────
# PROVEEDORES (Protegido con JWT)
# ─────────────────────────────────────────
@app.get("/proveedores", response_model=List[schemas.Proveedor], tags=["Proveedores"])
def listar_proveedores(
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Lista todos los proveedores registrados. Requiere JWT."""
    return db.query(models.Proveedor).order_by(models.Proveedor.id.desc()).all()


@app.post("/proveedores", response_model=schemas.Proveedor, status_code=status.HTTP_201_CREATED, tags=["Proveedores"])
def crear_proveedor(
    proveedor: schemas.ProveedorBase,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Registra un proveedor validando que el RUC no esté duplicado. Requiere JWT."""
    existe = db.query(models.Proveedor).filter(models.Proveedor.ruc == proveedor.ruc).first()
    if existe:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El RUC ya se encuentra registrado.",
        )

    nuevo = models.Proveedor(
        ruc=proveedor.ruc,
        razon_social=proveedor.razon_social.strip(),
        telefono=proveedor.telefono.strip(),
        especialidad=proveedor.especialidad.strip(),
    )
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return nuevo


@app.put("/proveedores/{proveedor_id}", response_model=schemas.Proveedor, tags=["Proveedores"])
def actualizar_proveedor(
    proveedor_id: int,
    datos: schemas.ProveedorBase,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Actualiza los datos de un proveedor existente. Requiere JWT."""
    prov = db.query(models.Proveedor).filter(models.Proveedor.id == proveedor_id).first()
    if not prov:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado.")

    duplicado = (
        db.query(models.Proveedor)
        .filter(models.Proveedor.ruc == datos.ruc, models.Proveedor.id != proveedor_id)
        .first()
    )
    if duplicado:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El RUC ya pertenece a otro proveedor.",
        )

    prov.ruc = datos.ruc
    prov.razon_social = datos.razon_social.strip()
    prov.telefono = datos.telefono.strip()
    prov.especialidad = datos.especialidad.strip()
    db.commit()
    db.refresh(prov)
    return prov


@app.delete("/proveedores/{proveedor_id}", tags=["Proveedores"])
def eliminar_proveedor(
    proveedor_id: int,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Elimina un proveedor por su ID. Requiere JWT."""
    prov = db.query(models.Proveedor).filter(models.Proveedor.id == proveedor_id).first()
    if not prov:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado.")
    db.delete(prov)
    db.commit()
    return {"status": "ok", "message": f"Proveedor '{prov.razon_social}' eliminado."}


# ─────────────────────────────────────────
# PEDIDOS (Creación pública desde checkout, gestión JWT)
# ─────────────────────────────────────────
@app.post("/pedidos", response_model=schemas.Pedido, status_code=status.HTTP_201_CREATED, tags=["Pedidos"])
def crear_pedido(pedido: schemas.PedidoCreate, db: Session = Depends(database.get_db)):
    """Registra un pedido en estado 'Pendiente' antes de enviarlo por WhatsApp."""
    nuevo_pedido = models.Pedido(
        cliente_nombre=pedido.cliente_nombre.strip(),
        telefono=pedido.telefono.strip(),
        distrito=pedido.distrito.strip(),
        direccion=pedido.direccion.strip(),
        modalidad_entrega=pedido.modalidad_entrega.strip(),
        metodo_pago=pedido.metodo_pago.strip(),
        resumen_items=pedido.resumen_items.strip(),
        total=pedido.total,
        estado="Pendiente",
        fecha=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    )
    db.add(nuevo_pedido)
    db.commit()
    db.refresh(nuevo_pedido)
    return nuevo_pedido


@app.get("/pedidos", response_model=List[schemas.Pedido], tags=["Pedidos"])
def listar_pedidos(
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Lista todos los pedidos registrados. Requiere JWT."""
    return db.query(models.Pedido).order_by(models.Pedido.id.desc()).all()


@app.patch("/pedidos/{pedido_id}/estado", response_model=schemas.Pedido, tags=["Pedidos"])
def actualizar_estado_pedido(
    pedido_id: int,
    payload: schemas.PedidoEstadoUpdate,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Actualiza el estado de un pedido. Requiere JWT."""
    pedido = db.query(models.Pedido).filter(models.Pedido.id == pedido_id).first()
    if not pedido:
        raise HTTPException(status_code=404, detail="Pedido no encontrado.")
    pedido.estado = payload.estado
    db.commit()
    db.refresh(pedido)
    return pedido


# ─────────────────────────────────────────
# RESEÑAS (SUPABASE REST — Públicas)
# ─────────────────────────────────────────
@app.get("/resenas", tags=["Reseñas"])
async def listar_resenas():
    """Lista reseñas aprobadas desde Supabase."""
    url = f"{SUPABASE_URL}/rest/v1/{TABLA_RESENAS}"
    params = {
        "select": "*",
        "aprobada": "eq.true",
        "order": "creado_en.desc",
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(url, headers=_headers_supabase(), params=params)

    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)

    filas = resp.json()
    return [
        {
            "id": f.get("id"),
            "nombre": f.get("autor_nombre", "Cliente"),
            "producto": f.get("producto") or "Floany Visión",
            "rating": f.get("calificacion", 5),
            "texto": f.get("comentario", ""),
            "fecha": str(f.get("creado_en", ""))[:10],
            "verificado": bool(f.get("verificado", f.get("aprobada", False))),
        }
        for f in filas
    ]


@app.post("/resenas", status_code=status.HTTP_201_CREATED, tags=["Reseñas"])
async def crear_resena(payload: ResenaCreate):
    """Registra una nueva reseña en Supabase."""
    url = f"{SUPABASE_URL}/rest/v1/{TABLA_RESENAS}"
    registro = {
        "autor_nombre": payload.nombre.strip(),
        "producto": (payload.producto or "Floany Visión").strip(),
        "calificacion": payload.rating,
        "comentario": payload.texto.strip(),
        "verificado": payload.verificado,
        "aprobada": True,
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(url, headers=_headers_supabase(), json=registro)

    if resp.status_code >= 400:
        raise HTTPException(status_code=resp.status_code, detail=resp.text)

    creada = resp.json()[0] if resp.json() else registro
    return {
        "id": creada.get("id"),
        "nombre": creada.get("autor_nombre", registro["autor_nombre"]),
        "producto": creada.get("producto", registro["producto"]),
        "rating": creada.get("calificacion", registro["calificacion"]),
        "texto": creada.get("comentario", registro["comentario"]),
        "fecha": str(creada.get("creado_en", ""))[:10],
        "verificado": bool(creada.get("verificado", registro["verificado"])),
    }


# ─────────────────────────────────────────
# DASHBOARD / ESTADÍSTICAS (Protegido con JWT)
# ─────────────────────────────────────────
@app.get("/dashboard/stats", tags=["Dashboard"])
def estadisticas(
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """Devuelve estadísticas generales para el panel admin. Requiere JWT."""
    total_productos = db.query(models.Producto).count()
    total_ventas = db.query(models.Venta).count()
    total_usuarios = db.query(models.Usuario).count()

    ventas = db.query(models.Venta).all()
    ingresos = sum(v.total_pagado for v in ventas)

    stock_bajo = db.query(models.Producto).filter(models.Producto.stock <= 2).all()

    return {
        "total_productos": total_productos,
        "total_ventas": total_ventas,
        "total_usuarios": total_usuarios,
        "ingresos_totales": round(ingresos, 2),
        "productos_stock_bajo": [{"id": p.id, "nombre": p.nombre, "stock": p.stock} for p in stock_bajo],
    }