from sqlalchemy import Column, Integer, String, Float, ForeignKey, Text
from app.database import Base


class Producto(Base):
    __tablename__ = "productos"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100))
    tipo = Column(String(50))
    precio = Column(Float)
    stock = Column(Integer)
    descripcion = Column(String(500))
    imagen = Column(String(500), nullable=True)


class Venta(Base):
    __tablename__ = "ventas"

    id = Column(Integer, primary_key=True, index=True)
    producto_id = Column(Integer, ForeignKey("productos.id"))
    cliente = Column(String(100))
    cantidad = Column(Integer)
    total_pagado = Column(Float)
    fecha = Column(String(50))


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    correo = Column(String(100), unique=True, index=True, nullable=False)
    password_hashed = Column(String(255), nullable=False)


class Proveedor(Base):
    __tablename__ = "proveedores"

    id = Column(Integer, primary_key=True, index=True)
    ruc = Column(String(11), unique=True, index=True, nullable=False)
    razon_social = Column(String(150), nullable=False)
    telefono = Column(String(25), nullable=False)
    especialidad = Column(String(100), nullable=False)


class Pedido(Base):
    __tablename__ = "pedidos"

    id = Column(Integer, primary_key=True, index=True)
    cliente_nombre = Column(String(120), nullable=False)
    telefono = Column(String(25), nullable=False)
    distrito = Column(String(100), nullable=False)
    direccion = Column(String(250), nullable=False)
    modalidad_entrega = Column(String(60), nullable=False)
    metodo_pago = Column(String(60), nullable=False)
    resumen_items = Column(Text, nullable=False)
    total = Column(Float, nullable=False)
    estado = Column(String(30), default="Pendiente", nullable=False)
    fecha = Column(String(50), nullable=False)