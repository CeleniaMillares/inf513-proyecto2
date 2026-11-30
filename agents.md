
---

### 📄 SKILL 2: `agents.md` (Contexto del Proyecto)

**Contenido:**
```markdown
# 🤖 CONTEXTO DEL PROYECTO PARA EL AGENTE

## ¿Qué estamos construyendo?
Un Sistema Web de Admisión y Registro Universitario para la FICH (Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones) de la UAGRM.

## ¿Quiénes son los usuarios?
- **Encargado:** Administrador del sistema. Gestiona usuarios, reportes y cierre de expedientes.
- **Secretaria:** Gestiona catálogo académico, pagos y validación de documentos.
- **Auxiliar:** Registra postulantes, coteja documentos y gestiona archivo físico.
- **Postulante:** Estudiante nuevo que se pre-registra desde el portal web.

## ¿Cuál es el flujo principal?
1. El postulante se pre-registra en el portal web (CU9) y sube documentos digitales.
2. El auxiliar lo busca por C.I. en Ventanilla Rápida (CU3) y genera su expediente.
3. El auxiliar/secretaria coteja los documentos físicos vs. digitales (CU4).
4. Se genera la Orden de Pago y se registra el Recibo (CU5).
5. Se registra la ubicación física del expediente (CU6).
6. El Encargado verifica que todo esté en verde y cierra el expediente (CU7).

## ¿Qué NO debemos hacer?
- NO implementar pasarela de pago real (solo simulación).
- NO crear planes de pago ni suscripciones.
- NO usar IDs numéricos (solo UUIDs).
- NO inventar módulos que no estén en los Casos de Uso (CU1-CU9).