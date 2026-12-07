# Orinoco Procura AI

Prototipo funcional para evaluar cotizaciones de procura industrial de un generador eléctrico. Combina un **motor determinista auditable** con un **adaptador opcional de IA** que nunca decide la adjudicación.

El caso base viene precargado en la interfaz y funciona **sin API key, sin conexión a servicios de IA y con cero gasto de tokens**:

| Cotización | Potencia original | Precio | Entrega | Garantía | Resultado determinista |
| --- | --- | --- | --- | --- | --- |
| A | 1.200 kW COP | USD 185.000 | 21 días | 12 meses | **Comparable - Mejor Opción** |
| B | 1.500 kVA PRP | USD 160.000 | 14 días | No indicada | **No Comparable (kVA PRP)**: no se asume equivalencia |
| C | 1.250 kW COP | EUR 170.000 → **USD 187.000** | 35 días | No indicada | **Comparable - Incompleta** |
| A2 | Copia exacta de A | USD 185.000 | 21 días | 12 meses | **Duplicado Excluido** |

La conclusión base es: **A es la mejor opción comparable y completa hasta el momento**, pero se recomienda pedir aclaración técnica a B y aclaración de garantía a C antes de adjudicar.

## Inicio rápido

Tres pasos, sin API key:

```bash
npm install
npm run dev
# Abrir http://localhost:3000 en el navegador
```

También puedes verificar el motor y la calidad del proyecto:

```bash
npx vitest run
npm run lint
npm run build
```

## Arquitectura híbrida

La separación es deliberada: la IA puede ayudar a **leer** o **redactar**, pero no puede calcular, convertir monedas ni decidir equivalencias de ingeniería.

```text
UI (React + shadcn/ui)
        │ POST /api/analyze
        ▼
API Route (Zod)
        │
        ├── src/lib/ai/          Adaptador OPCIONAL: extracción/redacción
        │                        con JSON validado por Zod y snippets literales
        │
        └── src/lib/procurement/ Motor DETERMINISTA y puro:
                                 parser → copias → duplicados → faltantes
                                 → conversión EUR/USD → regla kW COP
                                 → ranking → auditoría → borradores → Markdown
```

### Capa determinista: `src/lib/procurement/`

- `schemas.ts`: contratos Zod y tipos de cotización, evidencia, comparación, auditoría, borradores y metadatos de ejecución.
- `parser.ts`: segmentación, números locales (`1.200`, `1,200`, `185.000`), potencia/unidad/régimen, precio/moneda, entrega, garantía y referencias de copia.
- `validator.ts`: huella normalizada con FNV-1a y detección explícita de campos faltantes.
- `comparator.ts`: conversión EUR→USD con redondeo a centavos, bloqueo estricto de potencia y ranking.
- `audit.ts`: bitácora de seis tipos de decisión (`EXTRACTION`, `DEDUPLICATION`, `VALIDATION`, `CURRENCY_CONVERSION`, `POWER_RULE`, `RECOMMENDATION`).
- `drafts.ts`: borradores `DRAFT_ONLY` para proveedores con faltantes o bloqueos.
- `report.ts`: reporte Markdown reproducible.
- `engine.ts`: orquestación síncrona. **No contiene `fetch`, LLMs ni imports de React/Next.**

Cada dato extraído conserva `{ value, rawSnippet, sourceId, sourceLabel }`. Las cotizaciones que son copia explícita heredan los valores de su fuente original y dejan una evidencia `copyOf`, además de la evidencia de cada campo con el `sourceId` real.

### Reglas de negocio que no se negocian

1. **No se convierte kVA a kW.**
2. **No se asume PRP o ESP equivalente a COP.**
3. Solo entran al ranking las cotizaciones con potencia numérica en **kW COP** y potencia `>= minKwCop`.
4. Una cotización en kW COP por debajo del mínimo recibe un estado explícito **`BELOW_MIN_POWER`**, distinto de `NOT_COMPARABLE_POWER_UNIT`, y una entrada propia en la auditoría.
5. La moneda se normaliza con el tipo de cambio configurado; C se convierte exactamente a `170.000 × 1.10 = 187.000 USD`.
6. A2 se detecta por referencia explícita de copia y por huella normalizada; queda fuera del ranking.
7. B se muestra con su precio USD informativo, pero **no puede declararse más barata comparable ni ganadora**.
8. Los cálculos se redondean a centavos para evitar artefactos de punto flotante.

### Capa de IA: `src/lib/ai/`

- Usa `fetch` estándar, sin SDKs pesados.
- Detecta `OPENAI_API_KEY`, `GEMINI_API_KEY` y `OPENROUTER_API_KEY`. La prioridad por defecto es OpenAI → Gemini → OpenRouter; `AI_PROVIDER` permite forzar `openai`, `gemini` u `openrouter`.
- La IA solo puede **completar campos que el parser determinista no pudo extraer**. Cada valor propuesto se acepta únicamente si su `rawSnippet` aparece literalmente en el texto fuente. Nunca sobrescribe una extracción determinista.
- También puede refinar el tono de los borradores en una llamada adicional, conservando las preguntas obligatorias y el estado `DRAFT_ONLY`.
- La IA nunca hace conversiones, aritmética de ranking ni decisiones de equivalencia.
- Los prompts son cortos y la salida es JSON estructurado validado con Zod.

## Configuración opcional de IA

Sin claves, la aplicación funciona al 100 % en modo determinista. Para habilitar la IA:

```bash
cp .env.example .env.local
# Edita .env.local y completa OPENAI_API_KEY, GEMINI_API_KEY u OPENROUTER_API_KEY
```

`.env.example` se versiona con valores vacíos; las claves reales quedan fuera de Git. Puedes forzar la conexión inicial con `AI_PROVIDER=openai|gemini|openrouter` y definir modelos alternativos para el modo automático con `OPENAI_MODEL`, `GEMINI_MODEL` u `OPENROUTER_MODEL`. Sin overrides, cada conexión usa su modelo más reciente del catálogo.

### Selección de conexión, modelo y razonamiento

Cuando eliges **Con IA**, la app muestra una barra discreta con la conexión activa, por ejemplo `OpenAI directo · Luna · Medio`. Al abrirla puedes elegir:

- **Conexión / clave**: solo aparecen las conexiones con clave configurada:
  - `OpenAI directo` → usa `OPENAI_API_KEY`.
  - `Gemini directo` → usa `GEMINI_API_KEY`.
  - `OpenRouter` → usa `OPENROUTER_API_KEY` y permite además Anthropic y DeepSeek.
- **Proveedor/modelo**:
  - OpenAI directo: Luna (`gpt-6-luna`), Terra (`gpt-6.1-terra`), Sol (`gpt-6.2-sol`).
  - Gemini directo: Hydrogen (`gemini-4-hydrogen`), Neon (`gemini-4-neon`).
  - OpenRouter: OpenAI, Gemini, Anthropic (Haiku/Sonnet/Opus 5.5) y DeepSeek (V4.1 Flash), con aliases actuales.
- **Razonamiento**: solo se muestran los niveles admitidos por el modelo y la conexión seleccionada.

Con varias claves configuradas, la conexión se elige explícitamente y el resumen siempre indica qué clave se está usando: `OpenAI directo`, `Gemini directo` u `OpenRouter`. La conexión inicial sigue la prioridad OpenAI → Gemini → OpenRouter, salvo que `AI_PROVIDER` indique otra disponible. Elegir una conexión/modelo en la UI prevalece sobre esas variables de entorno.



En la UI puedes elegir:

- **Sin IA**: no se llama a ningún proveedor y el costo es `0`.
- **Con IA**: si no hay configuración válida, si el proveedor falla, si se agota el timeout o si la respuesta no valida contra Zod, el sistema continúa automáticamente sin IA. La UI explica en lenguaje simple qué ocurrió, muestra el método usado y el costo estimado.

## Seguridad, manejo de errores y costos

### Seguridad

- **Human-in-the-Loop:** no existe envío real de correos, SMTP, Resend ni endpoint de envío. Los borradores son objetos `DRAFT_ONLY` editables y requieren revisión y envío manual.
- **Sin secretos en el repositorio:** `.env*` está ignorado y `.env.example` contiene únicamente claves vacías. La API key nunca se serializa al cliente.
- **Validación de entrada y salida:** el endpoint usa Zod, limita el texto a 20.000 caracteres y valida el análisis completo. Los errores internos se devuelven sanitizados.
- **Trazabilidad:** cada campo muestra un snippet literal y su fuente. Las filas de la tabla permiten expandir el texto original.
- **Prompt injection:** el texto de las cotizaciones se trata como dato delimitado; la IA no tiene herramientas ni capacidad de ejecutar acciones. Aun así, toda salida se valida y se exige coincidencia literal para aceptar un campo.

### Errores y confiabilidad

- No se asumen equivalencias eléctricas: `kVA PRP` y `kW COP` son magnitudes distintas para este prototipo. B queda bloqueada aunque su precio sea menor.
- El input acepta texto libre con o sin etiquetas `Cotización/Proveedor`. Los bloques separados por líneas en blanco se tratan como cotizaciones independientes.
- Si el texto no contiene ninguna señal de cotización (potencia en kW/kVA, precio con moneda o referencia de copia), no se crea una cotización fantasma. La UI muestra una guía con ejemplo y **no llama a la IA**, evitando tokens y costos innecesarios.
- No se inventan garantías: una ausencia de mención y una frase como “garantía no indicada” se reportan como faltantes con evidencias diferentes.
- Los duplicados se detectan por referencia explícita y por huella normalizada, con comparación de la clave completa para reducir colisiones.
- Si la IA falla, el parser y las plantillas deterministas siguen funcionando. El análisis nunca falla por culpa de la IA.
- El motor es reproducible: los tests inyectan una fecha fija y no realizan llamadas externas.

### Costos

- **Cero tokens** en parsing, deduplicación, validación, conversión de moneda, ranking, auditoría, borradores base y reporte.
- La IA es opcional y acotada a dos llamadas cortas como máximo: una de extracción y otra de refinamiento de borradores.
- Se registran tokens de entrada/salida, modelo, proveedor, duración y **costo estimado** en `executionMeta` y en el reporte. En OpenRouter, si la respuesta incluye `usage.cost`, se usa el costo devuelto por el proveedor.
- Las tarifas usadas como respaldo son estimaciones configurables en código y pueden variar según el proveedor y el modelo. No sustituyen la facturación oficial.

## API

`POST /api/analyze`

```json
{
  "minKwCop": 1200,
  "eurToUsdRate": 1.1,
  "rawQuotesText": "Cotización A: 1.200 kW COP, USD 185.000, entrega 21 días, garantía 12 meses\n...",
  "mode": "deterministic"
}
```

La respuesta incluye `quotes`, `duplicates`, `missingFields`, `comparison`, `auditLog`, `drafts`, `reportMarkdown` y `executionMeta`. El endpoint devuelve `400` con los issues de Zod si el contrato no se cumple y un `500` sanitizado si el análisis determinista no puede completarse.

## Pruebas

`src/lib/procurement/__tests__/engine.test.ts` cubre:

1. Extracción con trazabilidad en A, B, C y A2.
2. A2 duplicada de A y excluida del ranking.
3. Conversión exacta de C a 187.000 USD y garantía faltante.
4. Bloqueo estricto de B por `1.500 kVA PRP`, sin conversión ni victoria aunque su precio sea menor.
5. Borradores solo para B y C en `DRAFT_ONLY`, más auditoría completa.
6. Estado `BELOW_MIN_POWER` con su entrada de auditoría.
7. Texto libre sin etiquetas, separación por párrafos y descarte de texto sin datos de cotización.

## Limitaciones del prototipo

- No se implementa envío de correo ni persistencia de cotizaciones.
- El parser cubre el caso base y variaciones razonables de texto; para documentos escaneados o tablas PDF se requeriría una etapa de ingesta adicional.
- El factor de potencia y la ficha técnica se solicitan en el borrador, pero no se usan para convertir kVA a kW.
- La aplicación no sustituye la revisión de ingeniería ni la adjudicación humana.
