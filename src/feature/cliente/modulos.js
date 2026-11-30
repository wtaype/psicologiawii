// src/feature/cliente/modulos.js
// Registro y configuración compacta del Portal del Paciente (3 Módulos)
import { configurarCliente, getModulosCliente } from '@/negocio.js';

export const moduloDefecto = configurarCliente.moduloDefecto || 'citas';
export const modulos = configurarCliente.modulos || [];

export const getModulosActivos = () => getModulosCliente();
export const getModuloDefecto = () => moduloDefecto;

export const normalizarModulo = (id) => {
  if (!id || id === 'sesiones' || id === 'pedidos' || id === 'agendar' || id === 'direccion' || id === 'modalidad') return 'citas';
  if (id === 'cuenta') return 'perfil';
  if (id === 'recursos' || id === 'soporte') return 'documentos';
  return id;
};

export const esModuloValido = (id) => {
  const norm = normalizarModulo(id);
  return modulos.some(m => m.activo && m.id === norm);
};
