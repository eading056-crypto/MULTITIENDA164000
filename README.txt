MULTITIENDA 1640 - TIENDA REAL CON SUPABASE + WHATSAPP

Esta versión YA NO USA localStorage para productos.
La tienda está preparada para producción con:

- Tienda pública estilo Zara.
- Panel dueño con login real de Supabase Auth.
- Carga real de productos.
- Carga real de fotos a Supabase Storage.
- Productos guardados en base de datos.
- Pedidos guardados en base de datos.
- Botón de compra por WhatsApp a 0971 289108.
- Carrito para clientes.
- Panel de pedidos.

PASOS PARA ACTIVAR:
1. Crear proyecto en Supabase.
2. Ir a SQL Editor y ejecutar database.sql completo.
3. Ir a Authentication > Users y crear el usuario dueño.
4. Ir a Project Settings > API y copiar:
   - Project URL
   - anon public key
5. Abrir config.js y pegar esos dos datos.
6. Subir esta carpeta a Vercel.
7. Entrar a admin.html con el usuario dueño y cargar productos reales.

IMPORTANTE:
- El pedido se finaliza por WhatsApp.
- El pedido también queda guardado en Supabase.
- El stock no se descuenta automáticamente al enviar WhatsApp porque la compra se confirma hablando con el cliente.
- Cuando confirmes una venta, entrás al panel y ajustás el stock.
- El pago con tarjeta queda para la siguiente etapa.

Vercel:
Framework Preset: Other
Build Command: echo "No build needed"
Output Directory: .
Install Command: echo "No install needed"


NUEVO: EDITAR LA TIENDA DESDE EL PANEL
Ahora el panel dueño incluye:
- Editar portada principal.
- Cambiar título, subtítulo y botón.
- Subir imagen de portada.
- Agregar ofertas.
- Agregar sorteos.
- Agregar banners o novedades.
- Mostrar u ocultar promociones.
- Editar y eliminar promociones.

También se actualizaron las tablas:
- site_sections
- promotions

Si ya habías ejecutado database.sql antes, volvé a ejecutar este database.sql actualizado en Supabase SQL Editor.
