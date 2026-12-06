# Flexi
Gestor personal de gastos en pesos argentinos. GitHub Pages + IndexedDB + Google Drive opcional.
## Publicación
Settings > Pages > Deploy from a branch > main > / (root).
URL: https://moyapic.github.io/flexi/
## Configuración Google Drive
1. Crear un proyecto en Google Cloud Console y habilitar Google Drive API.
2. Configurar Google Auth Platform: Branding, Audience External, agregar la cuenta exclusiva como usuario de prueba, Data Access: drive.appdata, userinfo.email, openid.
3. Clients > Create client > Web application. Authorized JavaScript origins: https://moyapic.github.io (sin /flexi/). No se requiere redirect URI para el modelo de token con ventana emergente.
4. Copiar el Client ID público terminado en .apps.googleusercontent.com. No usar ni compartir client secret.
5. Flexi > Ajustes > Google Drive: ingresar ID y correo exclusivo en ambos dispositivos, conectar y autorizar con la misma cuenta. El correo se guarda localmente, no en el repositorio.
6. Google puede pedir autorización nuevamente al vencer el token o reabrir la aplicación. No se guardan tokens persistentes ni contraseñas.
## Datos
Las copias incluyen gastos, categorías y fotografías. Se almacenan en appDataFolder, invisible desde Mi unidad. Cada cambio sincronizado crea una instantánea completa e inmutable. Las versiones anteriores se conservan; esto consume espacio y conviene limitar el historial o migrar las fotos a objetos independientes en una versión futura. Conflictos requieren elegir la versión a conservar, no se fusionan automáticamente. Exportar copia local antes de resolverlos. No hay cifrado extremo a extremo.
La sincronización funciona mientras la aplicación esté abierta y autorizada. IndexedDB conserva datos sin conexión. Desconectar no borra los datos locales.
## Cámara y reportes
Registrar > Tomar foto solicita la cámara trasera en móviles compatibles; Elegir de galería permite seleccionar fotos existentes. Cada gasto admite múltiples fotos JPEG comprimidas. Día, semana (lunes a domingo), mes; reportes PDF y PDF independiente de comprobantes. La primera carga requiere conexión para jsPDF.
## Privacidad
https://moyapic.github.io/flexi/privacy.html
Los gastos nunca se suben a GitHub. La integración Supabase anterior ya no se carga.

## Flexi 4.0
Movimientos con tipo ingreso o egreso; los gastos anteriores sin tipo se consideran egresos. Saldo del período, comparación gráfica, filtros de categoría y tipo, lista desplazable. Reporte PDF financiero incluye todos los movimientos del período independientemente del filtro de pantalla. Categorías compartidas editables. Divisor de juntadas en partes iguales con ajuste de centavos, sugerencias de transferencias, historial y compartir. Las juntadas no crean movimientos personales automáticamente. El historial se incluye en las copias JSON y en Google Drive. Tema claro, oscuro o sistema guardado localmente. Actualizar todos los dispositivos antes de sincronizar: clientes anteriores no reconocen el historial nuevo.
