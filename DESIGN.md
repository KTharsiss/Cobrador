---
name: Cobrador
description: Dividir una cuenta y cobrarla, con el lima siempre señalando qué hacer
colors:
  ink: "#10281e"
  lime: "#c9f24b"
  lime-hover: "#bbe636"
  surface: "#ffffff"
  pale: "#f1f6ef"
  pale-strong: "#e4ede1"
  muted: "#54675d"
  on-ink: "#c3d4ca"
  line: "#dfe8e1"
  field: "#84978c"
  green: "#0b7a46"
  amber: "#a5420a"
  blue: "#2257b8"
  red: "#b3231f"
typography:
  display:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "54px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.45
  label:
    fontFamily: "Onest, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.45
rounded:
  control: "12px"
  block: "24px"
  chip: "22px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "20px"
  lg: "28px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
  button-primary-hover:
    backgroundColor: "{colors.lime-hover}"
  button-secondary:
    backgroundColor: "{colors.pale-strong}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 18px"
  hero:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.block}"
    padding: "30px 32px"
  panel:
    backgroundColor: "{colors.pale}"
    textColor: "{colors.ink}"
    rounded: "{rounded.block}"
    padding: "20px"
---

# Design System: Cobrador

## Overview

**Creative North Star: "Lima eléctrica"**

Estructura limpia y familiar, con contraste alto y una sola chispa. El verde casi negro da peso a los montos; el lima señala la acción. El resto es blanco, verde muy pálido y líneas finas.

**Key Characteristics:**
- Montos grandes, texto breve.
- Listas con líneas finas; paneles solo para lo que pide una acción.
- El estado de cada persona se entiende sin depender del color.

## Colors

### Primary
- **Verde noche** (#10281e): texto, bloque de saldos, navegación activa, mensajes breves.
- **Lima eléctrica** (#c9f24b): botones de acción principal y selección de texto.

### Neutral
- **Verde pálido** (#f1f6ef): navegación lateral y paneles.
- **Pálido firme** (#e4ede1): botones secundarios.
- **Musgo** (#54675d): texto secundario.
- **Línea** (#dfe8e1) y **campo** (#84978c): separadores y bordes de campos.

Verde, ámbar, azul y rojo son de estado: pagado o te deben, pendiente o debes, por confirmar, rechazado o error.

**The Lime Acts Rule.** El lima solo marca lo que se puede hacer ahora; nunca decora ni indica estado. Encima lleva texto verde noche, nunca blanco.

## Typography

**Display y Body Font:** Onest, servida desde `assets/fonts/`.

### Hierarchy
- **Display** (700, 54px en computadora, 38px en celular): saldo principal.
- **Headline** (700, 36px / 30px): título de pantalla.
- **Title** (700, 20px): secciones.
- **Body** (500, 16px): texto, con un máximo de 65ch en párrafos.
- **Label** (500, 14px): datos secundarios. La barra inferior usa 12px.

Los montos usan cifras tabulares y no se parten en dos líneas.

## Layout

Desde 960px: navegación lateral de 232px y contenido de hasta 1120px. Desde 1200px: si hay una acción, panel derecho de 320px. Formularios y avisos: hasta 760px. Por debajo: una columna de hasta 680px y barra inferior con + central. Al crear una cuenta, la barra inferior desaparece y las acciones quedan fijas abajo.

## Elevation & Depth

Sistema plano: la profundidad sale del tono. Solo el mensaje breve tiene sombra (`0 8px 28px rgba(16, 40, 30, .28)`).

## Shapes

Controles de 12px, bloques y paneles de 24px, personas en círculo y opciones de persona en cápsula.

## Components

### Buttons
Mínimo 44px de alto, 48px por defecto. Principal en lima, secundario en pálido. Al presionar se reducen apenas.

### Inputs / Fields
Fondo blanco, borde de 1px, 48px de alto. Con foco, contorno verde noche de 2px.

### Navigation
Inicio, Grupos, Avisos y Perfil. En computadora, Cobrar una cuenta aparece debajo cuando la pantalla no lo tiene. Activo: fondo verde noche en la lateral; ícono y texto más gruesos en la inferior.

### Persona
Círculo con inicial. **Lleno:** pagó. **Contorno:** avisó y falta confirmar. **Punteado:** falta. Al confirmar un pago, el contorno se llena con el color de la persona (0.7s). Es el único movimiento expresivo.

## Do's and Don'ts

### Do:
- **Do** mantener Cobrar una cuenta a un toque.
- **Do** mostrar con texto el estado y el monto junto a las personas.
- **Do** ordenar primero lo que espera una acción.

### Don't:
- **Don't** usar lima en textos, estados o adornos.
- **Don't** poner tarjetas dentro de paneles.
- **Don't** parecer un banco ni recargar las pantallas.
