# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Personas que comparten gastos: amigos que salen, compañeros de trabajo, roommates y viajes, sin que un caso mande sobre otro (confirmado). Dos papeles: quien pagó y cobra, y quien debe su parte. Una misma persona alterna entre ambos.

## Product Purpose
Dividir una cuenta en grupo y cobrarla. Quien pagó carga la cuenta, la app calcula cuánto le toca a cada persona, y cada una paga con el QR de quien cobra y avisa. Lo que debe resolverse más rápido al abrir la app es **cobrar una cuenta** (confirmado).

## Positioning
Va de la foto de la boleta al pago confirmado: lee los ítems, reparte cada uno entre quienes lo consumieron, muestra el QR de quien cobra y revisa el comprobante.

## Operating Context
- Se usa en celular y en computadora (confirmado).
- Materiales reales del flujo: boleta, QR de cobro (Yape, Plin, banco), captura del comprobante, link o código de invitación.
- Textos en español. Moneda por defecto S/; también $, US$, Bs y €.

## Capabilities and Constraints
- Tres formas de cargar: foto con OCR, ítems a mano, solo el total en partes iguales.
- Propina proporcional o en partes iguales; los céntimos cuadran con el total.
- Estados de pago: Pendiente, Por confirmar, Pagado, Rechazado. La confirmación final siempre es de quien cobra.
- Invitados sin cuenta, recordatorios y notificaciones dentro de la app.
- Prototipo sin backend: datos en localStorage; el selector "ver como" simula usuarios.
- HTML, CSS y JS sin framework. Sin servicios pagos: OCR con Tesseract.js en el navegador.
- La app no mueve dinero ni consulta al banco. La revisión del comprobante es una ayuda, no una prueba.
- Sin decidir: backend, login y hosting.

## Brand Commitments
- Nombre: Cobrador.
- No debe parecer un banco (confirmado).
- No debe ser lenta ni recargada (confirmado).

## Evidence on Hand
Solo datos de ejemplo en `js/store.js`. No hay usuarios reales, testimonios, métricas ni logo: no inventarlos.

## Product Principles
1. Cobrar primero: crear una cuenta está siempre a un toque.
2. Cada pantalla responde cuánto, a quién y qué sigue.
3. Lo automático siempre se puede corregir a mano.
4. Trato entre conocidos, no entre cliente y banco.
