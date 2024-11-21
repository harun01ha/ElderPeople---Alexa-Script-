# Skill de Gestión de Medicamentos

## Descripción
Esta skill permite a los usuarios gestionar medicamentos y recordatorios, realizar consultas de salud, y contactar con servicios de emergencia a través de comandos de voz utilizando Alexa.

## Funcionalidades Principales
1. **Gestión de Medicamentos**:
   - Agregar medicamentos y establecer horarios para recordatorios.
   - Consultar medicamentos registrados.
   - Confirmar la ingesta de medicamentos.
   - Eliminar recordatorios.

2. **Consultas de Salud**:
   - Responde preguntas relacionadas con salud y ejercicio físico utilizando el modelo GPT-3.5 Turbo.

3. **Llamadas de Emergencia**:
   - Realiza llamadas automáticas a un número preconfigurado utilizando Twilio.

## Requisitos
- **Configuraciones de AWS**:
  - DynamoDB para almacenar información sobre medicamentos y recordatorios.
  - Configuración correcta de AWS Lambda para ejecutar la skill.

- **API Keys**:
  - OpenAI API Key para consultas de salud.
  - Twilio Account SID y Auth Token para realizar llamadas de emergencia.

- **Permisos de Alexa**:
  - `alexa::alerts:reminders:skill:readwrite` para gestionar recordatorios.

## Configuración
1. **Variables de entorno**:
   - Añade tu `OPENAI_API_KEY`, `TWILIO_ACCOUNT_SID`, y `TWILIO_AUTH_TOKEN`.
   - Configura la tabla de DynamoDB en AWS Lambda con el nombre `MedicamentosRecordatorios`.

2. **Permisos de Skill**:
   - Asegúrate de que los usuarios otorguen los permisos necesarios desde la app de Alexa.

3. **Twilio**:
   - Configura un número Twilio para realizar llamadas de emergencia.
   - Proporciona un archivo TwiML válido para el manejo de las llamadas.

## Intents Soportados
1. **LaunchRequest**:
   - Mensaje de bienvenida y guía inicial para el usuario.

2. **AgregarMedicamentoIntent**:
   - Almacena temporalmente el nombre del medicamento y solicita la hora de recordatorio.

3. **AgregarHoraIntent**:
   - Registra el medicamento y su hora en DynamoDB y configura un recordatorio en Alexa.

4. **EliminarMedicamentoIntent**:
   - Elimina medicamentos de DynamoDB y sus recordatorios de Alexa.

5. **ConfirmacionIngestaIntent**:
   - Registra la ingesta de un medicamento en DynamoDB.

6. **ConsultarMedicamentosIntent**:
   - Lista los medicamentos programados.

7. **ConsultarSaludIntent**:
   - Responde consultas de salud utilizando la API de OpenAI.

8. **LlamarEmergenciaIntent**:
   - Realiza una llamada a un número de emergencia preconfigurado.

9. **ErrorHandler**:
   - Maneja errores y proporciona un mensaje genérico al usuario.

## Instalación
1. Clona este repositorio.
2. Configura las dependencias necesarias ejecutando:
   ```bash
   npm install
