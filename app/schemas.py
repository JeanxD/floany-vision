from pydantic import BaseModel, Field, field_validator
from typing import Optional


# ─────────────────────────────────────────
# PRODUCTOS
# ─────────────────────────────────────────
class ProductoBase(BaseModel):
    nombre: str = Field(..., min_length=2, max_length=100, description="Nombre del producto")
    tipo: str = Field(..., description="'Gafas de Sol' o 'Lentes de Medida'")
    precio: float = Field(..., gt=0, description="Precio en soles (mayor a 0)")
    stock: int = Field(..., ge=0, description="Unidades disponibles")
    descripcion: Optional[str] = Field(None, max_length=500, description="Descripción del producto")
    imagen: Optional[str] = Field(None, description="URL o ruta de la imagen")

    @field_validator("tipo")
    @classmethod
    def validar_tipo(cls, v: str) -> str:
        permitidos = {"Gafas de Sol", "Lentes de Medida"}
        if v not in permitidos:
            raise ValueError(f"El tipo debe ser uno de: {', '.join(permitidos)}")
        return v

    @field_validator("precio")
    @classmethod
    def validar_precio(cls, v: float) -> float:
        return round(v, 2)


class Producto(ProductoBase):
    id: int

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# VENTAS
# ─────────────────────────────────────────
class VentaCreate(BaseModel):
    producto_id: int = Field(..., gt=0, description="ID del producto vendido")
    cliente: str = Field(..., min_length=2, description="Nombre del cliente")
    cantidad: int = Field(..., gt=0, description="Cantidad comprada (mínimo 1)")


class Venta(VentaCreate):
    id: int
    total_pagado: float
    fecha: str

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# USUARIOS
# ─────────────────────────────────────────
class UsuarioPublico(BaseModel):
    id: int
    nombre: str
    correo: str

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# PROVEEDORES
# ─────────────────────────────────────────
class ProveedorBase(BaseModel):
    ruc: str = Field(..., min_length=11, max_length=11, description="RUC de 11 dígitos")
    razon_social: str = Field(..., min_length=2, max_length=150, description="Razón social del proveedor")
    telefono: str = Field(..., min_length=6, max_length=25, description="Teléfono o WhatsApp de contacto")
    especialidad: str = Field(..., min_length=2, max_length=100, description="Especialidad (monturas, lunas, etc.)")

    @field_validator("ruc")
    @classmethod
    def validar_ruc(cls, v: str) -> str:
        limpio = v.strip()
        if not limpio.isdigit() or len(limpio) != 11:
            raise ValueError("El RUC debe contener exactamente 11 dígitos numéricos.")
        return limpio


class Proveedor(ProveedorBase):
    id: int

    class Config:
        from_attributes = True


# ─────────────────────────────────────────
# PEDIDOS
# ─────────────────────────────────────────
class PedidoCreate(BaseModel):
    cliente_nombre: str = Field(..., min_length=2, max_length=120)
    telefono: str = Field(..., min_length=6, max_length=25)
    distrito: str = Field(..., min_length=2, max_length=100)
    direccion: str = Field(..., min_length=4, max_length=250)
    modalidad_entrega: str = Field(..., min_length=2, max_length=60)
    metodo_pago: str = Field(..., min_length=2, max_length=60)
    resumen_items: str = Field(..., min_length=2)
    total: float = Field(..., gt=0)

    @field_validator("total")
    @classmethod
    def redondear_total(cls, v: float) -> float:
        return round(v, 2)


class PedidoEstadoUpdate(BaseModel):
    estado: str = Field(..., description="'Pendiente', 'Confirmado', 'Entregado' o 'Cancelado'")

    @field_validator("estado")
    @classmethod
    def validar_estado(cls, v: str) -> str:
        permitidos = {"Pendiente", "Confirmado", "Entregado", "Cancelado"}
        if v not in permitidos:
            raise ValueError(f"Estado inválido. Permitidos: {', '.join(permitidos)}")
        return v


class Pedido(PedidoCreate):
    id: int
    estado: str
    fecha: str

    class Config:
        from_attributes = True