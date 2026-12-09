# MiniApp Frontend

Aplicación web mobile-first con tres herramientas: cálculo de precios, generación de cotizaciones en PDF y publicación de catálogos con códigos QR. Todo el procesamiento de datos se realiza en el navegador y no se requiere registro de usuario.

## Características

- **Calculadora de precios**: cálculo preciso con decimales, múltiples modalidades y exportación a PDF.
- **Cotizaciones**: generación de documentos PDF listos para compartir.
- **Catálogos QR**: creación de catálogos, importación/exportación en JSON y página pública independiente por catálogo.
- **Descargas en el cliente**: los archivos se generan y descargan en el navegador, sin almacenar datos personales.
- **Interfaz adaptable** diseñada para pantallas pequeñas y bajo consumo de datos.

## Stack

- React 19 y TypeScript
- Vite 8
- Tailwind CSS 4
- Decimal.js para cálculos monetarios
- pdf-lib y qrcode para la generación de archivos
- Vitest y Testing Library para pruebas
- ESLint para análisis estático

## Estructura

```text
src/
  features/     # calculadora, cotizaciones y catálogos
  components/   # componentes compartidos
  lib/          # utilidades: dinero, API, PDF, QR
  test/         # configuración y helpers de pruebas
public/         # recursos estáticos y reglas de redirección
viewer.html     # visor estático de archivos generados en el cliente
```

## Requisitos

- Node.js >= 20.19
- pnpm

## Puesta en marcha

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

La aplicación queda disponible en `http://localhost:5173`.

## Scripts

| Comando | Descripción |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` | Comprobación de tipos y build de producción en `dist/` |
| `pnpm preview` | Sirve localmente el build generado |
| `pnpm test` | Pruebas unitarias con Vitest |
| `pnpm lint` | Análisis estático con ESLint |

## Configuración

Las variables de entorno se leen desde `.env.local`, que está ignorado por Git. Copia `.env.example` como punto de partida y ajusta la URL base de la API según el entorno.

Cualquier variable con prefijo `VITE_` se incluye en el bundle del navegador: no coloques credenciales ni secretos en este proyecto.

## Calidad

```bash
pnpm test
pnpm lint
pnpm build
```

## Despliegue

`pnpm build` genera un sitio estático en `dist/`, compatible con hosting estático. Las rutas públicas de catálogo requieren una redirección al `index.html` en el proveedor de hosting.

## Privacidad

No hay cuentas de usuario ni historial persistente. Los cálculos y la generación de archivos ocurren en el navegador, y las credenciales del servicio de pagos nunca forman parte de este frontend.
