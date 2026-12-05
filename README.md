# Flexi
Gestor personal de gastos en pesos argentinos. HTML estático, sin backend.
## Publicación
En Settings > Pages, seleccionar Deploy from a branch, main, / (root). GitHub Pages para repositorios privados requiere un plan compatible; no cambiar la visibilidad sin evaluar privacidad.
## Datos
IndexedDB guarda gastos y fotos en el navegador. No se suben al repositorio. No existe sincronización entre equipos. Exportar copias JSON regularmente desde Ajustes; importar reemplaza los datos locales. Las copias contienen información privada.
## Uso
Registrar gastos, editar categorías, consultar día/semana (lunes a domingo)/mes, descargar reportes PDF y un PDF independiente de comprobantes. La primera carga requiere conexión para la biblioteca jsPDF; se intenta almacenar para uso offline. Las fotos se comprimen a JPEG. No hay OCR.
