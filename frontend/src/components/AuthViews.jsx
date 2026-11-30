import React, { useState } from 'react';
import { apiRequest } from '../api';
import ToastAlert from './ToastAlert';

export function LoginView({ onLoginSuccess, setVista }) {
  const [correo, setCorreo] = useState('cliente@fiestaloca.mx');
  const [contrasena, setContrasena] = useState('Fiesta2026!');
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const resp = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ correo, contrasena }),
      });
      onLoginSuccess(resp.token, resp.usuario);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="card" style={{ maxWidth: '460px', margin: '1rem auto' }}>
      <h2 style={{ color: 'var(--brand-primary)', marginTop: 0, textAlign: 'center' }}>
        Bienvenidos a Fiesta Loca
      </h2>
      <p style={{ textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
        Inicia sesión para gestionar reservaciones, inventario o métricas.
      </p>

      <ToastAlert error={error} onClose={() => setError(null)} />

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Correo Electrónico</label>
          <input
            type="email"
            className="form-control"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>Contraseña</label>
          <input
            type="password"
            className="form-control"
            required
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={cargando}>
          {cargando ? 'Validando...' : 'Iniciar Sesión'}
        </button>
      </form>

      <div className="alert alert-info" style={{ marginTop: '1rem', fontSize: '0.82rem' }}>
        <strong>Accesos rápidos de demostración (Clave: Fiesta2026!):</strong>
        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            onClick={() => { setCorreo('cliente@fiestaloca.mx'); setContrasena('Fiesta2026!'); }}>
            Cliente
          </button>
          <button type="button" className="btn btn-outline" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            onClick={() => { setCorreo('colab@fiestaloca.mx'); setContrasena('Fiesta2026!'); }}>
            Colaborador
          </button>
          <button type="button" className="btn btn-outline" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            onClick={() => { setCorreo('dueno@fiestaloca.mx'); setContrasena('Fiesta2026!'); }}>
            Dueño
          </button>
        </div>
      </div>

      <p style={{ textAlign: 'center', marginBottom: 0 }}>
        ¿Nuevo por aquí?{' '}
        <button
          type="button"
          style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: 700, cursor: 'pointer' }}
          onClick={() => setVista('registro')}
        >
          Registrarse
        </button>
      </p>
    </div>
  );
}

export function RegistroView({ onLoginSuccess, setVista }) {
  const [form, setForm] = useState({
    nombre: '',
    correo: '',
    telefono: '',
    contrasena: '',
    repetirContrasena: '',
  });
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.contrasena !== form.repetirContrasena) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    try {
      const resp = await apiRequest('/auth/registro', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onLoginSuccess(resp.token, resp.usuario);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="card" style={{ maxWidth: '480px', margin: '1rem auto' }}>
      <h2 style={{ color: 'var(--brand-primary)', marginTop: 0 }}>Registro de Cliente</h2>
      <ToastAlert error={error} onClose={() => setError(null)} />
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Nombre Completo *</label>
          <input className="form-control" required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
        </div>
        <div className="form-group">
          <label>Correo Electrónico *</label>
          <input type="email" className="form-control" required value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
        </div>
        <div className="form-group">
          <label>Número Telefónico</label>
          <input className="form-control" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
        </div>
        <div className="form-group">
          <label>Contraseña *</label>
          <input type="password" className="form-control" required value={form.contrasena} onChange={(e) => setForm({ ...form, contrasena: e.target.value })} />
        </div>
        <div className="form-group">
          <label>Repita Contraseña *</label>
          <input type="password" className="form-control" required value={form.repetirContrasena} onChange={(e) => setForm({ ...form, repetirContrasena: e.target.value })} />
        </div>
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Registrar</button>
      </form>
      <p style={{ textAlign: 'center', marginBottom: 0, marginTop: '1rem' }}>
        ¿Ya tienes cuenta?{' '}
        <button
          type="button"
          style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: 700, cursor: 'pointer' }}
          onClick={() => setVista('login')}
        >
          Iniciar sesión
        </button>
      </p>
    </div>
  );
}

export function PerfilCambiarContrasenaView({ usuario }) {
  const [contrasenaActual, setContrasenaActual] = useState('');
  const [contrasenaNueva, setContrasenaNueva] = useState('');
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const res = await apiRequest('/auth/cambiar-contrasena', {
        method: 'PUT',
        body: JSON.stringify({ contrasenaActual, contrasenaNueva }),
      });
      setMsg(res.mensaje);
      setContrasenaActual('');
      setContrasenaNueva('');
    } catch (error) {
      setErr(error.message);
    }
  };

  return (
    <div className="card" style={{ maxWidth: '500px', margin: '0 auto' }}>
      <h2 style={{ color: 'var(--brand-primary)', marginTop: 0 }}>Perfil y Seguridad (RF-01)</h2>
      <p><strong>Nombre:</strong> {usuario.nombre}</p>
      <p><strong>Correo:</strong> {usuario.correo}</p>
      <p><strong>Rol:</strong> {usuario.rol}</p>
      <hr style={{ border: 0, borderTop: '1px solid var(--border-color)', margin: '1rem 0' }} />
      <h3>Cambiar Contraseña</h3>
      <ToastAlert mensaje={msg} error={err} onClose={() => { setMsg(null); setErr(null); }} />
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Contraseña Actual</label>
          <input type="password" className="form-control" required value={contrasenaActual} onChange={(e) => setContrasenaActual(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Nueva Contraseña</label>
          <input type="password" className="form-control" required value={contrasenaNueva} onChange={(e) => setContrasenaNueva(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary">Actualizar Contraseña</button>
      </form>
    </div>
  );
}
