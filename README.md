# Flexi
Gestor personal de gastos en pesos argentinos. GitHub Pages + IndexedDB.
## Publicación
Settings > Pages > Deploy from a branch > main > / (root).
URL: https://moyapic.github.io/flexi/
## Cámara y comprobantes
Registrar > Tomar foto solicita la cámara trasera en móviles compatibles; Elegir de galería permite seleccionar fotos existentes. Cada gasto admite múltiples fotos JPEG comprimidas. El PDF de tickets contiene una foto por página.
## Sincronización opcional (PC y teléfono)
1. Crear un proyecto en https://supabase.com/dashboard.
2. Ejecutar el archivo supabase.sql una vez en SQL Editor. El esquema aplica RLS para que cada cuenta solo lea y modifique su propia fila.
3. En Authentication, habilitar Email/password y configurar confirmación y URL del sitio https://moyapic.github.io/flexi/.
4. En Settings > API Keys copiar exclusivamente la URL del proyecto y la clave pública publishable (o anon). Nunca usar service_role ni secret.
5. En Flexi > Ajustes > Sincronización, ingresar URL y clave pública en cada dispositivo. Crear la cuenta una sola vez; confirmar correo si se solicita e iniciar sesión con la misma cuenta en ambos.
6. Si ya existen datos distintos en los equipos, exportar copias antes de resolver el conflicto. Se elige una versión completa, no se fusionan automáticamente. Si el segundo equipo está vacío con las categorías iniciales, descarga la nube automáticamente.
La sincronización se intenta tras guardar, cada 15 segundos mientras la app está abierta y al recuperar conexión. No se ejecuta con la app cerrada. Los datos quedan en IndexedDB al cerrar sesión. No usar cuentas distintas en el mismo perfil de navegador. La primera versión sincroniza una instantánea JSON completa (incluidas fotos); para historiales grandes conviene migrar a tablas individuales y Storage privado. No hay cifrado extremo a extremo.
## Copia de seguridad
Exportar JSON regularmente; incluye fotos y datos privados. Importar reemplaza la copia local. Los gastos nunca se suben a GitHub.
## Reportes
Día, semana (lunes a domingo), mes; reportes PDF y PDF independiente de comprobantes. La primera carga requiere conexión para jsPDF. No hay OCR.
