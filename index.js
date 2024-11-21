const Alexa = require('ask-sdk-core');
const axios = require('axios');
const AWS = require('aws-sdk');
const twilio = require('twilio');

// Configura DynamoDB
const dynamoDB = new AWS.DynamoDB.DocumentClient();
const TABLE_NAME = 'MedicamentosRecordatorios';


// API Key de OpenAI (GPT-3.5 turbo)
const OPENAI_API_KEY = 'añadir vuestra API KEY';

//configuracion API twilio
const accountSid = 'SSID DE TWILIO';
const authToken = 'API KEY TWILIO';
const client = new twilio(accountSid, authToken);

const LaunchRequestHandler = {
    canHandle(handlerInput) {
        return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
    },
    handle(handlerInput) {
        const speechText = 'Bienvenido a la Skill de gestión de medicamentos. ¿Qué te gustaría hacer hoy?';

        return handlerInput.responseBuilder
            .speak(speechText)
            .reprompt(speechText)
            .getResponse();
    }
};

// Almacenamos el nombre del medicamento temporalmente en la sesión del usuario.
const AgregarMedicamentoIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getIntentName(handlerInput.requestEnvelope) === 'AgregarMedicamentoIntent';
    },
    handle(handlerInput) {
        const nombreMedicamento = handlerInput.requestEnvelope.request.intent.slots.nombreMedicamento.value;

        // Guardar el nombre del medicamento temporalmente en los atributos de la sesión
        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        sessionAttributes.nombreMedicamento = nombreMedicamento;
        handlerInput.attributesManager.setSessionAttributes(sessionAttributes);

        const speechText = `¿A qué hora quieres tomar ${nombreMedicamento}?`;
        return handlerInput.responseBuilder
            .speak(speechText)
            .reprompt(speechText)
            .getResponse();
    }
};

const AgregarHoraIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getIntentName(handlerInput.requestEnvelope) === 'AgregarHoraIntent';
    },
    async handle(handlerInput) {
        console.log('--- AgregarHoraIntentHandler STARTED ---');

        const hora = handlerInput.requestEnvelope.request.intent.slots.hora.value;
        console.log('Hora capturada:', hora);

        const sessionAttributes = handlerInput.attributesManager.getSessionAttributes();
        const nombreMedicamento = sessionAttributes.nombreMedicamento;
        console.log('Nombre del medicamento de la sesión:', nombreMedicamento);

        if (!nombreMedicamento) {
            const speechText = "No he entendido el nombre del medicamento. Por favor, empieza de nuevo.";
            return handlerInput.responseBuilder
                .speak(speechText)
                .reprompt(speechText)
                .getResponse();
        }

        const userId = handlerInput.requestEnvelope.context.System.user.userId;
        console.log('UserID capturado:', userId);

        const params = {
            TableName: TABLE_NAME,
            Item: {
                userId: userId,
                nombreMedicamento: nombreMedicamento,
                hora: hora
            }
        };
        console.log('Parámetros de DynamoDB para guardar:', JSON.stringify(params));

        try {
            console.log('Guardando en DynamoDB...');
            await dynamoDB.put(params).promise();
            console.log('Guardado en DynamoDB exitoso.');

            const apiAccessToken = handlerInput.requestEnvelope.context.System.apiAccessToken;
            console.log('API Access Token:', apiAccessToken);

            if (!apiAccessToken) {
                return handlerInput.responseBuilder
                    .speak('No tengo los permisos necesarios para gestionar recordatorios. Por favor, otorga los permisos en la app de Alexa.')
                    .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
                    .getResponse();
            }

            const reminderRequest = {
                "trigger": {
                    "type": "SCHEDULED_ABSOLUTE",
                    "scheduledTime": `${new Date().toISOString().split('T')[0]}T${hora}:00.000`,
                    "timeZoneId": "Europe/Madrid",
                    "recurrence": {
                        "freq": "DAILY"
                    }
                },
                "alertInfo": {
                    "spokenInfo": {
                        "content": [{
                            "locale": "es-ES",
                            "text": `Es hora de tomar ${nombreMedicamento}`
                        }]
                    }
                },
                "pushNotification": {
                    "status": "ENABLED"
                }
            };
            console.log('Recordatorio que será enviado:', JSON.stringify(reminderRequest));

            console.log('Haciendo la llamada a la API de Alexa...');
            const reminderResponse = await axios.post('https://api.eu.amazonalexa.com/v1/alerts/reminders', reminderRequest, {
                headers: {
                    'Authorization': `Bearer ${apiAccessToken}`,
                    'Content-Type': 'application/json'
                }
            });
            console.log('Respuesta de la API de Alexa:', JSON.stringify(reminderResponse.data));

            const speechText = `He añadido un recordatorio para tomar ${nombreMedicamento} a las ${hora}.`;
            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();

        } catch (error) {
            console.error('Error capturado en la solicitud:', error);
            const speechText = "Lo siento, hubo un problema al agregar el recordatorio.";
            return handlerInput.responseBuilder
                .speak(speechText)
                .reprompt(speechText)
                .getResponse();
        }
    }
};


const EliminarMedicamentoIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getIntentName(handlerInput.requestEnvelope) === 'EliminarMedicamentoIntent';
    },
    async handle(handlerInput) {
        const nombreMedicamento = handlerInput.requestEnvelope.request.intent.slots.nombreMedicamento.value;
        const userId = handlerInput.requestEnvelope.context.System.user.userId;

        // Eliminar el registro de DynamoDB
        const params = {
            TableName: TABLE_NAME,
            Key: {
                userId: userId,
                nombreMedicamento: nombreMedicamento
            }
        };

        try {
            console.log(`Eliminando el recordatorio de DynamoDB para el medicamento: ${nombreMedicamento}`);
            await dynamoDB.delete(params).promise();
            console.log('Registro eliminado de DynamoDB correctamente.');

            // Obtener el apiAccessToken para la API de Alexa
            const apiAccessToken = handlerInput.requestEnvelope.context.System.apiAccessToken;
            if (!apiAccessToken) {
                const speechText = "No tengo permisos para eliminar el recordatorio en Alexa. Por favor, habilita los permisos en la app de Alexa.";
                return handlerInput.responseBuilder
                    .speak(speechText)
                    .withAskForPermissionsConsentCard(['alexa::alerts:reminders:skill:readwrite'])
                    .getResponse();
            }

            console.log('Token de acceso obtenido:', apiAccessToken);

            // Hacer la llamada a la API para listar los recordatorios
            const reminderListResponse = await axios.get('https://api.eu.amazonalexa.com/v1/alerts/reminders', {
                headers: {
                    'Authorization': `Bearer ${apiAccessToken}`
                }
            });
            console.log('Respuesta de la API de Alexa para listar recordatorios:', JSON.stringify(reminderListResponse.data));

            // Buscar el recordatorio relacionado con el medicamento
            const reminder = reminderListResponse.data.alerts.find(r => 
                r.alertInfo.spokenInfo.content.some(content => content.text.includes(nombreMedicamento))
            );

            if (!reminder) {
                const speechText = `No encontré un recordatorio en Alexa para ${nombreMedicamento}.`;
                return handlerInput.responseBuilder
                    .speak(speechText)
                    .getResponse();
            }

            console.log('Recordatorio encontrado:', reminder);

            // Eliminar el recordatorio encontrado usando la API
            const deleteResponse = await axios.delete(`https://api.eu.amazonalexa.com/v1/alerts/reminders/${reminder.alertToken}`, {
                headers: {
                    'Authorization': `Bearer ${apiAccessToken}`
                }
            });
            console.log('Recordatorio eliminado de Alexa:', JSON.stringify(deleteResponse.data));

            const speechText = `He eliminado el recordatorio para ${nombreMedicamento}.`;

            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();

        } catch (error) {
            console.error('Error al eliminar el recordatorio:', error);
            const speechText = "Lo siento, hubo un problema al eliminar el recordatorio.";
            return handlerInput.responseBuilder
                .speak(speechText)
                .reprompt(speechText)
                .getResponse();
        }
    }
};

const ConfirmacionIngestaIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getIntentName(handlerInput.requestEnvelope) === 'ConfirmacionIngestaIntent';
    },
    async handle(handlerInput) {
        const userId = handlerInput.requestEnvelope.context.System.user.userId;
        const slots = handlerInput.requestEnvelope.request.intent.slots;
        const nombreMedicamento = slots.nombreMedicamento.value;  // Suponiendo que la intent tiene un slot para el nombre del medicamento.
        const fechaIngesta = new Date().toISOString().split('T')[0]; // Obtener la fecha actual en formato YYYY-MM-DD

        // Clave primaria para la tabla será userId + medicinaDia
        const medicinaDia = `${nombreMedicamento}_${fechaIngesta}`;

        const params = {
            TableName: 'IngestaMedicamentos',
            Item: {
                userId: userId,
                medicinaDia: medicinaDia,
                nombreMedicamento: nombreMedicamento,
                fechaIngesta: fechaIngesta,
                horaIngesta: new Date().toISOString().split('T')[1].split('.')[0] // Hora en formato HH:MM:SS
            }
        };

        try {
            // Guardar en DynamoDB
            await dynamoDB.put(params).promise();

            const speechText = `He registrado que has tomado ${nombreMedicamento} hoy.`;
            return handlerInput.responseBuilder
                .speak(speechText)
                .reprompt("¿Necesitas registrar otra medicina?")
                .getResponse();

        } catch (error) {
            console.error('Error al registrar la ingesta:', error);
            const speechText = 'Lo siento, hubo un problema al registrar tu ingesta de medicina.';
            return handlerInput.responseBuilder
                .speak(speechText)
                .reprompt("¿En qué más te puedo ayudar?")
                .getResponse();
        }
    }
};


// Intent para consultar recordatorios
const ConsultarMedicamentosIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getIntentName(handlerInput.requestEnvelope) === 'ConsultarMedicamentosIntent';
    },
    async handle(handlerInput) {
        const userId = handlerInput.requestEnvelope.context.System.user.userId;

        let speechText = 'Tienes los siguientes recordatorios: \n';

        try {
            // Obtener recordatorios desde DynamoDB
            const dynamoParams = {
                TableName: TABLE_NAME,
                KeyConditionExpression: 'userId = :userId',
                ExpressionAttributeValues: {
                    ':userId': userId
                }
            };

            const result = await dynamoDB.query(dynamoParams).promise();

            if (result.Items && result.Items.length > 0) {
                result.Items.forEach(item => {
                    speechText += `${item.nombreMedicamento} a las ${item.hora}. `;
                });
            } else {
                speechText = 'No tienes medicamentos agendados en DynamoDB.';
            }

        } catch (error) {
            console.error('Error al consultar los recordatorios desde DynamoDB:', error);
            speechText = 'Lo siento, hubo un problema al consultar tus recordatorios.';
        }

        return handlerInput.responseBuilder
            .speak(speechText)
            .reprompt("¿En qué más te puedo ayudar?")
            .getResponse();
    }
};

// Intent para consultas de salud usando GPT-3.5 Turbo
const ConsultarSaludIntentHandler = {
    canHandle(handlerInput) {
        return Alexa.getIntentName(handlerInput.requestEnvelope) === 'ConsultarSaludIntent';
    },
    async handle(handlerInput) {
        const consulta = handlerInput.requestEnvelope.request.intent.slots.consulta.value;

        // Log para depurar la consulta del usuario
        console.log('Consulta recibida:', consulta);

        try {
            // Log antes de realizar la solicitud a la API de OpenAI
            console.log('Preparando solicitud a la API de OpenAI...');

            const response = await axios.post('https://api.openai.com/v1/chat/completions', {
                model: 'gpt-3.5-turbo',
                messages: [
                    { role: "system", content: "Eres un asistente de salud que responde preguntas sobre salud y ejercicios físicos." },
                    { role: "user", content: consulta } // Se usa "consulta" aquí
                ],
                max_tokens: 650
            }, {
                headers: {
                    'Authorization': `Bearer ${OPENAI_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            });

            // Log de la respuesta de la API de OpenAI
            console.log('Respuesta de OpenAI recibida:', response.data);

            const gptResponse = response.data.choices[0].message.content;
            const speechText = `Aquí está la respuesta a tu pregunta: ${gptResponse}. ¿Te puedo ayudar en algo más?`;

            // Log de la respuesta que será enviada al usuario
            console.log('Respuesta final a Alexa:', speechText);

            return handlerInput.responseBuilder
                .speak(speechText)
                .reprompt(speechText)
                .getResponse();

        } catch (error) {
            // Clasificación de errores
            if (error.response) {
                // Errores de respuesta de la API (por ejemplo, códigos 4xx o 5xx)
                console.error('Error en la respuesta de OpenAI:', error.response.data);
                console.log('Código de estado:', error.response.status);
                console.log('Encabezados:', error.response.headers);
            } else if (error.request) {
                // Errores en la solicitud (por ejemplo, sin respuesta)
                console.error('No se recibió respuesta de OpenAI:', error.request);
            } else {
                // Errores al preparar la solicitud
                console.error('Error en la configuración de la solicitud:', error.message);
            }

            console.error('Error completo:', error);

            const speechText = 'Lo siento, hubo un problema al procesar tu solicitud de consulta de salud.';
            return handlerInput.responseBuilder
                .speak(speechText)
                .reprompt(speechText)
                .getResponse();
        }
    }
};

const LlamarEmergenciaIntentHandler = {
    canHandle(handlerInput) {
        const intentName = Alexa.getIntentName(handlerInput.requestEnvelope);  
        return intentName === 'LlamarEmergenciaIntent';
        console.log('Intent name received:', intentName);  // Debugging para ver qué intent está siendo invocado
    },
    async handle(handlerInput) {
        try {
            // Realiza la llamada usando la API de Twilio
            await client.calls.create({
                to: '+34695626289',  // Reemplaza con el número de emergencia
                from: '+18302681678',  // Reemplaza con tu número de Twilio
                url: 'https://llamadaemergencia-4919.twil.io/llamadaEmergencia.xml'  // URL TwiML
            });

            const speechText = 'He iniciado la llamada de emergencia.';

            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();

        } catch (error) {
            // Captura cualquier error y lo registra en la consola
            console.error('Error al realizar la llamada:', error);
            const speechText = 'Lo siento, hubo un problema al iniciar la llamada de emergencia.';
            return handlerInput.responseBuilder
                .speak(speechText)
                .getResponse();
        }
    }
};


// Manejador de errores
const ErrorHandler = {
    canHandle() {
        return true;
    },
    handle(handlerInput, error) {
        console.log(`Error handled: ${error.message}`);
        const speechText = 'Lo siento, hubo un error procesando tu solicitud. Por favor intenta de nuevo.';

        return handlerInput.responseBuilder
            .speak(speechText)
            .getResponse();
    }
};

exports.handler = Alexa.SkillBuilders.custom()
    .addRequestHandlers(
        LaunchRequestHandler,
        AgregarMedicamentoIntentHandler,
        AgregarHoraIntentHandler,
        EliminarMedicamentoIntentHandler,
        ConfirmacionIngestaIntentHandler,
        ConsultarMedicamentosIntentHandler,
        ConsultarSaludIntentHandler,
        LlamarEmergenciaIntentHandler
    )
    .addErrorHandlers(ErrorHandler)
    .lambda();


