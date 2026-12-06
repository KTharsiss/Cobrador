# Cobrador · prototipo navegable

App web para dividir cuentas en grupo: quien pagó carga la boleta, la app reparte y cada persona
paga con el QR del dueño y confirma su pago.

> Prototipo **sin backend**: los datos viven en el `localStorage` del navegador.
> El OCR usa [Tesseract.js](https://github.com/naptha/tesseract.js) (gratis, open source, corre en el navegador).

## Cómo correrlo

Desde esta carpeta:

```powershell
python scripts/serve.py
```

y abre <http://localhost:8080>.

Se necesita internet la primera vez: Tesseract descarga su motor y el idioma español (~10 MB) desde un CDN.
Luego el navegador los deja en caché.

## Qué se puede probar

- **Selector “ver como”** (arriba en el celular, abajo a la izquierda en la computadora): cambia de usuario para simular a cada persona del grupo.
- **Inicio**: cuánto te deben / cuánto debes, cobrar una cuenta y tus cuentas, primero las que esperan algo de ti.
- **Personas en cada cuenta**: círculo lleno = pagó, contorno = por confirmar, punteado = falta.
- **Grupos**: crear, unirse con código, miembros, link de invitación (`#/join/CODIGO`), lista de cuentas con avance de pagos.
- **Nueva cuenta**, de 3 formas:
  1. **Foto de la boleta → OCR** → ítems editables (compara con el TOTAL detectado). Hay una boleta de ejemplo.
  2. **Ítems a mano**.
  3. **Solo el total** en partes iguales.

  Cada cuenta lleva el **día en que se pagó**: hoy por defecto, o el que se lea en la boleta.
- **Reparto**: cada ítem se asigna a una o varias personas; propina proporcional o en partes iguales.
  Los céntimos se reparten para que la suma cuadre exacto con el total.
- **Cobro**: QR del que pagó (se sube desde el perfil o al crear la cuenta).
- **Pago**: el deudor adjunta comprobante (opcional) → el OCR verifica monto y nombre del destinatario.
  Con capturas de **Yape** también revisa que el pago no sea anterior al día de la cuenta y que el número de operación no se haya usado en otro pago →
  “Confirmar que pagué” notifica al dueño, que **confirma o rechaza**.
- **Notificaciones** dentro de la app, y **recordatorios** a pendientes.
- **Invitado sin cuenta**: desde un link de invitación se puede entrar solo con el nombre.

## Estructura

```
index.html        entrada; carga Tesseract.js desde CDN
css/styles.css    estilos (celular y computadora)
assets/fonts/     tipografía Onest
js/calc.js        reparto, totales y balances
js/store.js       datos de ejemplo + persistencia en localStorage
js/ocr.js         OCR (Tesseract.js) e interpretación de boletas y comprobantes
js/app.js         vistas, rutas (#/...) y acciones
```

## Limitaciones conocidas (es un bosquejo)

- Sin servidor: no hay cuentas reales, ni sincronización entre dispositivos, ni notificaciones push.
- El OCR de Tesseract funciona bien con fotos rectas y nítidas; con boletas arrugadas o térmicas
  desgastadas falla más. Por eso los ítems siempre se pueden editar antes de repartir.
- La validación del comprobante es una **ayuda**, no una prueba: una captura se puede editar. La confirmación
  final siempre la da el dueño de la cuenta.
- Los QR de ejemplo son decorativos (no escaneables).
